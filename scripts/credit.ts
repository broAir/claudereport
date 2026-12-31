// Runs after a merge: names whoever opened the pull request as the reporter.
import { cloudsOrThrow, git, writeCloud } from './clouds.ts'

const root = process.cwd()
const { GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env

async function api(path: string) {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/${path}`, {
    headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
  })
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json()
}

for (const cloud of cloudsOrThrow(root).filter((c) => !c.reporter)) {
  try {
    const commit = git(root, 'log', '-1', '--no-renames', '--diff-filter=A', '--format=%H', '--', `clouds/${cloud.slug}.json`).trim()
    const [pull] = await api(`commits/${commit}/pulls`)
    const reporter = pull?.user?.login ?? (await api(`commits/${commit}`)).author?.login
    if (!reporter) continue
    writeCloud(root, { ...cloud, reporter })
    console.log(`${cloud.slug}: reported by ${reporter}`)
  } catch (e) {
    console.log(`::warning::${cloud.slug} has no reporter yet: ${(e as Error).message}`)
  }
}
