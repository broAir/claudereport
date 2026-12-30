import { describe, expect, test } from 'vitest'
import { lap, layoutFor, nextHidden, place, slotsFor } from '../src/orbit.ts'

// Widest bubble: 32 characters plus two vote counts.
const WIDTH = 330
const HEIGHT = 44

describe.each([
  [1440, 900],
  [1280, 720],
  [390, 844],
])('%i x %i', (width, height) => {
  const layout = layoutFor(width, height)
  const slots = slotsFor(layout, 100)
  const turns = Array.from({ length: 180 }, (_, i) => (i * Math.PI) / 90)

  test('near bubbles never cover each other', () => {
    for (const turn of turns) {
      const near = slots.map((slot) => place(layout, slot, turn)).filter((p) => p.depth > 0.15)
      near.forEach((a, i) =>
        near.slice(i + 1).forEach((b) => {
          const apart =
            Math.abs(a.x - b.x) > ((a.scale + b.scale) / 2) * WIDTH * 0.95 ||
            Math.abs(a.y - b.y) > ((a.scale + b.scale) / 2) * HEIGHT
          expect(apart, `turn ${turn.toFixed(2)}`).toBe(true)
        }),
      )
    }
  })

  test('bubbles stay clear of the header and the button', () => {
    for (const turn of turns) {
      for (const slot of slots) {
        const { y, scale } = place(layout, slot, turn)
        expect(Math.abs(y) + (HEIGHT * scale) / 2).toBeLessThan(height / 2 - 70)
      }
    }
  })
})

test('few clouds spread evenly over the rings', () => {
  const slots = slotsFor(layoutFor(1440, 900), 4)
  expect(slots.map((s) => s.ring)).toEqual([0, 1, 2, 0])
  expect(slots[3].phase - slots[0].phase).toBeCloseTo(Math.PI)
})

test('a lap ends on the far side', () => {
  const slot = { ring: 0, phase: 0 }
  expect(lap(slot, Math.PI - 0.01)).toBe(0)
  expect(lap(slot, Math.PI + 0.01)).toBe(1)
  expect(lap(slot, -Math.PI - 0.01)).toBe(-1)
})

test('every cloud gets a turn', () => {
  let shown = [0, 1, 2]
  let newest = 2
  const seen = new Set(shown)
  for (let i = 0; i < 12; i++) {
    newest = nextHidden(shown, newest, 7, 1)
    expect(shown).not.toContain(newest)
    shown = shown.with(i % 3, newest)
    seen.add(newest)
  }
  expect(seen.size).toBe(7)
})
