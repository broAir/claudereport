import { useEffect, useMemo, useRef } from 'react'
import type { Cloud, Tally, Vote } from './cloud.ts'
import { CloudLink } from './CloudLink.tsx'
import { TagButton } from './TagButton.tsx'
import { allTags } from './tags.ts'
import { VoteButton } from './VoteButton.tsx'

const TAGS_SHOWN = 12

type Props = {
  clouds: Cloud[]
  everyCloud: Cloud[]
  tallies: Record<string, Tally> | null
  mine: Record<string, Vote>
  /** The tag being filtered by, if any. */
  tag: string | null
  onTag: (tag: string | null) => void
  onVote: (slug: string, value: 1 | -1) => void
  onOpen: (slug: string) => void
}

/** Every title with its votes, one per row, scrolling over the creature between the header and the toolbar. */
export function List({ clouds, everyCloud, tallies, mine, tag, onTag, onVote, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const tags = useMemo(() => allTags(everyCloud).slice(0, TAGS_SHOWN), [everyCloud])
  // A new search or order starts again from the top.
  useEffect(() => {
    scroller.current!.scrollTop = 0
  }, [clouds])

  return (
    <div ref={scroller} className="fade-ends absolute inset-x-0 top-18 bottom-20 overflow-y-auto overscroll-contain px-4 py-6 md:top-20 md:bottom-22">
      <div className="mx-auto max-w-2xl">
        <ul aria-label="Tags" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          {tags.map((name) => (
            <li key={name} className="shrink-0">
              <TagButton tag={name} active={name === tag} onClick={() => onTag(name === tag ? null : name)} />
            </li>
          ))}
        </ul>
        {clouds.length > 0 && (
          <ul aria-label="Clouds" className="glass rows mt-3 divide-y divide-white/10 overflow-hidden rounded-3xl">
            {clouds.map(({ slug, title }) => {
              const { up, down } = tallies?.[slug] ?? { up: 0, down: 0 }
              return (
                <li key={slug} className="flex items-center gap-2 pr-3 hover:bg-white/5">
                  <CloudLink slug={slug} onOpen={onOpen} className="flex min-h-16 flex-1 items-center py-2 pl-5 text-[17px] leading-snug font-medium text-balance -outline-offset-4!">
                    {title}
                  </CloudLink>
                  {tallies && (
                    <>
                      <VoteButton small value={1} count={up} active={mine[slug] === 1} onVote={(value) => onVote(slug, value)} />
                      <VoteButton small value={-1} count={down} active={mine[slug] === -1} onVote={(value) => onVote(slug, value)} />
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
