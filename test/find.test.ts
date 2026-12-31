import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { loadSite } from '../scripts/clouds.ts'
import { allTags } from '../src/tags.ts'
import { badges, samePage, sameTitle, search, similar, sortClouds } from '../src/find.ts'

const clouds = loadSite(join(import.meta.dirname, 'fixtures'))
const slugs = (list: { slug: string }[]) => list.map((cloud) => cloud.slug)

describe('search', () => {
  test('looks in titles, descriptions and sources, in any word order', () => {
    expect(slugs(search(clouds, 'mozilla'))).toEqual(['firefox-bugs'])
    expect(slugs(search(clouds, 'rust COMPILER'))).toEqual(['c-compiler'])
    expect(slugs(search(clouds, 'youre abso'))).toEqual(['absolutely-right'])
    expect(slugs(search(clouds, 'shop'))).toEqual(['shop-at-a-loss', 'blue-blazer'])
    expect(search(clouds, 'zebra')).toEqual([])
    expect(search(clouds, '  ')).toBe(clouds)
  })
})

test('finds clouds by tag', () => {
  const tagged = [['maths', 'opus 5.5'], ['maths', 'opus 5.6'], undefined].map((tags, i) => ({ slug: `${i}`, title: `At 5.6 opus, ${i}`, tags, sources: [], added: i }))
  expect(allTags(tagged)).toEqual(['maths', 'opus 5.5', 'opus 5.6'])
  expect(slugs(search(tagged, '#opus 5.6'))).toEqual(['1'])
  expect(slugs(search(tagged, '#Opus'))).toEqual(['0', '1'])
  expect(slugs(search(tagged, 'maths'))).toEqual(['0', '1'])
  expect(search(tagged, '#zebra')).toEqual([])
})

test('marks the most voted clouds as hot and the latest others as new', () => {
  const day = 86_400
  const clouds = ['a', 'b', 'c', 'd', 'e'].map((slug, i) => ({ slug, title: slug, sources: [], added: (100 - i) * day }))
  const tallies = { a: { up: 1, down: 1 }, b: { up: 1, down: 0 }, d: { up: 2, down: 7 } }
  expect(badges(clouds, tallies, 101 * day)).toEqual({ d: 'hot', a: 'hot', b: 'new', c: 'new' })
  expect(badges(clouds, {}, 101 * day)).toEqual({ a: 'new', b: 'new' })
  expect(badges(clouds, {}, 200 * day)).toEqual({})
})

test('sorts by date, score and how split the votes are', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((slug, i) => ({ slug, title: slug, sources: [], added: i }))
  const tallies = { a: { up: 9, down: 0 }, b: { up: 5, down: 5 }, c: { up: 0, down: 3 } }
  const order = (sort: Parameters<typeof sortClouds>[1]) => slugs(sortClouds([a, b, c], sort, tallies)).join('')
  expect(order('new')).toBe('cba')
  expect(order('old')).toBe('abc')
  expect(order('top')).toBe('abc')
  expect(order('debated')).toBe('bca')
})

describe('similar reports', () => {
  test.each([
    ['Lost money running a shop', 'shop-at-a-loss'],
    ['Ignores CLAUDE.md rules', 'skips-claude-md'],
    ['Finds bugs in Firefox', 'firefox-bugs'],
    ['Wrote a compiler in Rust', 'c-compiler'],
    ['Always says absolutely right', 'absolutely-right'],
  ])('%s', (title, slug) => {
    expect(similar(title, [], clouds)[0]?.slug).toBe(slug)
  })

  test('an unrelated title matches nothing', () => {
    expect(similar('Plays Pokemon on Twitch', [], clouds)).toEqual([])
    expect(similar('', [''], clouds)).toEqual([])
  })

  test('the same link counts, however it is written', () => {
    const link = 'https://anthropic.com/news/golden-gate-claude/?utm_source=x#top'
    expect(slugs(similar('Something else', [link], clouds))).toEqual(['golden-gate'])
    expect(samePage('https://a.com/x?id=1')).not.toBe(samePage('https://a.com/x?id=2'))
  })

  test('only a near copy of a title is refused', () => {
    expect(sameTitle('Found 22 Firefox bugs', 'found 22 bugs in Firefox!')).toBe(true)
    expect(sameTitle('Found 22 Firefox bugs', 'Found 22 Chrome bugs')).toBe(false)
    for (const a of clouds) for (const b of clouds) if (a !== b) expect(sameTitle(a.title, b.title)).toBe(false)
  })
})
