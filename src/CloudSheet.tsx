import { editCloudUrl, host, type Cloud, type Tally, type Vote } from './cloud.ts'
import { Out, Plus, Thumb } from './icons.tsx'
import { Sheet } from './Sheet.tsx'
import { TagButton } from './TagButton.tsx'

type Props = {
  cloud: Cloud
  tally: Tally | null
  mine: Vote
  onVote: (value: 1 | -1) => void
  onTag: (tag: string) => void
  onClose: () => void
}

function VoteButton({ value, count, active, onVote }: { value: 1 | -1; count: number; active: boolean; onVote: Props['onVote'] }) {
  const up = value === 1
  const tone = up ? 'text-up' : 'text-down'
  const fill = up ? 'bg-up/20 ring-up/60' : 'bg-down/20 ring-down/60'
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${up ? 'Thumbs up' : 'Thumbs down'}, ${count}`}
      onClick={() => onVote(value)}
      className={`flex h-13 flex-1 items-center justify-center gap-2.5 rounded-2xl text-lg font-semibold tabular-nums transition-transform active:scale-95 ${tone} ${active ? `${fill} ring-1` : 'bg-white/8 hover:bg-white/14'}`}
    >
      <Thumb down={!up} filled={active} />
      {up ? '+' : '−'}
      {count}
    </button>
  )
}

export function CloudSheet({ cloud, tally, mine, onVote, onTag, onClose }: Props) {
  return (
    <Sheet label={cloud.title} onClose={onClose}>
      <h2 className="pr-10 text-[22px] leading-tight font-semibold text-balance">{cloud.title}</h2>
      {cloud.description && <p className="mt-3 text-[15px] leading-relaxed text-white/75">{cloud.description}</p>}
      <ul aria-label="Tags" className="mt-4 flex flex-wrap gap-2">
        {cloud.tags?.map((tag) => (
          <li key={tag}>
            <TagButton tag={tag} onClick={() => onTag(tag)} />
          </li>
        ))}
        <li>
          <a
            href={editCloudUrl(cloud.slug)}
            target="_blank"
            rel="noreferrer"
            aria-label="Add tag"
            title="Add tag"
            className="grid size-9 place-items-center rounded-full bg-white/8 text-claude hover:bg-white/14"
          >
            <Plus />
          </a>
        </li>
      </ul>
      {tally && (
        <div className="mt-5 flex gap-2.5">
          <VoteButton value={1} count={tally.up} active={mine === 1} onVote={onVote} />
          <VoteButton value={-1} count={tally.down} active={mine === -1} onVote={onVote} />
        </div>
      )}
      <ul className="mt-5 divide-y divide-white/10 overflow-hidden rounded-2xl bg-white/8">
        {cloud.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer nofollow ugc" className="flex items-center gap-3 px-4 py-3 hover:bg-white/8">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug">{source.title}</span>
                <span className="mt-0.5 block truncate text-[13px] text-white/55">{host(source.url)}</span>
              </span>
              <Out />
            </a>
          </li>
        ))}
        <li>
          <a href={editCloudUrl(cloud.slug)} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-2.5 px-4 text-[15px] text-claude hover:bg-white/8">
            <Plus /> Add source
          </a>
        </li>
      </ul>
      {cloud.reporter && (
        <a href={`https://github.com/${cloud.reporter}`} target="_blank" rel="noreferrer nofollow" className="mt-4 flex w-fit items-center gap-2 px-1 text-[13px] text-white/55 hover:text-white">
          <img src={`https://github.com/${cloud.reporter}.png?size=48`} alt="" className="size-5 rounded-full bg-white/10" />
          {cloud.reporter}
        </a>
      )}
    </Sheet>
  )
}
