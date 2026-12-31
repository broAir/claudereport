import { aboutPath } from './cloud.ts'

const LINKS = [
  { label: 'X', url: 'https://x.com/0x_adb' },
  { label: 'GitHub', url: 'https://github.com/broAir' },
]

/** Under the toolbar on narrow screens, in the corner on wide ones. */
export function Footer({ onAbout }: { onAbout: () => void }) {
  const look = 'px-2 py-1.5 hover:text-white'
  return (
    <footer className="absolute inset-x-0 bottom-[max(0.5rem,env(safe-area-inset-bottom))] mx-auto flex w-fit gap-1 text-[13px] text-white/55 lg:right-4 lg:bottom-6.5 lg:left-auto">
      <a
        href={aboutPath}
        className={look}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          onAbout()
        }}
      >
        About
      </a>
      {LINKS.map(({ label, url }) => (
        <a key={label} href={url} target="_blank" rel="me noreferrer" className={look}>{label}</a>
      ))}
    </footer>
  )
}
