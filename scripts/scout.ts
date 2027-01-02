import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkCloud, cloudsOrThrow, git, writeCloud, type CloudFile } from './clouds.ts'
import { samePage, similar } from '../src/find.ts'
import { slugify, type Source } from '../src/cloud.ts'
import { tidyTag } from '../src/tags.ts'

export type Candidate = {
  title: string
  url: string
  discussionUrl?: string
  score: number
  date: number // epoch seconds
  summary?: string
  source: 'hn' | 'github' | 'declaude'
}

export type ScoutDecision =
  | { action: 'SKIP'; reason: string; candidate: Candidate }
  | { action: 'SOURCE'; targetSlug: string; note: string; candidate: Candidate }
  | { action: 'NEW'; slug: string; title: string; tags: string[]; note: string; candidate: Candidate }

export function isAlreadySourced(url: string, clouds: CloudFile[]): boolean {
  const target = samePage(url)
  if (!target) return false
  return clouds.some((cloud) => cloud.sources.some((s) => samePage(s.url) === target))
}

export function parseDeClaudeFeed(xml: string): Candidate[] {
  const items: Candidate[] = []
  const itemRegex = /<item>([\s\S]*?)<\/item>/g
  let match: RegExpExecArray | null
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1]
    const titleMatch = /<title>(.*?)<\/title>/.exec(block)
    const linkMatch = /<link>(.*?)<\/link>/.exec(block)
    const sourceMatch = /<dc:source>(.*?)<\/dc:source>/.exec(block)
    const descMatch = /<description>([\s\S]*?)<\/description>/.exec(block)
    const dateMatch = /<dc:date>(.*?)<\/dc:date>/.exec(block)

    const title = titleMatch?.[1]?.trim()
    const url = sourceMatch?.[1]?.trim() || linkMatch?.[1]?.trim()
    const date = dateMatch?.[1] ? Math.floor(new Date(dateMatch[1]).getTime() / 1000) : Math.floor(Date.now() / 1000)
    const summary = descMatch?.[1]?.trim()

    if (title && url && url.startsWith('https://')) {
      items.push({
        title,
        url,
        discussionUrl: linkMatch?.[1]?.trim(),
        score: 100, // DeClaude curated timeline items carry high baseline weight
        date,
        summary,
        source: 'declaude',
      })
    }
  }
  return items
}

type AlgoliaHit = {
  title?: string
  url?: string
  objectID?: string
  points?: number
  created_at_i?: number
  story_text?: string
}

export function parseHackerNews(hits: AlgoliaHit[]): Candidate[] {
  const candidates: Candidate[] = []
  for (const hit of hits) {
    const title = hit.title?.trim()
    const url = hit.url || (hit.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : '')
    if (!title || !url) continue
    candidates.push({
      title,
      url,
      discussionUrl: hit.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : undefined,
      score: hit.points ?? 0,
      date: hit.created_at_i ?? Math.floor(Date.now() / 1000),
      summary: hit.story_text ? hit.story_text.slice(0, 300) : undefined,
      source: 'hn',
    })
  }
  return candidates
}

type GitHubIssue = {
  title: string
  url: string
  commentsCount: number
  createdAt: string
}

export function parseGitHubIssues(issues: GitHubIssue[]): Candidate[] {
  return issues
    .filter((issue) => issue.title && issue.url)
    .map((issue) => ({
      title: issue.title.replace(/^\[BUG\]\s*/i, '').trim(),
      url: issue.url,
      score: issue.commentsCount * 10,
      date: Math.floor(new Date(issue.createdAt).getTime() / 1000),
      source: 'github',
    }))
}

