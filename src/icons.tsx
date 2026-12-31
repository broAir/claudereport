import type { SVGProps } from 'react'

const Icon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5 shrink-0" {...props} />
)

export const Thumb = ({ down, filled, small }: { down?: boolean; filled?: boolean; small?: boolean }) => (
  <Icon className={`${small ? 'size-4' : 'size-6'} shrink-0 ${down ? 'rotate-180' : ''}`} fill={filled ? 'currentColor' : 'none'}>
    <path d="M7.5 10.5 11 3.6c1.5 0 2.6 1.2 2.6 2.7v3h4.6c1.4 0 2.4 1.2 2.2 2.6l-1.1 6.4a2.2 2.2 0 0 1-2.2 1.9H7.5z" />
    <path d="M7.5 10.5H4.6c-.6 0-1 .4-1 1v7.7c0 .6.4 1 1 1h2.9" />
  </Icon>
)
export const Plus = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>
export const Search = () => <Icon><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></Icon>
export const SortIcon = () => <Icon><path d="M7 5v14m0 0-3-3m3 3 3-3M17 19V5m0 0-3 3m3-3 3 3" /></Icon>
export const Rows = () => <Icon><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></Icon>
export const Bubbles = () => <Icon><rect x="8" y="3.5" width="9" height="4.5" rx="2.25" /><rect x="2.5" y="10" width="10" height="4.5" rx="2.25" /><rect x="11.5" y="16.5" width="10" height="4.5" rx="2.25" /></Icon>
export const Close = () => <Icon strokeWidth="2.2" className="size-4"><path d="m6 6 12 12M18 6 6 18" /></Icon>
export const Out = () => <Icon className="size-4 shrink-0 text-white/45"><path d="M8 16 16.5 7.5M9 7h8v8" /></Icon>
export const GitHub = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-5 shrink-0">
    <path d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27s-1.36.09-2 .27c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
  </svg>
)
