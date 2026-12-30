export type Slot = { ring: number; phase: number }
type Ring = { y: number; tilt: number; phase: number }
export type Layout = { rings: Ring[]; perRing: number; radius: number; height: number; shrink: number }

/** Rings are stacked so their front bubbles never share a row; tilt lifts the far side. */
export function layoutFor(width: number, height: number): Layout {
  if (width < 760) {
    return {
      rings: [
        { y: -0.31, tilt: 0.025, phase: 0 },
        { y: -0.205, tilt: 0.025, phase: 1.7 },
        { y: 0.2, tilt: 0.025, phase: 0.8 },
        { y: 0.305, tilt: 0.025, phase: 2.5 },
      ],
      perRing: 2,
      radius: width * 0.42, // wide enough that a ring's two bubbles pass without touching
      height,
      shrink: 0.86,
    }
  }
  return {
    rings: [
      { y: -0.29, tilt: 0.05, phase: 0 },
      { y: 0.03, tilt: 0.13, phase: 0.55 },
      { y: 0.31, tilt: 0.055, phase: 1.05 },
    ],
    perRing: 4,
    radius: Math.min(width * 0.36, 580),
    height,
    shrink: 1,
  }
}

export function slotsFor(layout: Layout, count: number): Slot[] {
  const total = Math.min(count, layout.rings.length * layout.perRing)
  const rings = layout.rings.length
  return Array.from({ length: total }, (_, i) => {
    const ring = i % rings
    const inRing = Math.floor(total / rings) + (ring < total % rings ? 1 : 0)
    return { ring, phase: layout.rings[ring].phase + (Math.floor(i / rings) / inRing) * Math.PI * 2 }
  })
}

/** Screen offset from the centre. depth runs from -1 (far side) to 1 (nearest). */
export function place(layout: Layout, slot: Slot, turn: number) {
  const angle = slot.phase + turn
  const depth = Math.cos(angle)
  const ring = layout.rings[slot.ring]
  return {
    x: Math.sin(angle) * layout.radius,
    y: (ring.y + depth * ring.tilt) * layout.height,
    depth,
    scale: (0.81 + depth * 0.19) * layout.shrink,
  }
}

/** Which lap a slot is on, counted at the far side, so a change means it just passed behind. */
export const lap = (slot: Slot, turn: number) => Math.floor((slot.phase + turn + Math.PI) / (Math.PI * 2))

/** The next cloud that isn't on screen, scanning onward from `after`. */
export function nextHidden(shown: number[], after: number, count: number, step: number) {
  for (let i = 1; i <= count; i++) {
    const candidate = (((after + i * step) % count) + count) % count
    if (!shown.includes(candidate)) return candidate
  }
  return after
}
