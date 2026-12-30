export const TITLE_MAX = 32

export type Source = { title: string; url: string; note?: string }
export type Cloud = { slug: string; title: string; sources: Source[]; description: string | null; added: number }
export type Tally = { up: number; down: number }
export type Vote = 1 | -1 | 0

const REPO_URL = `https://github.com/${import.meta.env?.VITE_REPO || 'broAir/claudereport'}`

export function slugify(title: string, taken: string[]) {
  const words = title.normalize('NFKD').toLowerCase().replace(/['’\u0300-\u036f]/g, '')
  const base = words.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cloud'
  let slug = base
  for (let i = 2; taken.includes(slug); i++) slug = `${base}-${i}`
  return slug
}

/** GitHub's new-file page with the cloud filled in. It forks and opens a pull request for visitors. */
export function newCloudUrl(title: string, source: Source, taken: string[]) {
  // JSON strings are valid YAML, so any title is quoted safely.
  const file = [
    `title: ${JSON.stringify(title)}`,
    'sources:',
    `  - title: ${JSON.stringify(source.title)}`,
    `    url: ${JSON.stringify(source.url)}`,
    '',
  ].join('\n')
  const query = new URLSearchParams({ filename: `clouds/${slugify(title, taken)}.yml`, value: file })
  return `${REPO_URL}/new/main?${query}`
}

export const editCloudUrl = (slug: string) => `${REPO_URL}/edit/main/clouds/${slug}.yml`
