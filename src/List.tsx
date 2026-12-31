import { useEffect, useRef } from 'react'
import { host, type Cloud, type Tally, type Vote } from './cloud.ts'
import { CloudLink } from './CloudLink.tsx'
import type { Badge } from './find.ts'
import { Pill } from './Pill.tsx'
import { CardVote } from './VoteButton.tsx'

type Props = {
  clouds: Cloud[]
  marked: Record<string, Badge>
  tallies: Record<string, Tally> | null
  mine: Record<string, Vote>
  onVote: (slug: string, value: 1 | -1) => void
  onOpen: (slug: string) => void
}

/** Every cloud as a card, one below the other, scrolling over the creature between the header and the toolbar. */
export function List({ clouds, marked, tallies, mine, onVote, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  // A new search or order starts again from the top.
  useEffect(() => {
    scroller.current!.scrollTop = 0
  }, [clouds])

  return (
    <div ref={scroller} className="fade-ends absolute inset-x-0 top-18 bottom-26 overflow-y-auto overscroll-contain px-3 py-6 md:top-20 lg:bottom-22">
      <ul aria-label="Clouds" className="mx-auto grid max-w-[45rem] grid-cols-1 gap-3">
        {clouds.map(({ slug, title, description, sources }) => {
          const { up, down } = tallies?.[slug] ?? { up: 0, down: 0 }
          return (
            <li key={slug} className="glass card relative rounded-3xl p-5 hover:border-white/40">
              {/* The link covers the whole card; the votes sit above it. */}
              <h2 className="text-[17px] leading-snug font-semibold text-balance">
                <CloudLink slug={slug} onOpen={onOpen} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-white">
                  {title}
                </CloudLink>
                {marked[slug] && <Pill badge={marked[slug]} className="ml-2 inline-block align-[2px]" />}
              </h2>
              {description && <p className="mt-2 text-[15px] leading-relaxed text-white/75">{description}</p>}
              <div className="mt-4 flex items-center justify-between gap-3 text-[13px] text-white/60">
                <span className="truncate">{[...new Set(sources.map((source) => host(source.url)))].join(', ')}</span>
                {tallies && (
                  <span className="relative z-1 -my-3 -mr-2 flex">
                    <CardVote value={1} count={up} active={mine[slug] === 1} onVote={(value) => onVote(slug, value)} />
                    <CardVote value={-1} count={down} active={mine[slug] === -1} onVote={(value) => onVote(slug, value)} />
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
