import type { ComponentProps } from 'react'
import { cloudPath } from './cloud.ts'

/** A real link to the cloud's page that opens its sheet instead when simply clicked. */
export function CloudLink({ slug, onOpen, ...props }: { slug: string; onOpen: (slug: string) => void } & ComponentProps<'a'>) {
  return (
    <a
      href={cloudPath(slug)}
      onClick={(e) => {
        // Leave "open in new tab" and friends to the browser.
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        onOpen(slug)
      }}
      {...props}
    />
  )
}
