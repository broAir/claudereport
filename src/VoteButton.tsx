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

/** The quiet pair in a list row: grey until someone has voted that way. */
export function RowVote(props: Props) {
  const { value, count, active, onVote } = props
  const up = value === 1
  const tone = count || active ? (up ? 'text-up' : 'text-down') : `text-white/45 ${up ? 'hover:text-up' : 'hover:text-down'}`
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label(props)}
      onClick={() => onVote(value)}
      className={`flex h-11 min-w-11 items-center gap-1 pr-1 md:min-w-14 md:gap-1.5 text-[13px] font-medium tabular-nums -outline-offset-4! active:scale-95 ${tone}`}
    >
      <Thumb small down={!up} filled={active} />
      {count}
    </button>
  )
}
