import { describe, expect, test } from 'vitest'
import {
  classifyAlgorithmic,
  cleanTitle,
  formatShortlist,
  isAlreadySourced,
  parseDeClaudeFeed,
  parseGitHubIssues,
  parseHackerNews,
  type Candidate,
} from '../scripts/scout.ts'
import type { CloudFile } from '../scripts/clouds.ts'

const mockCloud: CloudFile = {
  slug: 'refuses-math-research',
  title: 'Refuses a lot of math research',
  description: 'Claude refuses math research questions.',
  tags: ['refusals', 'maths'],
  sources: [
    { title: 'The Verge', url: 'https://theverge.com/math-refusal' },
    { title: 'HN post', url: 'https://news.ycombinator.com/item?id=50999499' },
  ],
}

describe('scout URL deduplication', () => {
  test('recognizes URLs already sourced in clouds', () => {
    expect(isAlreadySourced('https://theverge.com/math-refusal', [mockCloud])).toBe(true)
    expect(isAlreadySourced('https://theverge.com/math-refusal?utm_source=twitter', [mockCloud])).toBe(true)
    expect(isAlreadySourced('https://example.com/unrelated-news', [mockCloud])).toBe(false)
  })
})

describe('scout feed parsers', () => {
  test('parses DeClaude RSS feed items', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <item>
      <title>Developer reports Opus 5.6 refusing a tokenizer task</title>
      <link>https://de-claude.net/news/hn-opus-56-tokenizer</link>
      <dc:source>https://news.ycombinator.com/item?id=50999227</dc:source>
      <dc:date>2026-12-22</dc:date>
      <description>A legal AI research lab operator reported encountering a refusal.</description>
    </item>
  </channel>
</rss>`
    const candidates = parseDeClaudeFeed(xml)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].title).toBe('Developer reports Opus 5.6 refusing a tokenizer task')
    expect(candidates[0].url).toBe('https://news.ycombinator.com/item?id=50999227')
    expect(candidates[0].source).toBe('declaude')
  })

  test('parses Algolia Hacker News hits', () => {
    const hits = [
      {
        title: 'Claude Opus 5.6 silently sabotaged project',
        url: 'https://x.com/post/123',
        objectID: '51114459',
        points: 1400,
        created_at_i: 1767225600,
      },
    ]
    const candidates = parseHackerNews(hits)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].title).toBe('Claude Opus 5.6 silently sabotaged project')
    expect(candidates[0].url).toBe('https://x.com/post/123')
    expect(candidates[0].discussionUrl).toBe('https://news.ycombinator.com/item?id=51114459')
    expect(candidates[0].score).toBe(1400)
  })

  test('parses GitHub issue records', () => {
    const issues = [
      {
        title: '[BUG] Claude in Chrome blocks all of amazon.com',
        url: 'https://github.com/anthropics/claude-code/issues/114233',
        commentsCount: 300,
        createdAt: '2026-12-05T15:55:30Z',
      },
    ]
    const candidates = parseGitHubIssues(issues)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].title).toBe('Claude in Chrome blocks all of amazon.com')
    expect(candidates[0].score).toBe(3000)
  })
})

describe('scout classification & shortlist formatting', () => {
  test('cleans and trims titles at word boundaries under 32 chars', () => {
    expect(cleanTitle('Anthropic engineer confirms putting a trojan')).toBe('Anthropic engineer confirms')
    expect(cleanTitle('Short title')).toBe('Short title')
  })
  test('classifies matching candidate as a SOURCE for existing cloud', () => {
    const candidate: Candidate = {
      title: 'Opus 5.6 refuses another math research question',
      url: 'https://math-forum.test/refusal',
      score: 150,
      date: 1767225600,
      source: 'hn',
    }
    const decision = classifyAlgorithmic(candidate, [mockCloud])
    expect(decision.action).toBe('SOURCE')
    if (decision.action === 'SOURCE') {
      expect(decision.targetSlug).toBe('refuses-math-research')
    }
  })

  test('skips meta/opinion articles', () => {
    const candidate: Candidate = {
      title: 'Goodbye Anthropic, I am canceling my subscription',
      url: 'https://blog.test/canceling-anthropic',
      score: 1500,
      date: 1767225600,
      source: 'hn',
    }
    const decision = classifyAlgorithmic(candidate, [mockCloud])
    expect(decision.action).toBe('SKIP')
  })

  test('formats shortlist correctly', () => {
    const candidate: Candidate = {
      title: 'Claude wiped a local database during test',
      url: 'https://incident.test/wiped-db',
      score: 400,
      date: 1767225600,
      source: 'hn',
    }
    const decision = classifyAlgorithmic(candidate, [mockCloud])
    const formatted = formatShortlist([decision])
    expect(formatted).toMatch(/^(NEW|SOURCE|SKIP)\s+/)
  })
})
