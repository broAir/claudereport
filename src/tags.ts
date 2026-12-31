export const TAGS_MAX = 6
export const TAG_MAX = 20

/** Lowercase words and version numbers with single spaces between, so one tag has one spelling. */
export const tidyTag = (text: string) =>
  (text.toLowerCase().match(/[a-z0-9]+(?:\.[a-z0-9]+)*/g) ?? []).join(' ').slice(0, TAG_MAX).replace(/[ .]$/, '')

/** Tags typed with commas between them. */
export const tagsFrom = (text: string) => [...new Set(text.split(',').map(tidyTag))].filter(Boolean).slice(0, TAGS_MAX)

type Tagged = { tags?: string[] }

/** Every tag in use, the most used first. */
export function allTags(clouds: Tagged[]) {
  const uses = new Map<string, number>()
  for (const tag of clouds.flatMap((cloud) => cloud.tags ?? [])) uses.set(tag, (uses.get(tag) ?? 0) + 1)
  return [...uses.keys()].sort((a, b) => uses.get(b)! - uses.get(a)! || a.localeCompare(b))
}

/** The tag's folder under /tags/. Tags never contain hyphens, so no two share one. */
export const tagSlug = (tag: string) => tag.replaceAll(' ', '-')
export const tagName = (tag: string) => tag.replace(/(^| )[a-z]/g, (start) => start.toUpperCase())
export const tagTitle = (tag: string) => `Claude ${tagName(tag)}: community reports | claudereport`

const bare = (tag: string) => tag.replace(/[ .]/g, '').replace(/s$/, '')

/** A tag in use that is the same word in another spelling, as "math" is to "maths". */
export const otherSpelling = (tag: string, used: string[]) =>
  used.includes(tag) ? undefined : used.find((other) => bare(other) === bare(tag))
