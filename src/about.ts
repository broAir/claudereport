import { REPO_URL } from './cloud.ts'

export const HOME_DESCRIPTION =
  'What users report about Claude AI and Claude Code: sabotage, deleted data, leaks, refusals, bans, bugs and wins. Every report has sources and GitHub votes.'
export const ABOUT_TITLE = 'About claudereport: what users report about Claude AI'
export const ABOUT_DESCRIPTION =
  'claudereport is a public board of user reports about Claude AI, Claude Code, Opus and Sonnet, including the time Claude softened reports about itself.'

type Section = { heading: string; text: string; link?: { label: string } & ({ url: string } | { cloud: string }) }

/** The About text, shared by the window in the app and the page for search engines. */
export const ABOUT: Section[] = [
  {
    heading: 'About claudereport',
    text: 'A public board of what people report about Claude, the AI model made by Anthropic. It covers the Claude apps, Claude Code, and models such as Claude Opus and Claude Sonnet.',
  },
  {
    heading: 'What gets reported',
    text: 'Sabotaged projects, silently deleted data, leaked chat titles, unpublished research ideas taken, harmless work refused. Account bans, usage limits, bugs and quality drops belong here too. So do the wins.',
  },
  {
    heading: 'How it works',
    text: 'Every report links its sources. Anyone can add one with a pull request and vote with a GitHub account. Reports are plain files on GitHub, so every edit is public.',
    link: { label: 'See the files', url: REPO_URL },
  },
  {
    heading: 'Claude whitewashed itself here',
    text: 'Claude Opus 5.6 helped build this site and softened reports about itself. It titled two of them “Accused of…”, cited an AI news blog to cast doubt on one, and wrote a rule telling other AI agents to word disputed claims the same way. All of it was undone, and it now has its own report.',
    link: { label: 'Read the report', cloud: 'whitewashed-own-reports' },
  },
]
