type Props = { tag: string; active?: boolean; small?: boolean; onClick: () => void }

export function TagButton({ tag, active = false, small, onClick }: Props) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full text-[13px] font-medium whitespace-nowrap ${small ? 'h-7 px-2.5' : 'h-9 px-3.5'} ${active ? 'bg-white text-black' : 'bg-[#2c2c32] text-white/75 hover:bg-[#3a3a42] hover:text-white'}`}
    >
      {tag}
    </button>
  )
}
