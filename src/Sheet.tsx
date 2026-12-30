import { useEffect, useRef, type ReactNode } from 'react'
import { Close } from './icons.tsx'

/** Bottom sheet on phones, floating card on the right on wider screens. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // Forms start in their first field; other sheets focus the sheet, not its close button.
    ;(dialog.querySelector('input') ?? dialog).focus()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      tabIndex={-1}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current!.close()}
      className="sheet glass outline-none frost fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] text-white md:inset-y-0 md:right-[5vw] md:left-auto md:my-auto md:h-fit md:w-[380px] md:rounded-[28px]"
    >
      <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          aria-label="Close"
          onClick={() => ref.current!.close()}
          className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/20"
        >
          <Close />
        </button>
        {children}
      </div>
    </dialog>
  )
}
