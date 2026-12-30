import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { TITLE_MAX, type Cloud } from '../src/cloud.ts'

const NOTE_MAX = 500
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export type CloudFile = Omit<Cloud, 'description' | 'added'>
export type Summary = { hash: string; description: string }

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function checkText(value: unknown, max: number, field: string, errors: string[]) {
  if (typeof value !== 'string' || !value.trim()) return void errors.push(`${field} is missing`)
  if (value !== value.trim() || /[\r\n]/.test(value)) errors.push(`${field} must be one line with no spaces at the ends`)
  const length = [...value].length
  if (length > max) errors.push(`${field} is ${length} characters, the limit is ${max}`)
}

function checkUrl(value: unknown, field: string, errors: string[]) {
  try {
    const url = new URL(String(value))
    if (url.protocol !== 'https:') errors.push(`${field} must start with https://`)
    if (url.username || url.password) errors.push(`${field} must not contain a login`)
  } catch {
    errors.push(`${field} is not a valid link`)
  }
}

/** Returns every problem in a cloud file; an empty list means it is valid. */
export function checkCloud(slug: string, data: unknown): string[] {
  const errors: string[] = []
  if (!SLUG.test(slug) || slug.length > 64) errors.push('file name must be lowercase words joined by hyphens')
  if (!isObject(data)) return [...errors, 'file must contain a title and sources']

  for (const key of Object.keys(data)) {
    if (key === 'description') errors.push('remove description, it is generated after merge')
    else if (key !== 'title' && key !== 'sources') errors.push(`unknown field "${key}"`)
  }
  checkText(data.title, TITLE_MAX, 'title', errors)

  const { sources } = data
  if (!Array.isArray(sources) || sources.length < 1 || sources.length > 10) {
    return [...errors, 'sources must list 1 to 10 links']
  }
  const seen = new Set<unknown>()
  sources.forEach((source, i) => {
    const at = `source ${i + 1}`
    if (!isObject(source)) return void errors.push(`${at} must have a title and url`)
    for (const key of Object.keys(source)) {
      if (!['title', 'url', 'note'].includes(key)) errors.push(`${at}: unknown field "${key}"`)
    }
    checkText(source.title, 120, `${at} title`, errors)
    checkUrl(source.url, `${at} url`, errors)
    if (source.note !== undefined) checkText(source.note, NOTE_MAX, `${at} note`, errors)
    if (seen.has(source.url)) errors.push(`${at} repeats a link`)
    seen.add(source.url)
  })
  return errors
}

export function readClouds(root: string): { clouds: CloudFile[]; errors: string[] } {
  const dir = join(root, 'clouds')
  const clouds: CloudFile[] = []
  const errors: string[] = []
  for (const name of readdirSync(dir).filter((n) => !n.startsWith('.')).sort()) {
    if (!name.endsWith('.yml')) {
      errors.push(`clouds/${name}: file must end in .yml`)
      continue
    }
    const slug = name.slice(0, -4)
    try {
      const data = parse(readFileSync(join(dir, name), 'utf8'))
      const found = checkCloud(slug, data)
      errors.push(...found.map((e) => `clouds/${name}: ${e}`))
      if (!found.length) clouds.push({ slug, ...data })
    } catch (e) {
      errors.push(`clouds/${name}: ${(e as Error).message}`)
    }
  }
  return { clouds, errors }
}

/** Changes whenever the title or sources change, which marks a summary as stale. */
export const cloudHash = ({ title, sources }: CloudFile) =>
  createHash('sha256')
    .update(JSON.stringify([title, sources.map((s) => [s.title, s.url, s.note ?? ''])]))
    .digest('hex')
    .slice(0, 16)

export const summaryPath = (root: string, slug: string) => join(root, 'summaries', `${slug}.json`)

export function readSummary(root: string, slug: string): Summary | null {
  const path = summaryPath(root, slug)
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null
}

/** When each cloud was merged, in seconds, from git history. Empty outside a repo. */
function addedDates(root: string) {
  const log = spawnSync('git', ['log', '--no-renames', '--diff-filter=A', '--format=@%ct', '--name-only', '--', 'clouds'], { cwd: root, encoding: 'utf8' })
  const dates = new Map<string, number>()
  let date = 0
  for (const line of (log.stdout ?? '').split('\n')) {
    if (line.startsWith('@')) date = Number(line.slice(1))
    const slug = /([^/]+)\.yml$/.exec(line)?.[1]
    if (slug && !dates.has(slug)) dates.set(slug, date)
  }
  return dates
}

/** Everything the site shows. Throws if any cloud file is invalid. */
export function loadSite(root: string): Cloud[] {
  const { clouds, errors } = readClouds(root)
  if (errors.length) throw new Error(errors.join('\n'))
  const dates = addedDates(root)
  return clouds.map((cloud) => ({
    ...cloud,
    description: readSummary(root, cloud.slug)?.description ?? null,
    added: dates.get(cloud.slug) ?? 0,
  }))
}
