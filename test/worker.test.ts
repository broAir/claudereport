import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import worker, { type Env } from '../worker/src/index.ts'
import { sign } from '../worker/src/tokens.ts'

const root = join(import.meta.dirname, '..')
const API = 'https://api.test'
const SITE = 'https://site.test/claudereport/'
const NONCE = 'a-nonce-from-the-page'
let env: Env
let stop: () => Promise<void>

const call = (path: string, init?: RequestInit) => worker.fetch(new Request(API + path, init), env)
const session = (id: number, seconds = 60) => sign(env.SESSION_SECRET, 'session', { id, login: `user${id}` }, seconds)
const vote = async (id: number, slug: string, value: unknown) =>
  call(`/votes/${slug}`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${await session(id)}` },
    body: JSON.stringify({ value }),
  })

beforeAll(async () => {
  const proxy = await getPlatformProxy<Env>({ configPath: join(root, 'worker/wrangler.toml'), persist: false })
  stop = proxy.dispose
  env = {
    DB: proxy.env.DB,
    SITE_URL: SITE,
    GITHUB_CLIENT_ID: 'client',
    GITHUB_CLIENT_SECRET: 'hidden',
    SESSION_SECRET: 'test-secret',
  }
  const sql = readFileSync(join(root, 'worker/migrations/0001_votes.sql'), 'utf8')
  for (const statement of sql.split(';').filter((s) => s.trim())) await env.DB.prepare(statement).run()
}, 30_000)
afterAll(() => stop())

beforeEach(async () => {
  await env.DB.prepare('DELETE FROM votes').run()
  vi.stubGlobal('fetch', async (input: string | URL) => {
    const url = String(input)
    if (url === `${SITE}clouds.json`) return Response.json(['one', 'two'])
    if (url.endsWith('/access_token')) return Response.json({ access_token: 'gh' })
    if (url === 'https://api.github.com/user') return Response.json({ id: 7, login: 'octo', email: 'private@example.com' })
    throw new Error(`unexpected request to ${url}`)
  })
})

test('counts one vote per person, and lets them change or remove it', async () => {
  expect(await (await vote(1, 'one', 1)).json()).toEqual({ up: 1, down: 0 })
  expect(await (await vote(1, 'one', 1)).json()).toEqual({ up: 1, down: 0 })
  expect(await (await vote(2, 'one', -1)).json()).toEqual({ up: 1, down: 1 })
  expect(await (await vote(1, 'one', -1)).json()).toEqual({ up: 0, down: 2 })
  expect(await (await call('/votes')).json()).toEqual({ one: { up: 0, down: 2 } })
  const mine = await call('/votes/mine', { headers: { authorization: `Bearer ${await session(1)}` } })
  expect(await mine.json()).toEqual({ one: -1 })
  expect(await (await vote(1, 'one', 0)).json()).toEqual({ up: 0, down: 1 })
})

test('refuses bad votes', async () => {
  expect((await vote(1, 'one', 5)).status).toBe(400)
  expect((await vote(1, 'one', '1')).status).toBe(400)
  expect((await vote(1, 'missing', 1)).status).toBe(404)
  expect(await (await call('/votes')).json()).toEqual({})
})

test('refuses missing, expired, forged and wrong-purpose sessions', async () => {
  const good = await session(1)
  const forged = `${btoa(JSON.stringify({ id: 2, exp: 9e9 })).replace(/=+$/, '')}.${good.split('.')[1]}`
  const signInToken = await sign(env.SESSION_SECRET, 'sign-in', { id: 1 }, 60)
  for (const token of ['', 'x', await session(1, -1), forged, signInToken]) {
    const res = await call('/votes/one', { method: 'PUT', headers: { authorization: `Bearer ${token}` }, body: '{"value":1}' })
    expect(res.status).toBe(401)
  }
})

test('sign-in asks GitHub for no permissions and returns a working session', async () => {
  const start = await call(`/auth/login?nonce=${NONCE}`)
  const github = new URL(start.headers.get('location')!)
  expect(github.origin).toBe('https://github.com')
  expect(github.searchParams.has('scope')).toBe(false)

  const state = encodeURIComponent(github.searchParams.get('state')!)
  const back = await call(`/auth/callback?code=abc&state=${state}`)
  const [page, hash] = back.headers.get('location')!.split('#')
  expect(page).toBe(SITE)
  const params = new URLSearchParams(hash)
  expect(params.get('nonce')).toBe(NONCE)
  const mine = await call('/votes/mine', { headers: { authorization: `Bearer ${params.get('session')}` } })
  expect(mine.status).toBe(200)
})

test('a cancelled or forged sign-in goes back with no session', async () => {
  for (const query of ['error=access_denied', 'code=abc&state=forged.state']) {
    expect((await call(`/auth/callback?${query}`)).headers.get('location')).toBe(SITE)
  }
  expect((await call('/auth/login?nonce=short')).status).toBe(400)
})

test('only the site may read responses', async () => {
  const res = await call('/votes/one', { method: 'OPTIONS' })
  expect(res.status).toBe(204)
  expect(res.headers.get('access-control-allow-origin')).toBe('https://site.test')
})
