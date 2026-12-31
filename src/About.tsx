import { useEffect, useRef } from 'react'
import { ABOUT } from './about.ts'
import { CloudLink } from './CloudLink.tsx'
import { Close } from './icons.tsx'

/** One window in the list's place, floating over the creature. */
export function About({ onOpen, onClose }: { onOpen: (slug: string) => void; onClose: () => void }) {
  const card = useRef<HTMLElement>(null)
  useEffect(() => card.current!.focus({ preventScroll: true }), [])

  return (
    <div className="fade-ends absolute inset-x-0 top-18 bottom-26 overflow-y-auto overscroll-contain px-3 py-6 md:top-20 lg:bottom-22">
      <article
        ref={card}
        tabIndex={-1}
        aria-label="About claudereport"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="glass card relative mx-auto max-w-[45rem] rounded-3xl p-6 outline-none md:p-8"
      >
        <button type="button" aria-label="Close" onClick={onClose} className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/20">
          <Close />
        </button>
        {ABOUT.map(({ heading, text, link }, i) => {
          const look = 'mt-2 inline-block text-[15px] text-claude hover:underline'
          return (
            <section key={heading} className="not-first-of-type:mt-7">
              {i === 0 ? (
                <h2 className="pr-10 text-[22px] leading-tight font-semibold">{heading}</h2>
              ) : (
                <h3 className="text-[17px] leading-snug font-semibold">{heading}</h3>
              )}
              <p className="mt-2 text-[15px] leading-relaxed text-white/75">{text}</p>
              {link &&
                ('cloud' in link ? (
                  <CloudLink slug={link.cloud} onOpen={onOpen} className={look}>{link.label}</CloudLink>
                ) : (
                  <a href={link.url} target="_blank" rel="noreferrer" className={look}>{link.label}</a>
                ))}
            </section>
          )
        })}
      </article>
    </div>
  )
}
