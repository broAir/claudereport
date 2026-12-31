import { host, type Cloud, type Tally } from './cloud.ts'
import { CloudLink } from './CloudLink.tsx'
import { Count } from './Orbit.tsx'

type Props = {
  clouds: Cloud[]
  tallies: Record<string, Tally> | null
  onOpen: (slug: string) => void
}

/** Every cloud as a card, scrolling over the creature between the header and the toolbar. */
export function List({ clouds, tallies, onOpen }: Props) {
  return (
    <div className="cards absolute inset-x-0 top-18 bottom-20 overflow-y-auto overscroll-contain px-4 py-6 md:top-20 md:bottom-22 md:px-6">
      <ul aria-label="Clouds" className="mx-auto grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
        {clouds.map((cloud) => (
          <li key={cloud.slug}>
            <CloudLink slug={cloud.slug} onOpen={onOpen} className="glass card flex h-full flex-col rounded-3xl p-5 hover:border-white/40">
              <h2 className="text-[17px] leading-snug font-semibold text-balance">{cloud.title}</h2>
              {cloud.description && <p className="mt-2 text-[15px] leading-relaxed text-white/75">{cloud.description}</p>}
              <span className="mt-auto flex items-center justify-between gap-3 pt-4 text-[13px] text-white/60">
                <span className="truncate">{[...new Set(cloud.sources.map((source) => host(source.url)))].join(', ')}</span>
                {tallies && <Count tally={tallies[cloud.slug] ?? { up: 0, down: 0 }} />}
              </span>
            </CloudLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
