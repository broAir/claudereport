import { Thumb } from './icons.tsx'

type Props = { value: 1 | -1; count: number; active: boolean; onVote: (value: 1 | -1) => void }

const label = ({ value, count }: Props) => `${value === 1 ? 'Thumbs up' : 'Thumbs down'}, ${count}`

/** The big pair in an open report. */
export function VoteButton(props: Props) {
  const { value, count, active, onVote } = props
  const up = value === 1
  const tone = up ? 'text-up' : 'text-down'
  const fill = up ? 'bg-up/20 ring-up/60' : 'bg-down/20 ring-down/60'
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label(props)}
      onClick={() => onVote(value)}
      className={`flex h-13 flex-1 items-center justify-center gap-2.5 rounded-2xl text-lg font-semibold tabular-nums transition-transform active:scale-95 ${tone} ${active ? `${fill} ring-1` : 'bg-white/8 hover:bg-white/14'}`}
    >
      <Thumb down={!up} filled={active} />
      {up ? '+' : '−'}
      {count}
    </button>
  )
}

/** The small pair on a card: just the numbers, in a pill once it's your vote. */
export function CardVote(props: Props) {
  const { value, count, active, onVote } = props
  const up = value === 1
  const pill = active ? (up ? 'bg-up/20 ring-1 ring-up/60' : 'bg-down/20 ring-1 ring-down/60') : 'group-hover:bg-white/14'
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label(props)}
      onClick={() => onVote(value)}
      className={`group flex h-11 items-center text-[13px] font-semibold tabular-nums active:scale-95 ${up ? 'text-up' : 'text-down'}`}
    >
      <span className={`rounded-full px-2 py-1 ${pill}`}>
        {up ? '+' : '−'}
        {count}
      </span>
    </button>
  )
}
