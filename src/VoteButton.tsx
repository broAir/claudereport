import { Thumb } from './icons.tsx'

type Props = { value: 1 | -1; count: number; active: boolean; small?: boolean; onVote: (value: 1 | -1) => void }

export function VoteButton({ value, count, active, small, onVote }: Props) {
  const up = value === 1
  const tone = up ? 'text-up' : 'text-down'
  const fill = up ? 'bg-up/20 ring-up/60' : 'bg-down/20 ring-down/60'
  const size = small ? 'h-11 min-w-16 gap-1.5 rounded-xl px-2 text-[15px]' : 'h-13 flex-1 gap-2.5 rounded-2xl text-lg'
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${up ? 'Thumbs up' : 'Thumbs down'}, ${count}`}
      onClick={() => onVote(value)}
      className={`flex items-center justify-center font-semibold tabular-nums transition-transform active:scale-95 ${size} ${tone} ${active ? `${fill} ring-1` : 'bg-white/8 hover:bg-white/14'}`}
    >
      <Thumb down={!up} filled={active} />
      {up ? '+' : '−'}
      {count}
    </button>
  )
}
