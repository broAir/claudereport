import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { checkCloud, git, readClouds, writeCloud, type CloudFile } from '../scripts/clouds.ts'
import { cleanReply, hackerNewsText, htmlToText, pageText } from '../scripts/summarize.ts'
import { newCloudUrl, slugify } from '../src/cloud.ts'
import { tagsFrom } from '../src/tags.ts'

const root = join(import.meta.dirname, '..')
const source = { title: 'A post', url: 'https://example.com/a' }

describe('cloud files', () => {
  test('every cloud in the repo is valid', () => {
    const { errors } = readClouds(root)
    expect(errors).toEqual([])
  })

  test.each([
    ['33 character title', { title: 'x'.repeat(33), sources: [source] }, '33 characters'],
    ['hedged title', { title: 'Accused of stealing data', sources: [source] }, 'without hedging'],
    ['no title', { sources: [source] }, 'title is missing'],
    ['no sources', { title: 'Hi', sources: [] }, '1 to 10 links'],
    ['http link', { title: 'Hi', sources: [{ ...source, url: 'http://example.com' }] }, 'https://'],
    ['script link', { title: 'Hi', sources: [{ ...source, url: 'javascript:alert(1)' }] }, 'https://'],
    ['same link twice', { title: 'Hi', sources: [source, source] }, 'repeats a link'],
    ['281 character description', { title: 'Hi', description: 'x'.repeat(281), sources: [source] }, '281 characters'],
    ['a link as reporter', { title: 'Hi', reporter: 'a/../b', sources: [source] }, 'GitHub username'],
    ['no tags in the list', { title: 'Hi', tags: [], sources: [source] }, '1 to 6 tags'],
    ['a tag in capitals', { title: 'Hi', tags: ['Opus 5.6'], sources: [source] }, 'lowercase'],
    ['a tag that is not text', { title: 'Hi', tags: [5], sources: [source] }, 'tag 5 must be'],
    ['the same tag twice', { title: 'Hi', tags: ['maths', 'maths'], sources: [source] }, 'repeats a tag'],
    ['made-up field', { title: 'Hi', votes: 99, sources: [source] }, 'unknown field'],
    ['a plain string', 'Hi', 'must contain'],
  ])('rejects %s', (_, data, message) => {
    expect(checkCloud('ok', data).join()).toContain(message)
  })

  test('counts characters, not bytes', () => {
    expect(checkCloud('ok', { title: '🟧'.repeat(32), sources: [source] })).toEqual([])
  })

  test('rejects a bad file name', () => {
    expect(checkCloud('Bad Name', { title: 'Hi', sources: [source] })).toHaveLength(1)
  })
})

describe('new cloud link', () => {
  test('makes a file that passes the check, whatever the title', () => {
    const title = 'It\'s: "odd" # {yes} – ok'
    const url = new URL(newCloudUrl(title, tagsFrom('Opus 5.6, #Maths,, maths, Claude-Code, a tag that is far too long'), source, [], 'octocat'))
    const data = JSON.parse(url.searchParams.get('value')!)
    expect(data).toEqual({ title, tags: ['opus 5.6', 'maths', 'claude code', 'a tag that is far to'], sources: [source], reporter: 'octocat' })
    expect(checkCloud(slugify(title, []), data)).toEqual([])
  })

  test('avoids names already in use', () => {
    expect(slugify('Café time!', ['cafe-time'])).toBe('cafe-time-2')
    expect(slugify('こんにちは', [])).toBe('cloud')
  })
})

describe('descriptions', () => {
  test('page text drops markup and scripts', () => {
    expect(htmlToText('<head><title>x</title></head><p>A &amp; B</p><script>bad()</script>')).toBe('A & B')
  })

  test('reads the article, not the menus around it', () => {
    const story = 'What happened, in detail. '.repeat(10)
    expect(pageText(`<div>Menu</div><article class="x"><p>${story}</p></article><div>Other</div>`)).toBe(story.trim())
    expect(pageText('<p>Short page</p>')).toBe('Short page')
  })

  test('follows a Hacker News post to the story it links to', async () => {
    const post = JSON.stringify({ title: 'Look at this', url: 'https://example.com/story', children: [{ text: 'I &#x2F; we agree' }] })
    const text = await hackerNewsText(post, async (url) => (url === 'https://example.com/story' ? '<p>The whole story</p>' : ''))
    expect(text).toContain('POST: Look at this')
    expect(text).toContain('The whole story')
    expect(text).toContain('I / we agree')
    expect(await hackerNewsText(post, () => Promise.reject(new Error('down')))).toContain('POST: Look at this')
  })

  test('keeps a plain reply and drops anything odd', () => {
    expect(cleanReply('DESCRIPTION: "Claude wrote a compiler in Rust."\n')).toBe('Claude wrote a compiler in Rust.')
    expect(cleanReply('DESCRIPTION: A developer made an unverified allegation about Claude.')).toBeNull()
    expect(cleanReply('DESCRIPTION: Read more about it at https://example.com now')).toBeNull()
    expect(cleanReply(`DESCRIPTION: ${'x'.repeat(281)}`)).toBeNull()
    expect(cleanReply('DESCRIPTION: no')).toBeNull()
    expect(cleanReply('NONE')).toBeNull()
    expect(cleanReply("I don't see any piped source material. Please provide the text.")).toBeNull()
  })

})

