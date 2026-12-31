import type { Cloud, Tally } from './cloud.ts'
import { allTags, tidyTag } from './tags.ts'

const COMMON = new Set(
  'a an and are as at be been but by can claude code did do for from get got had has have in into is it its made more not of on or own said so some than that the their them then they this to too up was were what when who will with without you your'.split(' '),
)

const plain = (text: string) => text.normalize('NFKD').toLowerCase().replace(/['’\u0300-\u036f]/g, '')
const split = (text: string) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []

/** Meaningful words, with endings trimmed so "skips" and "skipped" agree. */
const stems = (text: string) =>
  new Set(
    split(text)
      .filter((word) => !COMMON.has(word))
      .map((word) => (word.length > 4 ? word.replace(/(ing|ed|es|s|e)$/, '') : word.replace(/(?<=..)s$/, ''))),
  )

const everything = (cloud: Pick<Cloud, 'title' | 'description' | 'sources'>) =>
  [cloud.title, cloud.description ?? '', ...cloud.sources.map((source) => source.title)].join(' ')

/** `#maths` finds clouds with that tag, or tags starting that way while it's being typed. */
function withTag(clouds: Cloud[], tag: string) {
  const whole = allTags(clouds).includes(tag)
  return clouds.filter((cloud) => cloud.tags?.some((t) => (whole ? t === tag : t.startsWith(tag))))
}

/** Clouds containing every word, those with all of them in the title first. */
export function search(clouds: Cloud[], query: string) {
  if (query.trimStart().startsWith('#')) return withTag(clouds, tidyTag(query))
  const words = split(query)
  if (!words.length) return clouds
  const has = (text: string) => words.every((word) => plain(text).includes(word))
  const found = clouds.filter((cloud) => has([everything(cloud), ...(cloud.tags ?? [])].join(' ')))
  return [...found.filter((cloud) => has(cloud.title)), ...found.filter((cloud) => !has(cloud.title))]
}

export const SORTS = { new: 'Newest', old: 'Oldest', top: 'Top', debated: 'Debated' }
export type Sort = keyof typeof SORTS

export function sortClouds(clouds: Cloud[], sort: Sort, tallies: Record<string, Tally>) {
  const score = ({ slug, added }: Cloud) => {
    const { up, down } = tallies[slug] ?? { up: 0, down: 0 }
    return { new: added, old: -added, top: up - down, debated: Math.min(up, down) }[sort]
  }
  return clouds.toSorted((a, b) => score(b) - score(a) || b.added - a.added)
}

export type Badge = 'new' | 'hot'
const NEW_FOR = 7 * 86_400 // seconds
const BADGES_MAX = 3

/** Marks the most voted clouds as hot, then the latest of the others as new: a quarter of all clouds each, 3 at most. */
export function badges(clouds: Cloud[], tallies: Record<string, Tally>, now = Date.now() / 1000) {
  const max = Math.min(BADGES_MAX, Math.ceil(clouds.length / 4))
  const votes = ({ slug }: Cloud) => (tallies[slug] ? tallies[slug].up + tallies[slug].down : 0)
  const marked: Record<string, Badge> = {}
  const hot = clouds.filter((cloud) => votes(cloud) > 0).sort((a, b) => votes(b) - votes(a) || b.added - a.added)
  for (const { slug } of hot.slice(0, max)) marked[slug] = 'hot'
  const fresh = sortClouds(clouds, 'new', {}).filter(({ slug, added }) => !marked[slug] && now - added < NEW_FOR)
  for (const { slug } of fresh.slice(0, max)) marked[slug] = 'new'
  return marked
}

/** The same page, whatever the www, tracking tags, anchor or final slash. */
export function samePage(url: string) {
  try {
    const { hostname, pathname, searchParams } = new URL(url)
    for (const key of [...searchParams.keys()]) if (/^(utm_|ref$|fbclid|gclid)/.test(key)) searchParams.delete(key)
    return `${hostname.replace(/^www\./, '')}${pathname.replace(/\/$/, '')}?${searchParams}`
  } catch {
    return null
  }
}

const shared = (a: Set<string>, b: Set<string>) => [...a].filter((word) => b.has(word)).length

/** True when two titles say the same thing in nearly the same words. */
export function sameTitle(a: string, b: string) {
  if (split(a).join(' ') === split(b).join(' ')) return true
  const [x, y] = [stems(a), stems(b)]
  const both = shared(x, y)
  return both >= 2 && both / (x.size + y.size - both) >= 0.7
}

/** Clouds that may already cover a new report, best match first. */
export function similar<T extends Pick<Cloud, 'title' | 'description' | 'sources'>>(title: string, urls: string[], clouds: T[]): T[] {
  const words = stems(title)
  const pages = urls.map(samePage).filter((page) => page !== null)
  return clouds
    .map((cloud) => {
      const both = shared(words, stems(everything(cloud)))
      const inTitle = shared(words, stems(cloud.title))
      const linked = cloud.sources.some((source) => pages.includes(samePage(source.url)!))
      const close = sameTitle(title, cloud.title) || (both >= 2 && both / words.size >= 0.6)
      return { cloud, score: (linked ? 1 : 0) + (close ? both + inTitle : 0) }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ cloud }) => cloud)
}
