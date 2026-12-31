import { useEffect, useMemo, useRef } from 'react'
import { host, type Cloud, type Tally } from './cloud.ts'
import { CloudLink } from './CloudLink.tsx'
import { Count } from './Orbit.tsx'
import { TagButton } from './TagButton.tsx'
import { allTags } from './tags.ts'

const TAGS_SHOWN = 12

type Props = {
  clouds: Cloud[]
  everyCloud: Cloud[]
  tallies: Record<string, Tally> | null
  /** The tag being filtered by, if any. */
  tag: string | null
  onTag: (tag: string | null) => void
  onOpen: (slug: string) => void
}

/** Every cloud as a card, scrolling over the creature between the header and the toolbar. */
export function List({ clouds, everyCloud, tallies, tag, onTag, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const tags = useMemo(() => allTags(everyCloud).slice(0, TAGS_SHOWN), [everyCloud])
  // A new search or order starts again from the top.
  useEffect(() => {
    scroller.current!.scrollTop = 0
  }, [clouds])

  return (
    <div ref={scroller} className="cards absolute inset-x-0 top-18 bottom-20 overflow-y-auto overscroll-contain px-4 py-6 md:top-20 md:bottom-22 md:px-6">
      <div className="mx-auto max-w-5xl">
        <ul aria-label="Tags" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          {tags.map((name) => (
            <li key={name} className="shrink-0">
              <TagButton tag={name} active={name === tag} onClick={() => onTag(name === tag ? null : name)} />
            </li>
          ))}
        </ul>
        <ul aria-label="Clouds" className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
          {clouds.map((cloud) => (
            <li key={cloud.slug} className="glass card relative flex flex-col rounded-3xl p-5 hover:border-white/40">
              {/* The link covers the whole card; the tags sit above it. */}
              <h2 className="text-[17px] leading-snug font-semibold text-balance">
                <CloudLink slug={cloud.slug} onOpen={onOpen} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-white">
                  {cloud.title}
                </CloudLink>
              </h2>
              {cloud.description && <p className="mt-2 text-[15px] leading-relaxed text-white/75">{cloud.description}</p>}
              <div className="mt-auto pt-4">
                {cloud.tags && (
                  <ul aria-label="Tags" className="mb-3 flex flex-wrap gap-1.5">
                    {cloud.tags.map((name) => (
                      <li key={name} className="relative z-1">
                        <TagButton small tag={name} active={name === tag} onClick={() => onTag(name === tag ? null : name)} />
                      </li>
                    ))}
                  </ul>
                )}
                <p className="flex items-center justify-between gap-3 text-[13px] text-white/60">
                  <span className="truncate">{[...new Set(cloud.sources.map((source) => host(source.url)))].join(', ')}</span>
                  {tallies && <Count tally={tallies[cloud.slug] ?? { up: 0, down: 0 }} />}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
