import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'yaml'
import { describe, expect, test } from 'vitest'
import { checkCloud, cloudHash, loadSite, readClouds, readSummary } from '../scripts/clouds.ts'
import { cleanReply, htmlToText } from '../scripts/summarize.ts'
import { newCloudUrl, slugify } from '../src/cloud.ts'

const root = join(import.meta.dirname, '..')
const source = { title: 'A post', url: 'https://example.com/a' }

describe('cloud files', () => {
  test('every cloud in the repo is valid and has a current description', () => {
    const { clouds, errors } = readClouds(root)
    expect(errors).toEqual([])
    expect(loadSite(root).length).toBe(clouds.length)
  })

  test.each([
    ['33 character title', { title: 'x'.repeat(33), sources: [source] }, '33 characters'],
    ['no title', { sources: [source] }, 'title is missing'],
    ['no sources', { title: 'Hi', sources: [] }, '1 to 10 links'],
    ['http link', { title: 'Hi', sources: [{ ...source, url: 'http://example.com' }] }, 'https://'],
    ['script link', { title: 'Hi', sources: [{ ...source, url: 'javascript:alert(1)' }] }, 'https://'],
    ['same link twice', { title: 'Hi', sources: [source, source] }, 'repeats a link'],
    ['handwritten description', { title: 'Hi', description: 'x', sources: [source] }, 'generated after merge'],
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
    const url = new URL(newCloudUrl(title, source, []))
    const data = parse(url.searchParams.get('value')!)
    expect(data).toEqual({ title, sources: [source] })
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

  test('keeps a plain reply and drops anything odd', () => {
    expect(cleanReply('"Claude wrote a compiler in Rust."\n')).toBe('Claude wrote a compiler in Rust.')
    expect(cleanReply('Read more about it at https://example.com now')).toBeNull()
    expect(cleanReply('x'.repeat(281))).toBeNull()
    expect(cleanReply('no')).toBeNull()
  })

  /** Runs the real script against a stand-in for the copilot command. */
  function summarizeWith(copilot: string) {
    const dir = mkdtempSync(join(tmpdir(), 'summarize-'))
    mkdirSync(join(dir, 'clouds'))
    mkdirSync(join(dir, 'summaries'))
    mkdirSync(join(dir, 'bin'))
    cpSync(join(root, 'clouds/c-compiler.yml'), join(dir, 'clouds/c-compiler.yml'))
    cpSync(join(root, 'summaries/c-compiler.json'), join(dir, 'summaries/c-compiler.json'))
    writeFileSync(
      join(dir, 'clouds/fresh.yml'),
      'title: Fresh\nsources:\n  - title: Local\n    url: https://localhost:1/x\n    note: The note text\n',
    )
    writeFileSync(join(dir, 'bin/copilot'), `#!/bin/sh\n${copilot}\n`)
    chmodSync(join(dir, 'bin/copilot'), 0o755)
    const run = spawnSync(process.execPath, [join(root, 'scripts/summarize.ts')], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}`, SEEN: join(dir, 'seen') },
    })
    return { dir, run }
  }

  test('only new clouds go to Copilot, with their sources piped in', () => {
    const { dir, run } = summarizeWith('cat > "$SEEN"; echo "Claude did a fresh new thing."')
    expect(run.status).toBe(0)
    expect(run.stdout).toContain('1 of 2 clouds')
    expect(readFileSync(join(dir, 'seen'), 'utf8')).toContain('NOTE: The note text')
    const fresh = readClouds(dir).clouds.find((c) => c.slug === 'fresh')!
    expect(readSummary(dir, 'fresh')).toEqual({ hash: cloudHash(fresh), description: 'Claude did a fresh new thing.' })
  })

  test('a Copilot failure warns and lets the site deploy', () => {
    const { dir, run } = summarizeWith('echo "no access" >&2; exit 1')
    expect(run.status).toBe(0)
    expect(run.stdout).toContain('::warning::fresh has no new description: no access')
    expect(loadSite(dir).find((c) => c.slug === 'fresh')!.description).toBeNull()
  })
})
