import { tagSlug } from './tags.ts'

export const TITLE_MAX = 32
export const HOME_TITLE = 'Claude sabotaging? Refusing? Got banned? | claudereport'
export const pageTitle = (cloud: Cloud) => `${cloud.title} | Claude AI report`

export type Source = { title: string; url: string; note?: string }
export type Cloud = { slug: string; title: string; description?: string; tags?: string[]; sources: Source[]; reporter?: string; added: number }
export type Tally = { up: number; down: number }
export type Vote = 1 | -1 | 0

export const REPO_URL = `https://github.com/${import.meta.env?.VITE_REPO || 'broAir/claudereport'}`

export function slugify(title: string, taken: string[]) {
  const words = title.normalize('NFKD').toLowerCase().replace(/['’\u0300-\u036f]/g, '')
  const base = words.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cloud'
  let slug = base
  for (let i = 2; taken.includes(slug); i++) slug = `${base}-${i}`
  return slug
}

/** GitHub's new-file page with the cloud filled in. It forks and opens a pull request for visitors. */
export function newCloudUrl(title: string, tags: string[], source: Source, taken: string[], reporter?: string) {
  const file = JSON.stringify({ title, tags: tags.length ? tags : undefined, sources: [source], reporter }, null, 2) + '\n'
  const query = new URLSearchParams({ filename: `clouds/${slugify(title, taken)}.json`, value: file })
  return `${REPO_URL}/new/main?${query}`
}

/** Every cloud has its own page, so it can be linked, shared and found. */
export const cloudPath = (slug: string) => `${import.meta.env.BASE_URL}clouds/${slug}/`

export const aboutPath = `${import.meta.env?.BASE_URL}about/`

export const tagPath = (tag: string) => `${import.meta.env.BASE_URL}tags/${tagSlug(tag)}/`

export const host = (url: string) => new URL(url).hostname.replace(/^www\./, '')

export const editCloudUrl = (slug: string) => `${REPO_URL}/edit/main/clouds/${slug}.json`
