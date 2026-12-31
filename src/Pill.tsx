import type { Badge } from './find.ts'

const LOOK: Record<Badge, string> = { new: 'bg-white text-black', hot: 'bg-claude text-black' }

export const Pill = ({ badge, className = '' }: { badge: Badge; className?: string }) => (
  <span className={`rounded-full px-1.5 py-px text-[11px] leading-4 font-semibold ${LOOK[badge]} ${className}`}>{badge}</span>
)
