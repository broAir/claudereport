import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react'
import type { Cloud, Tally } from './cloud.ts'
import { CloudLink } from './CloudLink.tsx'
import type { Badge } from './find.ts'
import { lap, layoutFor, nextHidden, place, slotsFor } from './orbit.ts'
import { Pill } from './Pill.tsx'

const SPEED = 0.07 // radians a second
const DRAG_START = 6 // pixels

const angleFromFront = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function useViewport() {
  const [size, setSize] = useState({ width: innerWidth, height: innerHeight })
  useEffect(() => {
    const update = () => setSize({ width: innerWidth, height: innerHeight })
    addEventListener('resize', update)
    return () => removeEventListener('resize', update)
  }, [])
  return size
}

export function Count({ tally }: { tally: Tally }) {
  return (
    <span className="flex gap-1.5 text-[13px] font-semibold tabular-nums">
      <span className="text-up">+{tally.up}</span>
      <span className="text-down">−{tally.down}</span>
    </span>
  )
}

type Props = {
  clouds: Cloud[]
  marked: Record<string, Badge>
  tallies: Record<string, Tally> | null
  paused: boolean
  onOpen: (slug: string) => void
  canvas: RefObject<HTMLCanvasElement | null>
}

export function Orbit({ clouds, marked, tallies, paused, onOpen, canvas }: Props) {
  const { width, height } = useViewport()
  const layout = useMemo(() => layoutFor(width, height), [width, height])
  const slots = useMemo(() => slotsFor(layout, clouds.length), [layout, clouds.length])
  const [shown, setShown] = useState<number[]>([])

  const bubbles = useRef<(HTMLAnchorElement | null)[]>([])
  const motion = useRef({ turn: 0, speed: 0, push: 0, goal: null as number | null, hover: false })
  const deck = useRef({ shown: [] as number[], newest: 0, laps: [] as number[] })
  const isPaused = useRef(paused)
  isPaused.current = paused
  const drag = useRef<{ x: number; last: number; moved: boolean } | null>(null)

  // Deal a new list out nearest first, so the best match or top cloud is in front.
  useLayoutEffect(() => {
    const m = motion.current
    const nearest = slots.map((_, i) => i).sort((a, b) => place(layout, slots[b], m.turn).depth - place(layout, slots[a], m.turn).depth)
    const dealt = slots.map((_, i) => nearest.indexOf(i))
    if (deck.current.shown.length && nearest.length) m.goal = m.turn - angleFromFront(slots[nearest[0]].phase + m.turn)
    deck.current = { shown: dealt, newest: slots.length - 1, laps: slots.map((slot) => lap(slot, m.turn)) }
    setShown(dealt)
  }, [slots, layout, clouds])

  useEffect(() => {
    const calm = reducedMotion()
    let last = performance.now()
    let frame = 0

    const tick = (now: number) => {
      const m = motion.current
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      if (m.goal !== null) {
        m.turn += (m.goal - m.turn) * (calm ? 1 : 1 - Math.exp(-7 * dt))
        if (Math.abs(m.goal - m.turn) < 0.001) m.goal = null
      } else if (!drag.current?.moved) {
        const cruise = calm || isPaused.current || m.hover ? 0 : SPEED
        m.speed += (cruise - m.speed) * (1 - Math.exp(-5 * dt))
        m.push *= Math.exp(-3 * dt)
        m.turn += (m.speed + m.push) * dt
      }

      const d = deck.current
      let swapped = false
      slots.forEach((slot, i) => {
        const passed = lap(slot, m.turn)
        if (passed !== d.laps[i] && clouds.length > slots.length) {
          if (!swapped) d.shown = [...d.shown]
          d.newest = nextHidden(d.shown, d.newest, clouds.length, Math.sign(passed - d.laps[i]))
          d.shown[i] = d.newest
          swapped = true
        }
        d.laps[i] = passed

        const el = bubbles.current[i]
        if (!el) return
        const { x, y, depth, scale } = place(layout, slot, m.turn)
        const nearness = (depth + 1) / 2
        el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`
        el.style.opacity = (0.38 + 0.62 * Math.min(nearness * 1.5, 1)).toFixed(3)
        // The creature sits at 50: the far half of each ring passes behind it.
        el.style.zIndex = String(Math.round(nearness * 100))
        el.classList.toggle('frost', depth > 0)
      })
      if (swapped) setShown(d.shown)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [slots, layout, clouds.length])

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 0) drag.current = { x: e.clientX, last: e.clientX, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.abs(e.clientX - d.x) > DRAG_START) {
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (d.moved) {
      const by = (e.clientX - d.last) / layout.radius
      motion.current.goal = null
      motion.current.turn += by
      motion.current.push = Math.max(-2.5, Math.min(2.5, by * 30))
    }
    d.last = e.clientX
  }
  const endDrag = () => (drag.current = null)

  const bringToFront = (i: number) => {
    const m = motion.current
    m.goal = m.turn - angleFromFront(slots[i].phase + m.turn)
  }

  return (
    <main
      className="absolute inset-0 isolate cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onWheel={(e) => (motion.current.push = Math.max(-2.5, Math.min(2.5, motion.current.push + (e.deltaX + e.deltaY) * 0.004)))}
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 z-50 size-[min(96vw,74vh)] -translate-1/2 [image-rendering:pixelated]"
      />
      {slots.map((_, i) => {
        const cloud = clouds[shown[i]]
        return cloud && (
          <CloudLink
            key={i}
            slug={cloud.slug}
            onOpen={onOpen}
            draggable={false}
            ref={(el) => void (bubbles.current[i] = el)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && (motion.current.hover = true)}
            onPointerLeave={() => (motion.current.hover = false)}
            onFocus={(e) => {
              if (!e.currentTarget.matches(':focus-visible')) return
              motion.current.hover = true
              bringToFront(i)
            }}
            onBlur={() => (motion.current.hover = false)}
            className="glass absolute top-1/2 left-1/2 flex h-11 items-center gap-3 rounded-full px-4.5 text-[15px] font-medium whitespace-nowrap opacity-0 will-change-transform hover:border-white/40"
          >
            {cloud.title}
            {/* On the edge, so it doesn't make the bubble any wider. */}
            {marked[cloud.slug] && <Pill badge={marked[cloud.slug]} className="absolute -top-2 left-4" />}
            {tallies && <Count tally={tallies[cloud.slug] ?? { up: 0, down: 0 }} />}
          </CloudLink>
        )
      })}
    </main>
  )
}
