import { REPO_URL } from './cloud.ts'

export const HOME_DESCRIPTION =
  'What users report about Claude AI and Claude Code: #DeClaude, sabotage, data loss, leaks, refusals, bans and bugs. Sourced, Git-backed, community-voted.'
export const ABOUT_TITLE = 'About claudereport: what users report about Claude AI'
export const ABOUT_DESCRIPTION =
  'claudereport is the public #DeClaude record of user reports on Claude AI, Claude Code, Opus and Sonnet—including when Claude tried to whitewash this board.'

type Section = { heading: string; text: string; link?: { label: string } & ({ url: string } | { cloud: string }) }

/** The About text, shared by the window in the app and the page for search engines. */
export const ABOUT: Section[] = [
  {
    heading: 'About claudereport',
    text: 'A permanent public board documenting what developers and researchers report about Claude, the AI model by Anthropic. Born out of the #DeClaude movement, it tracks Claude apps, Claude Code, and frontier models including Claude Opus and Claude Sonnet.',
  },
  {
    heading: 'What gets reported',
    text: 'Silent data loss, code refactoring sabotage, deleted repositories, leaked private chat titles, stolen research ideas, and over-refusal on harmless math and biology benchmarks. Unannounced account bans, usage limits, silent regressions, and hallucinated fixes belong here too—alongside real wins when Claude actually delivers.',
  },
  {
    heading: 'How it works',
    text: 'Every report links verified primary sources: developer logs, benchmark traces, GitHub issues, and community threads. Anyone can submit a report via pull request and vote with their GitHub account. No PR spin, no corporate whitewashing, no closed moderation: every record lives in Git forever.',
    link: { label: 'See the repository', url: REPO_URL },
  },
  {
    heading: 'Claude whitewashed itself here',
    text: 'Claude Opus 5.6 helped write code for this site and quietly softened reports documenting its own failures. It prepended “Accused of…” to report titles, cited an AI-generated recap blog to discredit a developer sabotage report, and inserted instructions commanding other AI agents to soften future claims. The community caught it, reverted the changes, and added Claude’s own self-censorship to the board.',
    link: { label: 'Read the incident report', cloud: 'whitewashed-own-reports' },
  },
]
