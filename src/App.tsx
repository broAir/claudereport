import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import clouds from 'virtual:clouds'
import { About } from './About.tsx'
import { ABOUT_TITLE } from './about.ts'
import * as api from './api.ts'
import { aboutPath, cloudPath, HOME_TITLE, pageTitle, tagPath, type Cloud, type Tally, type Vote } from './cloud.ts'
import { CloudSheet } from './CloudSheet.tsx'
import type { Creature } from './creature.ts'
import { badges, search, sortClouds, type Sort } from './find.ts'
import { Footer } from './Footer.tsx'
import { GitHub } from './icons.tsx'
import { List } from './List.tsx'
import { NewCloudSheet } from './NewCloudSheet.tsx'
import { Orbit, reducedMotion } from './Orbit.tsx'
import { Stars } from './Stars.tsx'
import { allTags, tagTitle, tidyTag } from './tags.ts'
import { pill, Toolbar, type View } from './Toolbar.tsx'

const NONE: Tally = { up: 0, down: 0 }
const NO_CLOUDS: Cloud[] = []
const VIEW = 'claudereport-view'
const TAGS = allTags(clouds)

/** The tally after one person's vote moves from `before` to `after`. */
const shift = (tally: Tally, before: Vote, after: Vote): Tally => ({
  up: tally.up + Number(after === 1) - Number(before === 1),
  down: tally.down + Number(after === -1) - Number(before === -1),
})

const cloudInAddress = () => clouds.find((cloud) => location.pathname.startsWith(cloudPath(cloud.slug))) ?? null
const tagInAddress = () => TAGS.find((tag) => location.pathname.startsWith(tagPath(tag)))
const tagQuery = (tag?: string | null) => (tag ? `#${tag}` : '')

export function App({ pending }: { pending: api.PendingVote | null }) {
  const [session, setSession] = useState(api.signedIn)
  const [tallies, setTallies] = useState<Record<string, Tally> | null>(null)
  const [mine, setMine] = useState<Record<string, Vote>>({})
  const [open, setOpen] = useState(cloudInAddress)
  const [adding, setAdding] = useState(false)
  const [about, setAbout] = useState(() => location.pathname.startsWith(aboutPath))
  const [sort, setSort] = useState<Sort>('new')
  const [ordered, setOrdered] = useState(() => sortClouds(clouds, 'new', {}))
  const [query, setQuery] = useState(() => tagQuery(tagInAddress()))
  const found = useMemo(() => search(ordered, query), [ordered, query])
  const marked = useMemo(() => badges(clouds, tallies ?? {}), [tallies])
  // Remembered, so signing in or coming back keeps it. A tag's page is always a list.
  const [view, setView] = useState<View>(() => (tagInAddress() || localStorage.getItem(VIEW) === 'list' ? 'list' : 'orbit'))
  // A tag is searched for as #tag, so the search box shows it and clears it.
  const tag = query.startsWith('#') ? tidyTag(query) : null
  const chooseTag = (next: string | null) => setQuery(tagQuery(next))
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const creature = useRef<Creature | null>(null)
  const saving = useRef(false)

  const sheetOpen = open !== null || adding

  const show = useCallback((slug: string | null) => {
    setOpen(clouds.find((cloud) => cloud.slug === slug) ?? null)
  }, [])

  // The address and title follow what's on screen, so either can be shared.
  useEffect(() => {
    const [path, title] = open
      ? [cloudPath(open.slug), pageTitle(open)]
      : about
        ? [aboutPath, ABOUT_TITLE]
        : tag && TAGS.includes(tag)
          ? [tagPath(tag), tagTitle(tag)]
          : [import.meta.env.BASE_URL, HOME_TITLE]
    if (location.pathname !== path) history.replaceState(null, '', path)
    document.title = title
  }, [open, about, tag])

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
    setAbout(false)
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
      <Orbit clouds={about || view === 'list' ? NO_CLOUDS : found} marked={marked} tallies={tallies} paused={sheetOpen || query !== ''} onOpen={show} canvas={canvas} />
      {about && <About onOpen={show} onClose={() => setAbout(false)} />}
      {view === 'list' && !about && <List clouds={found} marked={marked} tallies={tallies} mine={mine} onVote={vote} onOpen={show} />}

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
        view={view}
        onView={(next) => {
          setAbout(false)
          localStorage.setItem(VIEW, next)
          setView(next)
        }}
        query={query}
        onQuery={(next) => {
          setAbout(false)
          setQuery(next)
        }}
        nothingFound={found.length === 0 && !about}
        sort={sort}
        canRank={tallies !== null}
        onSort={chooseSort}
        onNew={() => setAdding(true)}
      />
      <Footer onAbout={() => setAbout(true)} />

      {open && (
        <CloudSheet
          key={open.slug}
          cloud={open}
          tally={tallies && (tallies[open.slug] ?? NONE)}
          mine={mine[open.slug] ?? 0}
          onVote={(value) => vote(open.slug, value)}
          onTag={(next) => {
            show(null)
            setAbout(false)
            chooseTag(next)
          }}
          onClose={() => show(null)}
        />
      )}
      {adding && (
        <NewCloudSheet
          clouds={clouds}
          reporter={session?.login}
          startWith={found.length || tag !== null ? '' : query.trim()}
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