export async function fetchHackerNews(sinceDays = 14, minPoints = 40): Promise<Candidate[]> {
  const since = Math.floor(Date.now() / 1000) - sinceDays * 86400
  const queries = ['claude', 'opus 5.6', 'claude code', 'anthropic', 'declaude']
  const candidates: Candidate[] = []
  const seenIds = new Set<string>()

  for (const q of queries) {
    try {
      const endpoint = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=20&numericFilters=created_at_i>${since},points>${minPoints}`
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(10_000) })
      if (!res.ok) continue
      const data = (await res.json()) as { hits: AlgoliaHit[] }
      for (const hit of data.hits) {
        if (hit.objectID && !seenIds.has(hit.objectID)) {
          seenIds.add(hit.objectID)
          candidates.push(...parseHackerNews([hit]))
        }
      }
    } catch {
      // Ignore intermittent API network failures
    }
  }
  return candidates
}

export async function fetchDeClaudeFeed(): Promise<Candidate[]> {
  try {
    const res = await fetch('https://de-claude.net/feed.xml', { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return []
    return parseDeClaudeFeed(await res.text())
  } catch {
    return []
  }
}

export async function fetchGitHubCandidates(sinceDays = 14): Promise<Candidate[]> {
  try {
    const sinceDate = new Date(Date.now() - sinceDays * 86400 * 1000).toISOString().slice(0, 10)
    const run = spawnSync(
      'gh',
      [
        'search',
        'issues',
        '--repo',
        'anthropics/claude-code',
        '--sort',
        'comments',
        '--limit',
        '20',
        '--json',
        'title,url,commentsCount,createdAt',
        `created:>${sinceDate}`,
      ],
      { encoding: 'utf8', timeout: 15_000 },
    )
    if (run.status !== 0 || !run.stdout) return []
    return parseGitHubIssues(JSON.parse(run.stdout))
  } catch {
    return []
  }
}

const COPILOT_PROMPT = `You are scouting user reports on Claude AI for claudereport (https://broair.github.io/claudereport/).
The board records user reports of sabotage, data loss, refusals, bans, leaks, bugs, or wins.
Compare the CANDIDATE STORY below with the EXISTING REPORTS on the board.

Rules:
1. If the candidate covers the SAME INCIDENT or BEHAVIOR as an existing report, reply:
ACTION: SOURCE <slug>
NOTE: <one direct sentence summarizing what this source adds, <= 300 chars, no hedging>

2. If the candidate is a DISTINCT, CONCRETE user incident or bug with evidence (not generic opinion, licensing commentary, or general AI slop essay), reply:
ACTION: NEW
TITLE: <direct factual title, 1 to 32 characters, no hedging with accused of/allegedly/reportedly>
TAGS: <1 to 4 comma-separated tags e.g. refusals, research, opus 5.6>
NOTE: <one direct sentence summarizing what happened, <= 300 chars, no hedging>

3. If it does not report a concrete Claude event, is satire, meta commentary, or a duplicate, reply:
ACTION: SKIP <reason in a few words>

Reply with only the marked lines.`

export function askCopilot(candidate: Candidate, clouds: CloudFile[]): ScoutDecision | null {
  const summary = [
    `CANDIDATE STORY:`,
    `Title: ${candidate.title}`,
    `URL: ${candidate.url}`,
    candidate.discussionUrl && `Discussion: ${candidate.discussionUrl}`,
    candidate.summary && `Summary: ${candidate.summary}`,
    `Score: ${candidate.score}`,
    ``,
    `EXISTING REPORTS:`,
    ...clouds.map((c) => `- ${c.slug}: "${c.title}" (${c.sources.length} sources, tags: ${c.tags?.join(', ') || 'none'})`),
  ].filter(Boolean).join('\n')

  const input = `${COPILOT_PROMPT}\n\n${summary}`
  const run = spawnSync(
    'copilot',
    [
      '--silent',
      '--no-color',
      '--no-ask-user',
      '--no-auto-update',
      '--no-custom-instructions',
      '--disable-builtin-mcps',
      '--disallow-temp-dir',
      '--deny-tool=shell',
      '--deny-tool=write',
      '--deny-tool=url',
    ],
    { input, encoding: 'utf8', timeout: 60_000 },
  )

  if (run.status !== 0 || !run.stdout) return null
  const out = run.stdout.trim()

  const actionMatch = /^ACTION:\s*(SKIP|SOURCE|NEW)(?:\s+(.+))?$/m.exec(out)
  if (!actionMatch) return null
  const action = actionMatch[1]
  const arg = actionMatch[2]?.trim() ?? ''

  if (action === 'SKIP') {
    return { action: 'SKIP', reason: arg || 'Not a concrete report', candidate }
  }

  const noteMatch = /^NOTE:\s*(.+)$/m.exec(out)
  const note = noteMatch?.[1]?.trim() || candidate.title

  if (action === 'SOURCE') {
    const slug = arg.split(/\s+/)[0]
    const target = clouds.find((c) => c.slug === slug)
    if (target && target.sources.length < 10) {
      return { action: 'SOURCE', targetSlug: target.slug, note, candidate }
    }
  }

  if (action === 'NEW') {
    const titleMatch = /^TITLE:\s*(.+)$/m.exec(out)
    const tagsMatch = /^TAGS:\s*(.+)$/m.exec(out)
    const title = titleMatch?.[1]?.trim().slice(0, 32) || candidate.title.slice(0, 32)
    const tags = (tagsMatch?.[1] ?? 'research')
      .split(',')
      .map((t) => tidyTag(t.trim()))
      .filter(Boolean)
      .slice(0, 4)

    const slug = slugify(title, clouds.map((c) => c.slug))
    return { action: 'NEW', slug, title, tags, note, candidate }
  }

  return null
}

export function cleanTitle(title: string): string {
  const sanitized = title.replace(/['"“”]/g, '').replace(/\s+/g, ' ').trim()
  if (sanitized.length <= 32) return sanitized
  const truncated = sanitized.slice(0, 32)
  const lastSpace = truncated.lastIndexOf(' ')
  return (lastSpace > 10 ? truncated.slice(0, lastSpace) : truncated).trim()
}

export function classifyAlgorithmic(candidate: Candidate, clouds: CloudFile[]): ScoutDecision {
  const matches = similar(candidate.title, [candidate.url], clouds)
  let best = matches[0]

  if (!best) {
    // Check if majority of an existing cloud's title words appear in candidate
    const plain = (t: string) => t.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ')
    const words = new Set(plain(candidate.title).split(/\s+/).filter((w) => w.length > 3))
    for (const cloud of clouds) {
      const titleWords = plain(cloud.title).split(/\s+/).filter((w) => w.length > 3)
      const shared = titleWords.filter((w) => words.has(w)).length
      if (titleWords.length >= 2 && shared / titleWords.length >= 0.5) {
        best = cloud
        break
      }
    }
  }

  // If there's an existing cloud that clearly matches this topic
  if (best && best.sources.length < 10) {
    return {
      action: 'SOURCE',
      targetSlug: best.slug,
      note: candidate.summary?.slice(0, 240) || candidate.title.slice(0, 120),
      candidate,
    }
  }

  // Filter obvious meta / opinion stories
  if (/\b(license|mitnc|pricing|canceling|goodbye|slop|stock|valuation|ceo|amodei|funding)\b/i.test(candidate.title)) {
    return { action: 'SKIP', reason: 'Meta commentary / licensing / opinion', candidate }
  }

  // Check if candidate describes a concrete bug, refusal, or behavior
  const isReport = /\b(refuse|refuses|sabotage|deleted|wiped|leak|leaked|banned|blocked|broke|regression|trojan|scan|spyware)\b/i.test(
    candidate.title,
  )
  if (isReport && candidate.score >= 50) {
    const title = cleanTitle(candidate.title)
    const slug = slugify(title, clouds.map((c) => c.slug))
    return {
      action: 'NEW',
      slug,
      title,
      tags: ['refusals', 'research'],
      note: candidate.summary?.slice(0, 240) || candidate.title.slice(0, 120),
      candidate,
    }
  }

  return { action: 'SKIP', reason: 'Below score threshold or not an incident', candidate }
}

export function hasCopilot(): boolean {
  try {
    const check = spawnSync('copilot', ['--version'], { encoding: 'utf8', timeout: 3000 })
    return check.status === 0
  } catch {
    return false
  }
}

export function formatShortlist(decisions: ScoutDecision[]): string {
  const lines: string[] = []
  for (const d of decisions) {
    if (d.action === 'NEW') {
      lines.push(`NEW     ${d.title} | ${d.candidate.url} | ${d.candidate.score} pts | ${d.note}`)
    } else if (d.action === 'SOURCE') {
      lines.push(`SOURCE  clouds/${d.targetSlug}.json | ${d.candidate.url} | ${d.note}`)
    } else {
      lines.push(`SKIP    ${d.candidate.url} | ${d.reason}`)
    }
  }
  return lines.join('\n')
}

export async function applyDecision(root: string, decision: ScoutDecision, createPr = false) {
  if (decision.action === 'SKIP') return false

  const branchName =
    decision.action === 'NEW'
      ? `scout/report-${decision.slug}`
      : `scout/add-source-${decision.targetSlug}-${Date.now().toString(36)}`

  if (createPr) {
    git(root, 'checkout', 'main')
    git(root, 'switch', '-c', branchName, 'main')
  }

  let filePath = ''
  let commitMessage = ''
  let prBody = ''

  if (decision.action === 'NEW') {
    filePath = join(root, 'clouds', `${decision.slug}.json`)
    const cloudData: Omit<CloudFile, 'slug'> = {
      title: decision.title,
      tags: decision.tags,
      sources: [
        {
          title: decision.candidate.title.slice(0, 120),
          url: decision.candidate.url,
          note: decision.note.slice(0, 500),
        },
      ],
    }
    const errors = checkCloud(decision.slug, cloudData)
    if (errors.length) {
      console.error(`Validation failed for ${decision.slug}:`, errors.join(', '))
      if (createPr) git(root, 'checkout', 'main')
      return false
    }
    writeFileSync(filePath, JSON.stringify(cloudData, null, 2) + '\n')
    commitMessage = `Add report: ${decision.title}`
    prBody = `Automated scout report: ${decision.title}.\n\nSource: ${decision.candidate.url}\nNote: ${decision.note}`
  } else if (decision.action === 'SOURCE') {
    filePath = join(root, 'clouds', `${decision.targetSlug}.json`)
    const clouds = cloudsOrThrow(root)
    const target = clouds.find((c) => c.slug === decision.targetSlug)
    if (!target) return false

    const newSource: Source = {
      title: decision.candidate.title.slice(0, 120),
      url: decision.candidate.url,
      note: decision.note.slice(0, 500),
    }
    target.sources.push(newSource)
    writeCloud(root, target)
    commitMessage = `Add source: ${target.title}`
    prBody = `Automated scout added a new primary source for ${target.title}.\n\nSource: ${decision.candidate.url}\nNote: ${decision.note}`
  }

  if (createPr) {
    git(root, 'add', filePath)
    git(root, 'commit', '-m', commitMessage)
    git(root, 'push', '-u', 'origin', branchName)
    const pr = spawnSync('gh', ['pr', 'create', '--title', commitMessage, '--body', prBody], {
      cwd: root,
      encoding: 'utf8',
    })
    console.log(pr.stdout || pr.stderr)
    git(root, 'checkout', 'main')
  }

  return true
}

export async function scout(options: { days?: number; limit?: number; pr?: boolean; copilot?: boolean } = {}) {
  const root = process.cwd()
  const clouds = cloudsOrThrow(root)
  const days = options.days ?? 14
  const limit = options.limit ?? 5
  const useCopilot = options.copilot ?? hasCopilot()

  console.log(`Scouting candidate stories from Hacker News, DeClaude, and GitHub (last ${days} days)...`)
  const [hnHits, declaudeHits, ghHits] = await Promise.all([
    fetchHackerNews(days),
    fetchDeClaudeFeed(),
    fetchGitHubCandidates(days),
  ])

  const allCandidates = [...hnHits, ...declaudeHits, ...ghHits].sort((a, b) => b.score - a.score)
  console.log(`Found ${allCandidates.length} candidate stories. Evaluating and deduplicating...`)

  const decisions: ScoutDecision[] = []
  const seenUrls = new Set<string>()

  for (const candidate of allCandidates) {
    if (seenUrls.has(candidate.url)) continue
    seenUrls.add(candidate.url)

    if (isAlreadySourced(candidate.url, clouds)) {
      decisions.push({ action: 'SKIP', reason: 'Already in clouds', candidate })
      continue
    }

    let decision: ScoutDecision | null = null
    if (useCopilot) {
      decision = askCopilot(candidate, clouds)
    }
    if (!decision) {
      decision = classifyAlgorithmic(candidate, clouds)
    }

    decisions.push(decision)
  }

  console.log('\n--- Scouting Shortlist ---\n')
  console.log(formatShortlist(decisions.slice(0, 25)))
  console.log('---------------------------\n')

  if (options.pr) {
    const actionable = decisions.filter((d) => d.action === 'NEW' || d.action === 'SOURCE').slice(0, limit)
    console.log(`Applying ${actionable.length} actionable report(s) as pull requests...`)
    for (const d of actionable) {
      await applyDecision(root, d, true)
    }
  }

  return decisions
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const pr = args.includes('--pr')
  const limitIdx = args.indexOf('--limit')
  const limit = limitIdx !== -1 ? Number(args[limitIdx + 1]) : 3
  const daysIdx = args.indexOf('--days')
  const days = daysIdx !== -1 ? Number(args[daysIdx + 1]) : 14

  await scout({ pr, limit, days })
}
