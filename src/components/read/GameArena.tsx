import { useCallback, useEffect, useState, type ComponentType } from 'react'
import { KIND_INFO, randomGameId, specFor, TOTAL_GAMES, type GameKind, type GameProps, type GameSpec, type Result } from './arena/core'
import { CanvasShell } from './arena/CanvasShell'
import { CANVAS_GAMES } from './arena/canvasGames'
import {
  HigherLowerGame, MashGame, MathGame, MemoryGame, OddOneGame, ReactionGame, RpsGame, ScrambleGame,
  SequenceGame, StroopGame, TypingGame, WhackGame,
} from './arena/quickGames'
import {
  Connect4Game, LightsOutGame, MinesweeperGame, PairsGame, SchulteGame, SlideGame, TicTacToeGame,
} from './arena/boardGames'

/**
 * The secret 5-5-1-1 "game arena", reached via the rating filter chips (see LibraryToolbar) at
 * XXXS grid size. Spin the wheel and it picks one of TOTAL_GAMES games; each game number seeds
 * one of the game kinds in arena/ with its own name, colors and difficulty (see arena/core.ts).
 */

const DOM_GAMES: Partial<Record<GameKind, ComponentType<GameProps>>> = {
  memory: MemoryGame,
  whack: WhackGame,
  math: MathGame,
  reaction: ReactionGame,
  scramble: ScrambleGame,
  tictactoe: TicTacToeGame,
  pairs: PairsGame,
  rps: RpsGame,
  higherlower: HigherLowerGame,
  stroop: StroopGame,
  typing: TypingGame,
  schulte: SchulteGame,
  mash: MashGame,
  lightsout: LightsOutGame,
  minesweeper: MinesweeperGame,
  oddone: OddOneGame,
  sequence: SequenceGame,
  connect4: Connect4Game,
  slide: SlideGame,
}

function PlayGame({ spec, onEnd }: GameProps) {
  const factory = CANVAS_GAMES[spec.kind]
  if (factory) return <CanvasShell spec={spec} onEnd={onEnd} factory={factory} />
  const Game = DOM_GAMES[spec.kind]!
  return <Game spec={spec} onEnd={onEnd} />
}

// ---------- wheel ----------

const SEGMENTS = 12
const SEG_ANGLE = 360 / SEGMENTS
const SPIN_MS = 4500

function polar(r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180
  return [100 + r * Math.cos(rad), 100 + r * Math.sin(rad)] as const
}

function Wheel({ specs, rotation }: { specs: GameSpec[]; rotation: number }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className="h-full w-full drop-shadow-2xl"
      style={{
        transform: `rotate(${rotation}deg)`,
        transition: `transform ${SPIN_MS}ms cubic-bezier(0.15, 0.85, 0.2, 1)`,
      }}
    >
      {specs.map((spec, i) => {
        const a0 = i * SEG_ANGLE
        const a1 = a0 + SEG_ANGLE
        const [x0, y0] = polar(96, a0)
        const [x1, y1] = polar(96, a1)
        const [tx, ty] = polar(68, a0 + SEG_ANGLE / 2)
        const [ix, iy] = polar(44, a0 + SEG_ANGLE / 2)
        return (
          <g key={i}>
            <path
              d={`M100 100 L${x0} ${y0} A96 96 0 0 1 ${x1} ${y1} Z`}
              fill={`hsl(${spec.hue} 75% ${i % 2 ? 52 : 60}%)`}
              stroke="white"
              strokeWidth="1"
            />
            <text x={tx} y={ty} fontSize="15" textAnchor="middle" dominantBaseline="central">
              {spec.emoji}
            </text>
            <text x={ix} y={iy} fontSize="9" textAnchor="middle" dominantBaseline="central">
              {KIND_INFO[spec.kind].icon}
            </text>
          </g>
        )
      })}
      <circle cx="100" cy="100" r="96" fill="none" stroke="white" strokeWidth="3" />
    </svg>
  )
}

// ---------- arena ----------

type Phase = 'wheel' | 'spinning' | 'reveal' | 'playing' | 'over'

