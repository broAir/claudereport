// Runs on pull requests that touch clouds: node scripts/check-pr.ts <base commit> <author>
import { sameTitle, similar } from '../src/find.ts'
import { allTags, otherSpelling } from '../src/tags.ts'
import { cloudAt, git, loadSite } from './clouds.ts'

const [base, author] = process.argv.slice(2)
const root = process.cwd()
const fork = git(root, 'merge-base', base, 'HEAD').trim()
if (!fork) throw new Error(`No common history with ${base}`)

function report(level: 'error' | 'warning', slug: string, message: string) {
  console.log(`::${level} file=clouds/${slug}.json::${message}`)
  if (level === 'error') process.exitCode = 1
}

const clouds = loadSite(root)
for (const cloud of clouds) {
  const before = cloudAt(root, fork, cloud.slug)
  const others = clouds.filter((other) => other !== cloud)
  const used = allTags(others)
  for (const tag of cloud.tags ?? []) {
    const same = !before?.tags?.includes(tag) && otherSpelling(tag, used)
    if (same) report('error', cloud.slug, `Use the tag "${same}" instead of "${tag}", it is already in use`)
  }
  if (cloud.description !== before?.description) {
    report('error', cloud.slug, before ? 'Leave the description as it was, it is rewritten after the merge' : 'Remove the description, it is written after the merge')
  }
  if (before) {
    if (cloud.reporter !== before.reporter) report('error', cloud.slug, 'Leave the reporter as it was')
    continue
  }
  if (cloud.reporter && cloud.reporter.toLowerCase() !== author.toLowerCase()) {
    report('error', cloud.slug, `The reporter must be you, ${author}. You can also leave it out`)
  }
  for (const match of similar(cloud.title, cloud.sources.map((s) => s.url), others).slice(0, 3)) {
    const taken = sameTitle(cloud.title, match.title)
    report(
      taken ? 'error' : 'warning',
      cloud.slug,
      `${taken ? 'Already reported' : 'Might be the same report'}: "${match.title}". If so, add your source to clouds/${match.slug}.json instead`,
    )
  }
}
