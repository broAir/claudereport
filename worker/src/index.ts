import type { D1Database } from '@cloudflare/workers-types'
import { sign, verify } from './tokens.ts'

export type Env = {
  DB: D1Database
  SITE_URL: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  SESSION_SECRET: string
}

const SESSION_SECONDS = 30 * 24 * 60 * 60
const SIGN_IN_SECONDS = 10 * 60
const SLUGS_FRESH_MS = 60_000

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const redirect = (url: string | URL) =>
  new Response(null, { status: 302, headers: { location: String(url), 'cache-control': 'no-store' } })

let slugs = { list: [] as string[], at: 0 }

/** Only clouds that are live on the site can be voted on. */
async function isCloud(env: Env, slug: string) {
  if (slugs.list.includes(slug)) return true
  if (Date.now() - slugs.at > SLUGS_FRESH_MS) {
    const res = await fetch(new URL('clouds.json', env.SITE_URL))
    if (!res.ok) throw new Error(`clouds.json: ${res.status}`)
    slugs = { list: await res.json(), at: Date.now() }
  }
  return slugs.list.includes(slug)
}

async function login(url: URL, env: Env) {
  const nonce = url.searchParams.get('nonce') ?? ''
  if (!/^[\w-]{16,64}$/.test(nonce)) return json({ error: 'bad nonce' }, 400)
  const target = new URL('https://github.com/login/oauth/authorize')
  // No scope: GitHub shares the public profile and nothing else.
  target.search = String(
    new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: `${url.origin}/auth/callback`,
      state: await sign(env.SESSION_SECRET, 'sign-in', { nonce }, SIGN_IN_SECONDS),
    }),
  )
  return redirect(target)
}

async function githubUser(code: string, env: Env) {
  const exchange = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code }),
  })
  const { access_token } = (await exchange.json()) as { access_token?: string }
  if (!access_token) return null
  const profile = await fetch('https://api.github.com/user', {
    headers: { authorization: `Bearer ${access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'claudereport' },
  })
  if (!profile.ok) return null
  const { id, login } = (await profile.json()) as { id: number; login: string }
  return { id, login }
}

/** Sends the visitor back to the site. The nonce lets the page check it asked for this. */
async function callback(url: URL, env: Env) {
  const state = await verify<{ nonce: string }>(env.SESSION_SECRET, 'sign-in', url.searchParams.get('state') ?? '')
  const code = url.searchParams.get('code')
  const user = state && code ? await githubUser(code, env) : null
  if (!state || !user) return redirect(env.SITE_URL)
  const session = await sign(env.SESSION_SECRET, 'session', user, SESSION_SECONDS)
  return redirect(`${env.SITE_URL}#${new URLSearchParams({ nonce: state.nonce, session })}`)
}

async function tallies(env: Env) {
  const { results } = await env.DB.prepare(
    'SELECT cloud, SUM(value = 1) AS up, SUM(value = -1) AS down FROM votes GROUP BY cloud',
  ).all<{ cloud: string; up: number; down: number }>()
  return json(Object.fromEntries(results.map(({ cloud, up, down }) => [cloud, { up, down }])))
}

async function mine(env: Env, user: number) {
  const { results } = await env.DB.prepare('SELECT cloud, value FROM votes WHERE user_id = ?')
    .bind(user)
    .all<{ cloud: string; value: number }>()
  return json(Object.fromEntries(results.map(({ cloud, value }) => [cloud, value])))
}

async function vote(request: Request, env: Env, user: number, slug: string) {
  const body = (await request.json().catch(() => null)) as { value?: unknown } | null
  const value = body?.value
  if (value !== 1 && value !== -1 && value !== 0) return json({ error: 'value must be 1, -1 or 0' }, 400)
  if (!(await isCloud(env, slug))) return json({ error: 'no such cloud' }, 404)

  const change = value
    ? env.DB.prepare(
        'INSERT INTO votes (user_id, cloud, value) VALUES (?, ?, ?) ON CONFLICT (user_id, cloud) DO UPDATE SET value = excluded.value',
      ).bind(user, slug, value)
    : env.DB.prepare('DELETE FROM votes WHERE user_id = ? AND cloud = ?').bind(user, slug)
  const count = env.DB.prepare(
    'SELECT COALESCE(SUM(value = 1), 0) AS up, COALESCE(SUM(value = -1), 0) AS down FROM votes WHERE cloud = ?',
  ).bind(slug)
  const [, counted] = await env.DB.batch<{ up: number; down: number }>([change, count])
  return json(counted.results[0])
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const at = `${request.method} ${url.pathname}`
  if (at === 'GET /auth/login') return login(url, env)
  if (at === 'GET /auth/callback') return callback(url, env)
  if (at === 'GET /votes') return tallies(env)

  const slug = /^PUT \/votes\/([a-z0-9-]{1,64})$/.exec(at)?.[1]
  if (at !== 'GET /votes/mine' && !slug) return json({ error: 'not found' }, 404)
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  const session = await verify<{ id: number }>(env.SESSION_SECRET, 'session', token)
  if (!session) return json({ error: 'sign in first' }, 401)
  return slug ? vote(request, env, session.id, slug) : mine(env, session.id)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const response =
      request.method === 'OPTIONS'
        ? new Response(null, { status: 204 })
        : await route(request, env).catch((e) => {
            console.error(e)
            return json({ error: 'try again' }, 500)
          })
    response.headers.set('access-control-allow-origin', new URL(env.SITE_URL).origin)
    response.headers.set('access-control-allow-headers', 'authorization, content-type')
    response.headers.set('access-control-allow-methods', 'GET, PUT')
    response.headers.set('access-control-max-age', '86400')
    response.headers.set('vary', 'origin')
    return response
  },
}