export function GameArena({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('wheel')
  const [wheelSpecs, setWheelSpecs] = useState(() =>
    Array.from({ length: SEGMENTS }, () => specFor(randomGameId())),
  )
  const [rotation, setRotation] = useState(0)
  const [chosen, setChosen] = useState<GameSpec | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  function spin() {
    if (phase === 'spinning') return
    const winner = Math.floor(Math.random() * SEGMENTS)
    const center = winner * SEG_ANGLE + SEG_ANGLE / 2
    const wanted = (((360 - center) % 360) + 360) % 360
    const base = rotation - (((rotation % 360) + 360) % 360)
    setRotation(base + 360 * 6 + wanted + (Math.random() - 0.5) * SEG_ANGLE * 0.6)
    setPhase('spinning')
    window.setTimeout(() => {
      setChosen(wheelSpecs[winner])
      setPhase('reveal')
      window.setTimeout(() => {
        setRound((r) => r + 1)
        setPhase('playing')
      }, 2200)
    }, SPIN_MS + 150)
  }

  function spinAgain() {
    setWheelSpecs(Array.from({ length: SEGMENTS }, () => specFor(randomGameId())))
    setChosen(null)
    setResult(null)
    setPhase('wheel')
  }

  const handleEnd = useCallback((r: Result) => {
    setResult(r)
    setPhase('over')
  }, [])

  return (
    <div className="fixed inset-0 z-[200] flex flex-col overflow-hidden bg-gradient-to-b from-indigo-950 via-purple-950 to-black text-white">
      <div className="flex items-center justify-between px-4 pt-4">
        <div>
          <p className="text-lg font-black tracking-wide">🎰 GAME ARENA</p>
          <p className="max-w-[75vw] break-all text-[10px] leading-tight text-white/60">
            {TOTAL_GAMES.toLocaleString()} games · {Object.keys(KIND_INFO).length} game types
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close arena"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10"
        >
          ✕
        </button>
      </div>

      {(phase === 'wheel' || phase === 'spinning' || phase === 'reveal') && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4">
          <div className="relative aspect-square w-full max-w-[min(80vw,420px)]">
            <div className="absolute left-1/2 top-[-6px] z-10 -translate-x-1/2 text-3xl drop-shadow-lg">
              🔻
            </div>
            <Wheel specs={wheelSpecs} rotation={rotation} />
            <button
              type="button"
              onClick={spin}
              disabled={phase !== 'wheel'}
              className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-black text-lg font-black shadow-xl disabled:opacity-80"
            >
              SPIN
            </button>
          </div>

          <div className="min-h-[96px] text-center">
            {phase === 'wheel' && <p className="text-white/70">Spin to get a random game.</p>}
            {phase === 'spinning' && <p className="animate-pulse text-white/70">Spinning…</p>}
            {phase === 'reveal' && chosen && (
              <div className="animate-[fade-in_0.3s_ease-out]">
                <p className="break-all text-xs text-white/60">Game #{chosen.id.toLocaleString()}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-white/60">
                  {KIND_INFO[chosen.kind].icon} {KIND_INFO[chosen.kind].label}
                </p>
                <p className="mt-1 text-2xl font-black" style={{ color: `hsl(${chosen.hue} 90% 70%)` }}>
                  {chosen.emoji} {chosen.name}
                </p>
                <p className="mt-1 text-sm text-white/70">{KIND_INFO[chosen.kind].howto}</p>
                <p className="mt-2 animate-pulse text-xs text-white/50">Entering game…</p>
              </div>
            )}
          </div>
        </div>
      )}

      {(phase === 'playing' || phase === 'over') && chosen && (
        <div className="relative m-3 flex-1 overflow-hidden rounded-2xl">
          <PlayGame key={round} spec={chosen} onEnd={handleEnd} />

          {phase === 'over' && result && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75 px-6 text-center">
              <p className="break-all text-xs text-white/60">Game #{chosen.id.toLocaleString()}</p>
              <p className="text-2xl font-black">{chosen.name}</p>
              <p className="text-5xl font-black">{result.score}</p>
              <p className="text-white/70">points</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null)
                    setRound((r) => r + 1)
                    setPhase('playing')
                  }}
                  className="rounded-full bg-white/15 px-5 py-2 font-bold"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={spinAgain}
                  className="rounded-full bg-white px-5 py-2 font-bold text-black"
                >
                  🎰 Spin again
                </button>
              </div>
            </div>
          )}

          {phase === 'playing' && (
            <p className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[11px] text-white/50">
              {chosen.name}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
