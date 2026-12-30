// Runs on pull requests, for clouds the pull request adds: fails on a title
// that is already taken, warns when an existing cloud may cover the same thing.
import { spawnSync } from 'node:child_process'
import { sameTitle, similar } from '../src/find.ts'
import { loadSite } from './clouds.ts'

const base = process.argv[2] ?? 'origin/main'
const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=A', `${base}...HEAD`, '--', 'clouds'], { encoding: 'utf8' })
if (diff.status !== 0) throw new Error(diff.stderr)
const added = new Set(diff.stdout.split('\n').filter(Boolean).map((path) => path.slice('clouds/'.length, -'.yml'.length)))

const clouds = loadSite(process.cwd())
for (const cloud of clouds.filter(({ slug }) => added.has(slug))) {
  const others = clouds.filter((other) => other !== cloud)
  for (const match of similar(cloud.title, cloud.sources.map((s) => s.url), others).slice(0, 3)) {
    const taken = sameTitle(cloud.title, match.title)
    const advice = taken ? 'Already reported' : 'Might be the same report'
    console.log(`::${taken ? 'error' : 'warning'} file=clouds/${cloud.slug}.yml::${advice}: "${match.title}". If so, add your source to clouds/${match.slug}.yml instead.`)
    if (taken) process.exitCode = 1
  }
}
console.log(`${added.size} new clouds compared`)
