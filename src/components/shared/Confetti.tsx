import { useEffect, useRef, useState } from 'react'

/**
 * A literal trillion-times-more is physically off the table — a trillion fillRects is more
 * draw calls than any GPU alive can issue in a human lifetime, let alone one frame. This is the
 * real ceiling: as many particles as a canvas can still redraw at speed. Two things make that
 * ceiling far higher than it looks: dropping per-particle rotation (no save/translate/rotate —
 * just a fillRect) is what makes six figures of them tractable at all, and particles recycle off
 * the bottom back to the top, so the confetti actually seen over the run is several times this
 * count, not a one-shot pass of it.
 */
const PARTICLE_COUNT = 60_000
const RUN_MS = 7000
const FADE_MS = 700

/** The whale-spout variant: confetti blasts up from the bottom center, then flutters down. */
const SPOUT_PARTICLE_COUNT = 25_000
/** How long the spout keeps blasting before it stops and the last of it rains down. */
const SPOUT_EMIT_MS = 3200
const SPOUT_RUN_MS = 9000
const GRAVITY = 0.32
/** Falling confetti is capped at this speed so it floats down instead of dropping like a rock. */
const SPOUT_TERMINAL_VY = 3.2

/** A full hue sweep rather than a hand-picked palette — each color gets its own vertical lane. */
const COLOR_COUNT = 48
const COLORS = Array.from(
  { length: COLOR_COUNT },
  (_, i) => `hsl(${Math.round((i * 360) / COLOR_COUNT)}, 85%, 55%)`,
)

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  /** Each particle is confined to its color's vertical lane, bouncing off the lane edges. */
  laneStart: number
  laneEnd: number
  /** Spout only: ms after start when this particle first shoots up. */
  launchAt: number
  launched: boolean
  dead: boolean
}

export type ConfettiVariant = 'rain' | 'spout'

/**
 * Full-viewport confetti that self-hides when done. `rain` (default) is a dense continuous
 * downpour in color lanes; `spout` shoots up from the bottom center like a whale's spout, fans
 * out near the top, and flutters back down.
 */
export function Confetti({ variant = 'rain' }: { variant?: ConfettiVariant }) {
  const isSpout = variant === 'spout'
  const runMs = isSpout ? SPOUT_RUN_MS : RUN_MS
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(false)
      return
    }
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = window.innerWidth
    const height = window.innerHeight
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    // Bucketed by color so the frame loop sets `fillStyle` 48 times total, not 60,000 — a flat
    // fillStyle write is one of the pricier things to repeat per particle at this scale.
    const laneWidth = width / COLORS.length
    const buckets: Particle[][] = COLORS.map(() => [])
    // Launch speed that carries the spout to ~90% of the screen height: v² = 2·g·h.
    const spoutSpeed = Math.sqrt(2 * GRAVITY * height * 0.9)

    function launch(p: Particle) {
      p.x = width / 2 + (Math.random() - 0.5) * 24
      p.y = height + 10
      // Mostly straight up with a narrow spread, so it rises as a column and blooms at the top.
      p.vx = (Math.random() - 0.5) * 3.2
      p.vy = -spoutSpeed * (0.75 + Math.random() * 0.3)
      p.launched = true
    }

    const count = isSpout ? SPOUT_PARTICLE_COUNT : PARTICLE_COUNT
    for (let i = 0; i < count; i++) {
      const size = 3 + Math.random() * 4
      const lane = i % COLORS.length
      const laneStart = lane * laneWidth
      const laneEnd = laneStart + laneWidth
      buckets[lane].push({
        x: laneStart + Math.random() * laneWidth,
        // Staggered start heights so the first frame isn't one giant bar of confetti at the top.
        y: -20 - Math.random() * height,
        vx: (Math.random() - 0.5) * 1.2,
        vy: 3 + Math.random() * 6,
        w: size,
        h: size * 1.8,
        laneStart,
        laneEnd,
        launchAt: Math.random() * SPOUT_EMIT_MS,
        launched: false,
        dead: false,
      })
    }

    const startedAt = performance.now()
    let frame: number

    function tick(now: number) {
      const elapsed = now - startedAt
      const fadeStart = runMs - FADE_MS
      ctx!.clearRect(0, 0, width, height)
      ctx!.globalAlpha = elapsed > fadeStart ? Math.max(0, 1 - (elapsed - fadeStart) / FADE_MS) : 1

      if (isSpout) {
        for (let c = 0; c < buckets.length; c++) {
          ctx!.fillStyle = COLORS[c]
          for (const p of buckets[c]) {
            if (p.dead) continue
            if (!p.launched) {
              if (elapsed < p.launchAt) continue
              launch(p)
            }
            p.vy = Math.min(p.vy + GRAVITY, SPOUT_TERMINAL_VY)
            // Once falling, drift side to side like paper instead of keeping its launch angle.
            if (p.vy > 0) p.vx = p.vx * 0.985 + (Math.random() - 0.5) * 0.25
            p.x += p.vx
            p.y += p.vy
            if (p.vy > 0 && p.y > height + 20) {
              // Keep the spout fed while it's still blasting; afterwards let the rest land.
              if (elapsed < SPOUT_EMIT_MS) launch(p)
              else p.dead = true
            }
            ctx!.fillRect(p.x, p.y, p.w, p.h)
          }
        }
        if (elapsed < runMs) frame = requestAnimationFrame(tick)
        return
      }

      for (let c = 0; c < buckets.length; c++) {
        ctx!.fillStyle = COLORS[c]
        for (const p of buckets[c]) {
          p.x += p.vx
          p.y += p.vy
          // Bounce off the lane edges instead of drifting across them, so each color stays its
          // own distinct vertical column rather than blurring into its neighbors.
          if (p.x < p.laneStart) {
            p.x = p.laneStart
            p.vx = Math.abs(p.vx)
          } else if (p.x > p.laneEnd) {
            p.x = p.laneEnd
            p.vx = -Math.abs(p.vx)
          }
          // Recycling a particle off the bottom back to the top is what turns a fixed particle
          // count into a sustained downpour instead of one thin pass.
          if (p.y > height + 20) {
            p.y = -20
            p.x = p.laneStart + Math.random() * (p.laneEnd - p.laneStart)
          }
          ctx!.fillRect(p.x, p.y, p.w, p.h)
        }
      }

      if (elapsed < runMs) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    const timer = setTimeout(() => setVisible(false), runMs)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [isSpout, runMs])

  if (!visible) return null

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[100]"
      style={{ width: '100vw', height: '100vh' }}
      aria-hidden="true"
    />
  )
}
