import { useEffect, useRef, useState } from 'react'
import { gameRng, type GameProps, type GameSpec, type Rng } from './core'

export interface Hud {
  score: number
  lives?: number
  time?: number
  note?: string
}

export interface Input {
  /** Pointer position in CSS pixels; arrow keys nudge x so keyboard play works too. */
  x: number
  y: number
  down: boolean
  /** Pointer-downs since last frame. */
  taps: { x: number; y: number }[]
  /** Keys held right now. */
  keys: Set<string>
  /** Keys newly pressed since last frame. */
  pressed: string[]
}

export interface Env {
  ctx: CanvasRenderingContext2D
  W: number
  H: number
  input: Input
  rng: Rng
  spec: GameSpec
  end: (score: number) => void
  hud: (h: Hud) => void
}

/** A canvas game: set up state from env, return a per-frame step(dt, elapsedSeconds). */
export type Factory = (env: Env) => (dt: number, t: number) => void

const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '])

export function HudBar({ hud }: { hud: Hud }) {
  return (
    <div className="pointer-events-none absolute left-0 right-0 top-2 flex justify-between px-4 text-sm font-bold text-white">
      <span>Score {hud.score}</span>
      <span>{hud.note ?? (hud.lives !== undefined ? '❤️'.repeat(Math.max(0, hud.lives)) : '')}</span>
      <span>{hud.time !== undefined ? `⏱ ${Math.max(0, Math.ceil(hud.time))}s` : ''}</span>
    </div>
  )
}

export function CanvasShell({ spec, onEnd, factory }: GameProps & { factory: Factory }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hud, setHud] = useState<Hud>({ score: 0 })

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const input: Input = { x: 0, y: 0, down: false, taps: [], keys: new Set(), pressed: [] }
    let ended = false
    let pendingHud: Hud | null = null
    const env: Env = {
      ctx,
      W: 0,
      H: 0,
      input,
      rng: gameRng(spec, 0x9e3779b9),
      spec,
      end(score) {
        if (ended) return
        ended = true
        setHud((h) => ({ ...h, score }))
        onEnd({ score })
      },
      hud(h) {
        pendingHud = h
      },
    }

    function resize() {
      const rect = canvas.getBoundingClientRect()
      env.W = rect.width
      env.H = rect.height
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    input.x = env.W / 2
    input.y = env.H / 2
    const step = factory(env)

    const local = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    function onMove(e: PointerEvent) {
      const p = local(e)
      input.x = p.x
      input.y = p.y
    }
    function onDown(e: PointerEvent) {
      const p = local(e)
      input.x = p.x
      input.y = p.y
      input.down = true
      input.taps.push(p)
      canvas.setPointerCapture?.(e.pointerId)
    }
    function onUp() {
      input.down = false
    }
    function onKeyDown(e: KeyboardEvent) {
      if (GAME_KEYS.has(e.key)) e.preventDefault()
      if (!e.repeat) input.pressed.push(e.key)
      input.keys.add(e.key)
    }
    function onKeyUp(e: KeyboardEvent) {
      input.keys.delete(e.key)
    }
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('resize', resize)

    const start = performance.now()
    let last = start
    let lastHud = 0
    let raf = 0
    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!ended) step(dt, (now - start) / 1000)
      input.taps = []
      input.pressed = []
      if (pendingHud && now - lastHud > 100 && !ended) {
        lastHud = now
        setHud(pendingHud)
      }
      if (!ended) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      ended = true
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', resize)
    }
  }, [spec, onEnd, factory])

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="h-full w-full touch-none" />
      <HudBar hud={hud} />
    </div>
  )
}
