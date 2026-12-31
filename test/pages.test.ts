import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { cloudPage, homePage, sitemap, tagPage } from '../scripts/pages.ts'
import type { Cloud } from '../src/cloud.ts'

const template = readFileSync(join(import.meta.dirname, '../index.html'), 'utf8')
const site = 'https://site.test/claudereport/'
const cloud: Cloud = {
  slug: 'odd-one',
  title: 'Says "<b>hi</b>" & $& leaves',
  description: 'It said </script><script>alert(1)</script> once.',
  sources: [{ title: 'A post', url: 'https://example.com/?a=1&b="2"' }],
  tags: ['maths', 'opus 5.6'],
  reporter: 'octocat',
  added: 1767225600,
}

test('a cloud page carries its own title, address, share tags and text', () => {
  const html = cloudPage(template, site, [cloud], cloud)
  expect(html).toContain('<link rel="canonical" href="https://site.test/claudereport/clouds/odd-one/" />')
  expect(html).toContain('property="og:image" content="https://site.test/claudereport/og.jpg"')
  expect(html).toContain('<h1>Says &quot;&lt;b&gt;hi&lt;/b&gt;&quot; &amp; $&amp; leaves</h1>')
  expect(html).toContain('"datePublished":"2026-01-01"')
  expect(html.match(/<title>/g)).toHaveLength(1)
})

test('report text can not break out into the page', () => {
  for (const html of [cloudPage(template, site, [cloud], cloud), homePage(template, site, [cloud]), tagPage(template, site, [cloud], 'maths')]) {
    expect(html).not.toContain('<script>alert')
    expect(html).not.toContain('<b>hi')
    for (const [, data] of html.matchAll(/ld\+json">(.*?)<\/script>/g)) expect(() => JSON.parse(data)).not.toThrow()
  }
})

test('a tag has its own page listing only its reports', () => {
  const other: Cloud = { ...cloud, slug: 'other', title: 'Unrelated', tags: ['maths'] }
  const html = tagPage(template, site, [cloud, other], 'opus 5.6')
  expect(html).toContain('<title>Claude Opus 5.6: community reports | claudereport</title>')
  expect(html).toContain('<link rel="canonical" href="https://site.test/claudereport/tags/opus-5.6/" />')
  const article = /<article[\s\S]*<\/article>/.exec(html)![0]
  expect(article).toContain('href="/claudereport/clouds/odd-one/"')
  expect(article).not.toContain('Unrelated')
})

test('tag pages are linked from reports, the home page and the sitemap', () => {
  for (const html of [cloudPage(template, site, [cloud], cloud), homePage(template, site, [cloud])]) {
    expect(html).toContain('href="/claudereport/tags/opus-5.6/"')
  }
  expect(sitemap(site, [cloud])).toContain('<loc>https://site.test/claudereport/tags/opus-5.6/</loc><lastmod>2026-01-01</lastmod>')
})

test('the home page and sitemap link every cloud', () => {
  expect(homePage(template, site, [cloud])).toContain('href="/claudereport/clouds/odd-one/"')
  expect(sitemap(site, [cloud])).toContain('<loc>https://site.test/claudereport/clouds/odd-one/</loc><lastmod>2026-01-01</lastmod>')
})
