type Props = { tag: string; active?: boolean; onClick: () => void }

export function TagButton({ tag, active = false, onClick }: Props) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-9 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap ${active ? 'bg-white text-black' : 'bg-[#2c2c32] text-white/75 hover:bg-[#3a3a42] hover:text-white'}`}
    >
      {tag}
    </button>
  )
}