describe('after a merge and on a pull request', () => {
  const old: CloudFile = { slug: 'old', title: 'Found 22 Firefox bugs', description: 'Claude found bugs in Firefox.', tags: ['maths', 'opus 5.6'], sources: [source], reporter: 'ann' }
  const fresh: CloudFile = { slug: 'fresh', title: 'Fresh', sources: [{ title: 'Local', url: 'https://localhost:1/x', note: 'The note text' }] }

  /** A small git repo with one described cloud on main. */
  function repo() {
    const dir = mkdtempSync(join(tmpdir(), 'clouds-'))
    mkdirSync(join(dir, 'clouds'))
    git(dir, 'init', '-q', '-b', 'main')
    writeCloud(dir, old)
    const commit = () => {
      git(dir, 'add', 'clouds')
      git(dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'x')
    }
    commit()
    return { dir, commit, base: git(dir, 'rev-parse', 'HEAD').trim() }
  }
  const read = (dir: string, slug: string) => readClouds(dir).clouds.find((c) => c.slug === slug)

  function summarize(dir: string, copilot: string) {
    const bin = mkdtempSync(join(tmpdir(), 'bin-'))
    // Like the real one, it never sees piped text when -p is used.
    const readsPipe = 'case " $* " in *" -p "*) ;; *) cat > "$SEEN";; esac'
    writeFileSync(join(bin, 'copilot'), `#!/bin/sh\n${readsPipe}\n${copilot}\n`)
    chmodSync(join(bin, 'copilot'), 0o755)
    return spawnSync(process.execPath, [join(root, 'scripts/summarize.ts')], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, SEEN: join(bin, 'seen') },
    }).stdout + (existsSync(join(bin, 'seen')) ? readFileSync(join(bin, 'seen'), 'utf8') : '')
  }

  test('describes a new cloud from its sources and leaves the rest alone', () => {
    const { dir, commit } = repo()
    writeCloud(dir, fresh)
    commit()
    const out = summarize(dir, 'echo "DESCRIPTION: Claude did a fresh new thing."')
    expect(out).toContain('1 of 2 clouds')
    expect(out).toContain('NOTE: The note text')
    expect(read(dir, 'fresh')).toEqual({ ...fresh, description: 'Claude did a fresh new thing.' })
    expect(read(dir, 'old')).toEqual(old)
  })

  test('describes a cloud again once it gains a source, and only once', () => {
    const { dir, commit } = repo()
    writeCloud(dir, { ...old, sources: [source, fresh.sources[0]] })
    commit()
    expect(summarize(dir, 'echo "DESCRIPTION: Claude found even more bugs."')).toContain('1 of 1 clouds')
    commit()
    expect(summarize(dir, 'echo "DESCRIPTION: Should not be asked again."')).toContain('0 of 1 clouds')
    expect(read(dir, 'old')!.description).toBe('Claude found even more bugs.')
  })

  test('a reply that is not a description is never published', () => {
    const { dir, commit } = repo()
    writeCloud(dir, fresh)
    commit()
    expect(summarize(dir, 'echo "Please provide the text you want me to summarize."')).toContain('no usable description')
    expect(read(dir, 'fresh')).toEqual(fresh)
  })

  test('says so when the sources are not enough', () => {
    const { dir, commit } = repo()
    writeCloud(dir, fresh)
    commit()
    expect(summarize(dir, 'echo NONE')).toContain("the sources don't say what happened")
  })

  test('a Copilot failure warns and lets the site deploy', () => {
    const { dir, commit } = repo()
    writeCloud(dir, fresh)
    commit()
    expect(summarize(dir, 'echo "no access" >&2; exit 1')).toContain('::warning::fresh has no new description: no access')
    expect(read(dir, 'fresh')).toEqual(fresh)
  })

  function checkPr(change: (dir: string) => void) {
    const { dir, commit, base } = repo()
    change(dir)
    commit()
    const run = spawnSync(process.execPath, [join(root, 'scripts/check-pr.ts'), base, 'bob'], { cwd: dir, encoding: 'utf8' })
    return { ok: run.status === 0, out: run.stdout + run.stderr }
  }

  test('accepts a new cloud, a new source and new tags', () => {
    expect(checkPr((dir) => writeCloud(dir, { ...old, tags: ['maths', 'coding'] }))).toEqual({ ok: true, out: '' })
    expect(checkPr((dir) => writeCloud(dir, { ...fresh, tags: ['opus 5.5', 'opus 5.6'] }))).toEqual({ ok: true, out: '' })
    expect(checkPr((dir) => writeCloud(dir, { ...fresh, reporter: 'Bob' }))).toEqual({ ok: true, out: '' })
    expect(checkPr((dir) => writeCloud(dir, { ...old, sources: [source, fresh.sources[0]] }))).toEqual({ ok: true, out: '' })
  })

  test.each([
    ['a copied title', { ...fresh, title: 'Found 22 bugs in Firefox' }, 'Already reported: "Found 22 Firefox bugs"'],
    ['a handwritten description', { ...fresh, description: 'Mine.' }, 'Remove the description'],
    ['an edited description', { ...old, description: 'Mine.' }, 'Leave the description'],
    ["someone else's name", { ...fresh, reporter: 'ann' }, 'The reporter must be you, bob'],
    ['another spelling of a tag', { ...fresh, tags: ['math'] }, 'Use the tag "maths"'],
    ['a changed reporter', { ...old, reporter: 'bob' }, 'Leave the reporter'],
  ])('refuses %s', (_, cloud, message) => {
    const { ok, out } = checkPr((dir) => writeCloud(dir, cloud))
    expect(ok).toBe(false)
    expect(out).toContain(message)
  })

  test('warns about a report that shares a source', () => {
    const { ok, out } = checkPr((dir) => writeCloud(dir, { ...fresh, sources: [source] }))
    expect(ok).toBe(true)
    expect(out).toContain('::warning file=clouds/fresh.json::Might be the same report')
  })
})
