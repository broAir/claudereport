import { useEffect, useRef } from 'react'

export function Stars() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const draw = () => {
      canvas.width = innerWidth
      canvas.height = innerHeight
      const ctx = canvas.getContext('2d')!
      const count = Math.round((innerWidth * innerHeight) / 6500)
      for (let i = 0; i < count; i++) {
        const near = Math.random() < 0.12
        ctx.fillStyle = `rgb(255 255 255 / ${near ? 0.95 : 0.25 + Math.random() * 0.45})`
        const size = near ? 2 : 1
        ctx.fillRect(Math.floor(Math.random() * innerWidth), Math.floor(Math.random() * innerHeight), size, size)
      }
    }
    draw()
    addEventListener('resize', draw)
    return () => removeEventListener('resize', draw)
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 size-full" />
}
