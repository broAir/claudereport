import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import clouds from 'virtual:clouds'
import * as api from './api.ts'
import type { Tally, Vote } from './cloud.ts'
import { CloudSheet } from './CloudSheet.tsx'
import type { Creature } from './creature.ts'
import { search, sortClouds, type Sort } from './find.ts'
import { GitHub } from './icons.tsx'
import { NewCloudSheet } from './NewCloudSheet.tsx'
import { Orbit, reducedMotion } from './Orbit.tsx'
import { Stars } from './Stars.tsx'
import { pill, Toolbar } from './Toolbar.tsx'

const NONE: Tally = { up: 0, down: 0 }

/** The tally after one person's vote moves from `before` to `after`. */
const shift = (tally: Tally, before: Vote, after: Vote): Tally => ({
  up: tally.up + Number(after === 1) - Number(before === 1),
  down: tally.down + Number(after === -1) - Number(before === -1),
})

const cloudInAddress = () => clouds.find((cloud) => cloud.slug === location.hash.slice(1)) ?? null

export function App({ pending }: { pending: api.PendingVote | null }) {
  const [session, setSession] = useState(api.signedIn)
  const [tallies, setTallies] = useState<Record<string, Tally> | null>(null)
  const [mine, setMine] = useState<Record<string, Vote>>({})
  const [open, setOpen] = useState(cloudInAddress)
  const [adding, setAdding] = useState(false)
  const [sort, setSort] = useState<Sort>('new')
  const [ordered, setOrdered] = useState(() => sortClouds(clouds, 'new', {}))
  const [query, setQuery] = useState('')
  const found = useMemo(() => search(ordered, query), [ordered, query])
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const creature = useRef<Creature | null>(null)
  const saving = useRef(false)

  const sheetOpen = open !== null || adding

  const show = useCallback((slug: string | null) => {
    history.replaceState(null, '', slug ? `#${slug}` : location.pathname + location.search)
    setOpen(cloudInAddress())
  }, [])

  const save = useCallback(async (who: api.Session, slug: string, value: Vote, undo?: () => void) => {
    if (saving.current) return
    saving.current = true
    try {
      const tally = await api.putVote(who, slug, value)
      setTallies((all) => ({ ...all, [slug]: tally }))
      setMine((all) => ({ ...all, [slug]: value }))
      setError('')
      if (value) creature.current?.react(value)
    } catch (e) {
      undo?.()
      if (e instanceof api.SignedOut) {
        api.signOut()
        setSession(null)
        setError('Sign in again to vote')
      } else {
        setError('Vote not saved, try again')
      }
    } finally {
      saving.current = false
    }
  }, [])

  // Ordered once per choice, so clouds don't jump around while people vote.
  const chooseSort = (next: Sort) => {
    setSort(next)
    setOrdered(sortClouds(clouds, next, tallies ?? {}))
  }

  const vote = (slug: string, pressed: 1 | -1) => {
    if (!session) return api.signIn({ slug, value: pressed })
    if (saving.current || !tallies) return
    const before = mine[slug] ?? 0
    const after = before === pressed ? 0 : pressed
    // Show it at once; the saved numbers replace this when they arrive.
    const previous = tallies[slug] ?? NONE
    setTallies((all) => ({ ...all, [slug]: shift(previous, before, after) }))
    setMine((all) => ({ ...all, [slug]: after }))
    save(session, slug, after, () => {
      setTallies((all) => ({ ...all, [slug]: previous }))
      setMine((all) => ({ ...all, [slug]: before }))
    })
  }

  useEffect(() => {
    if (!api.votingOn) return
    // A vote cast while these load is newer, so it wins.
    api.getTallies().then((loaded) => setTallies((all) => ({ ...loaded, ...all })), () => setError('Votes did not load, refresh to retry'))
  }, [])

  useEffect(() => {
    if (!session) return setMine({})
    api.getMine(session).then((loaded) => setMine((all) => ({ ...loaded, ...all })), (e) => {
      if (!(e instanceof api.SignedOut)) return
      api.signOut()
      setSession(null)
    })
  }, [session])

  useEffect(() => {
    const onHash = () => setOpen(cloudInAddress())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    let gone = false
    import('./creature.ts')
      .then(({ Creature }) => {
        if (!gone) creature.current = new Creature(canvas.current!, reducedMotion())
      })
      .catch((e) => console.error('No 3D here:', e))
    return () => {
      gone = true
      creature.current?.dispose()
      creature.current = null
    }
  }, [])

  // Finish the vote that sent someone off to sign in.
  useEffect(() => {
    const who = api.signedIn()
    if (!pending || !who) return
    show(pending.slug)
    save(who, pending.slug, pending.value)
  }, [pending, save, show])

  useEffect(() => {
    const look = (x: number, y: number) => {
      if (creature.current) creature.current.look = { x, y }
    }
    // An open card gets its attention; otherwise it follows the pointer.
    if (sheetOpen) return look(...((innerWidth < 768 ? [0, 0.9] : [0.9, 0]) as [number, number]))
    const follow = (e: PointerEvent) => look((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
    look(0, 0)
    addEventListener('pointermove', follow)
    return () => removeEventListener('pointermove', follow)
  }, [sheetOpen])

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(''), 5000)
    return () => clearTimeout(timer)
  }, [error])

  return (
    <>
      <Stars />
      <Orbit clouds={found} tallies={tallies} paused={sheetOpen || query !== ''} onOpen={show} canvas={canvas} />

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 md:p-6 [&>button]:pointer-events-auto">
        <h1 className="text-lg font-semibold tracking-tight">claudereport</h1>
        {api.votingOn &&
          (session ? (
            <button type="button" className={`${pill} pl-1.5!`} aria-label={`Sign out ${session.login}`} title="Sign out" onClick={() => (api.signOut(), setSession(null))}>
              <img src={`https://avatars.githubusercontent.com/u/${session.id}?s=64`} alt="" className="size-8 rounded-full bg-white/10" />
              {session.login}
            </button>
          ) : (
            <button type="button" className={pill} onClick={() => api.signIn()}>
              <GitHub /> Sign in
            </button>
          ))}
      </header>

      <Toolbar
        query={query}
        onQuery={setQuery}
        nothingFound={found.length === 0}
        sort={sort}
        canRank={tallies !== null}
        onSort={chooseSort}
        onNew={() => setAdding(true)}
      />

      {open && (
        <CloudSheet
          key={open.slug}
          cloud={open}
          tally={tallies && (tallies[open.slug] ?? NONE)}
          mine={mine[open.slug] ?? 0}
          onVote={(value) => vote(open.slug, value)}
          onClose={() => show(null)}
        />
      )}
      {adding && (
        <NewCloudSheet
          clouds={clouds}
          startWith={found.length ? '' : query.trim()}
          onOpen={(slug) => {
            setAdding(false)
            show(slug)
          }}
          onClose={() => setAdding(false)}
        />
      )}

      {error && (
        <p role="alert" popover="manual" ref={(el) => el?.showPopover()} className="glass frost fixed inset-x-0 top-20 bottom-auto mx-auto w-fit rounded-full px-5 py-3 text-[15px] text-white">
          {error}
        </p>
      )}
    </>
  )
}
