import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TITLE_MAX, type Cloud } from '../src/cloud.ts'
import { TAG_MAX, TAGS_MAX, tidyTag } from '../src/tags.ts'

export const DESCRIPTION_MAX = 280
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const GITHUB_NAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i
const HEDGED_TITLE = /\b(accused of|allegedly|reportedly|allegations?|rumou?red to)\b/i

/** One file in clouds/. Description and reporter are filled in after the merge. */
export type CloudFile = Omit<Cloud, 'added'>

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

function checkTags(tags: unknown, errors: string[]) {
  if (!Array.isArray(tags) || tags.length < 1 || tags.length > TAGS_MAX) return void errors.push(`tags must list 1 to ${TAGS_MAX} tags`)
  for (const tag of tags) {
    if (typeof tag !== 'string' || !tag || tag !== tidyTag(tag)) {
      errors.push(`tag ${JSON.stringify(tag)} must be lowercase letters, numbers, dots and single spaces, ${TAG_MAX} characters at most`)
    }
  }
  if (new Set(tags).size !== tags.length) errors.push('tags repeats a tag')
}

/** Returns every problem in a cloud file; an empty list means it is valid. */
export function checkCloud(slug: string, data: unknown): string[] {
  const errors: string[] = []
  if (!SLUG.test(slug) || slug.length > 64) errors.push('file name must be lowercase words joined by hyphens')
  if (!isObject(data)) return [...errors, 'file must contain a title and sources']

  for (const key of Object.keys(data)) {
    if (!['title', 'description', 'tags', 'sources', 'reporter'].includes(key)) errors.push(`unknown field "${key}"`)
  }
  checkText(data.title, TITLE_MAX, 'title', errors)
  if (typeof data.title === 'string' && HEDGED_TITLE.test(data.title)) {
    errors.push('title must state what was reported directly, without hedging like "accused of" or "allegedly"')
  }
  if (data.description !== undefined) checkText(data.description, DESCRIPTION_MAX, 'description', errors)
  if (data.tags !== undefined) checkTags(data.tags, errors)
  if (data.reporter !== undefined && !GITHUB_NAME.test(String(data.reporter))) errors.push('reporter must be a GitHub username')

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
    if (source.note !== undefined) checkText(source.note, 500, `${at} note`, errors)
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
    if (!name.endsWith('.json')) {
      errors.push(`clouds/${name}: file must end in .json`)
      continue
    }
    const slug = name.slice(0, -'.json'.length)
    try {
      const data = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      const found = checkCloud(slug, data)
      errors.push(...found.map((e) => `clouds/${name}: ${e}`))
      if (!found.length) clouds.push({ slug, ...data })
    } catch (e) {
      errors.push(`clouds/${name}: ${(e as Error).message}`)
    }
  }
  return { clouds, errors }
}

export const cloudsOrThrow = (root: string) => {
  const { clouds, errors } = readClouds(root)
  if (errors.length) throw new Error(errors.join('\n'))
  return clouds
}

export function writeCloud(root: string, { slug, title, description, tags, sources, reporter }: CloudFile) {
  writeFileSync(join(root, 'clouds', `${slug}.json`), JSON.stringify({ title, description, tags, sources, reporter }, null, 2) + '\n')
}

export const git = (root: string, ...args: string[]) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout ?? ''

/** A cloud file as it was in some commit, or null if it didn't exist. */
export function cloudAt(root: string, commit: string, slug: string): Omit<CloudFile, 'slug'> | null {
  const text = git(root, 'show', `${commit}:clouds/${slug}.json`)
  return text ? JSON.parse(text) : null
}

/** When each cloud was merged, in seconds, from git history. Empty outside a repo. */
function addedDates(root: string) {
  const log = git(root, 'log', '--no-renames', '--diff-filter=A', '--format=@%ct', '--name-only', '--', 'clouds')
  const dates = new Map<string, number>()
  let date = 0
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) date = Number(line.slice(1))
    const slug = /([^/]+)\.json$/.exec(line)?.[1]
    if (slug && !dates.has(slug)) dates.set(slug, date)
  }
  return dates
}

/** Everything the site shows. Throws if any cloud file is invalid. */
export function loadSite(root: string): Cloud[] {
  const clouds = cloudsOrThrow(root)
  const dates = addedDates(root)
  return clouds.map((cloud) => ({ ...cloud, added: dates.get(cloud.slug) ?? 0 }))
}
