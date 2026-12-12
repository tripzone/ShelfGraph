import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { gameRng, type GameProps, type GameSpec } from './core'
import { HudBar, type Hud } from './CanvasShell'

/** Wraps onEnd so a game can call it from timers/effects without ever firing twice. */
export function useEnd(onEnd: GameProps['onEnd']) {
  const done = useRef(false)
  return useCallback(
    (score: number) => {
      if (done.current) return
      done.current = true
      onEnd({ score: Math.max(0, Math.round(score)) })
    },
    [onEnd],
  )
}

/** Seconds left; calls the latest `onZero` once when it hits zero. */
export function useCountdown(seconds: number, onZero: () => void) {
  const [left, setLeft] = useState(seconds)
  const cb = useRef(onZero)
  useLayoutEffect(() => {
    cb.current = onZero
  })
  useEffect(() => {
    const start = performance.now()
    const id = window.setInterval(() => {
      const l = Math.max(0, seconds - (performance.now() - start) / 1000)
      setLeft(l)
      if (l <= 0) {
        window.clearInterval(id)
        cb.current()
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [seconds])
  return left
}

/** A stable per-game RNG stream. */
export function useRng(spec: GameSpec, salt: number) {
  return useMemo(() => gameRng(spec, salt), [spec, salt])
}

export function Frame({ spec, hud, children }: { spec: GameSpec; hud: Hud; children: ReactNode }) {
  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center gap-5 overflow-y-auto px-4 pb-6 pt-12 text-white"
      style={{ background: `hsl(${spec.hue} 45% 12%)` }}
    >
      <HudBar hud={hud} />
      {children}
    </div>
  )
}

export function Btn({
  spec,
  onClick,
  children,
  className = '',
  hueShift = 0,
  disabled,
}: {
  spec: GameSpec
  onClick: () => void
  children: ReactNode
  className?: string
  hueShift?: number
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl px-4 py-3 font-bold text-white shadow-lg transition active:scale-95 disabled:opacity-50 ${className}`}
      style={{ background: `hsl(${(spec.hue + hueShift) % 360} 70% 45%)` }}
    >
      {children}
    </button>
  )
}

/** A short status line under a game ("Correct!", "Too soon!"). */
export function Flash({ text, tone }: { text: string; tone: 'good' | 'bad' | 'info' }) {
  const color = tone === 'good' ? 'text-green-300' : tone === 'bad' ? 'text-red-300' : 'text-white/70'
  return <p className={`h-5 text-sm font-semibold ${color}`}>{text}</p>
}
