import { useState } from 'react'
import { clamp, EMOJI, shuffle, type GameProps, type Rng } from './core'
import { Btn, Flash, Frame, useCountdown, useEnd, useRng } from './domKit'

// ---------- tic-tac-toe ----------

type Cell = 'X' | 'O' | null
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6],
]
function tttWinner(b: Cell[]): Cell | 'draw' | null {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]
  return b.every(Boolean) ? 'draw' : null
}
function minimax(b: Cell[], turn: 'X' | 'O'): { score: number; move: number } {
  const w = tttWinner(b)
  if (w === 'O') return { score: 1, move: -1 }
  if (w === 'X') return { score: -1, move: -1 }
  if (w === 'draw') return { score: 0, move: -1 }
  let best = { score: turn === 'O' ? -2 : 2, move: -1 }
  b.forEach((c, i) => {
    if (c) return
    const next = [...b]
    next[i] = turn
    const { score } = minimax(next, turn === 'O' ? 'X' : 'O')
    if (turn === 'O' ? score > best.score : score < best.score) best = { score, move: i }
  })
  return best
}

const TTT_GAMES = 5

export function TicTacToeGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x777)
  const skill = clamp(spec.density - 0.5, 0.2, 0.9)
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null))
  const [game, setGame] = useState(1)
  const [score, setScore] = useState(0)
  const [msg, setMsg] = useState('')
  const [locked, setLocked] = useState(false)

  function finish(result: Cell | 'draw', current: number) {
    const gained = result === 'X' ? 3 : result === 'draw' ? 1 : 0
    const total = current + gained
    setScore(total)
    setMsg(result === 'X' ? 'You win! +3' : result === 'draw' ? 'Draw +1' : 'Computer wins')
    setLocked(true)
    window.setTimeout(() => {
      if (game >= TTT_GAMES) return end(total)
      setGame((g) => g + 1)
      setBoard(Array(9).fill(null))
      setMsg('')
      setLocked(false)
    }, 1300)
  }

  function play(i: number) {
    if (locked || board[i]) return
    const b = [...board]
    b[i] = 'X'
    let w = tttWinner(b)
    if (!w) {
      const empty = b.map((c, j) => (c ? -1 : j)).filter((j) => j >= 0)
      const move = rng() < skill ? minimax(b, 'O').move : empty[Math.floor(rng() * empty.length)]
      b[move] = 'O'
      w = tttWinner(b)
    }
    setBoard(b)
    if (w) finish(w, score)
  }

  return (
    <Frame spec={spec} hud={{ score, note: `Game ${game}/${TTT_GAMES}` }}>
      <div className="grid w-full max-w-[280px] grid-cols-3 gap-2">
        {board.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => play(i)}
            className="flex aspect-square items-center justify-center rounded-xl text-5xl font-black"
            style={{ background: `hsl(${spec.hue} 40% 22%)`, color: c === 'X' ? `hsl(${spec.hue} 90% 70%)` : '#fff' }}
          >
            {c === 'X' ? '✕' : c === 'O' ? '◯' : ''}
          </button>
        ))}
      </div>
      <Flash text={msg || 'You are ✕'} tone={msg.startsWith('You') ? 'good' : msg.startsWith('Computer') ? 'bad' : 'info'} />
    </Frame>
  )
}

// ---------- pairs ----------

const PAIR_POOL = [...EMOJI, '🐶', '🐱', '🦊', '🐼', '🐵', '🍓', '🍒', '🥑', '⚽', '🎸', '🌈', '🌙']

export function PairsGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x9a1)
  const pairs = spec.size > 0.5 ? 8 : 6
  const [cards] = useState(() => {
    const faces = shuffle(rng, PAIR_POOL).slice(0, pairs)
    return shuffle(rng, [...faces, ...faces])
  })
  const [open, setOpen] = useState<number[]>([])
  const [matched, setMatched] = useState<Set<number>>(new Set())
  const [moves, setMoves] = useState(0)
  const left = useCountdown(spec.duration + 25, () => end(matched.size / 2))

  function flip(i: number) {
    if (open.length === 2 || open.includes(i) || matched.has(i)) return
    const o = [...open, i]
    setOpen(o)
    if (o.length < 2) return
    setMoves((m) => m + 1)
    if (cards[o[0]] === cards[o[1]]) {
      const m = new Set(matched)
      m.add(o[0])
      m.add(o[1])
      setMatched(m)
      setOpen([])
      if (m.size === cards.length) window.setTimeout(() => end(pairs * 5 + left), 600)
    } else window.setTimeout(() => setOpen([]), 750)
  }

  return (
    <Frame spec={spec} hud={{ score: matched.size / 2, time: left, note: `${moves} moves` }}>
      <div className="grid w-full max-w-xs grid-cols-4 gap-2">
        {cards.map((c, i) => {
          const shown = open.includes(i) || matched.has(i)
          return (
            <button
              key={i}
              type="button"
              onClick={() => flip(i)}
              className="flex aspect-[3/4] items-center justify-center rounded-xl text-3xl shadow-lg transition"
              style={{
                background: shown ? 'rgba(255,255,255,0.92)' : `hsl(${spec.hue} 70% 45%)`,
                opacity: matched.has(i) ? 0.55 : 1,
              }}
            >
              {shown ? c : '?'}
            </button>
          )
        })}
      </div>
    </Frame>
  )
}

// ---------- number hunt (Schulte table) ----------

export function SchulteGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x5c1)
  const side = spec.size > 0.5 ? 5 : 4
  const total = side * side
  const [nums] = useState(() => shuffle(rng, Array.from({ length: total }, (_, i) => i + 1)))
  const [next, setNext] = useState(1)
  const [wrong, setWrong] = useState<number | null>(null)
  const left = useCountdown(spec.duration + 10, () => end(next - 1))

  function tap(n: number) {
    if (n !== next) {
      setWrong(n)
      window.setTimeout(() => setWrong(null), 250)
      return
    }
    setNext(n + 1)
    if (n === total) end(total + left)
  }

  return (
    <Frame spec={spec} hud={{ score: next - 1, time: left, note: `Find ${Math.min(next, total)}` }}>
      <div className="grid w-full max-w-xs gap-2" style={{ gridTemplateColumns: `repeat(${side}, 1fr)` }}>
        {nums.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => tap(n)}
            className="flex aspect-square items-center justify-center rounded-lg text-xl font-black transition"
            style={{
              background: n < next ? 'rgba(255,255,255,0.08)' : wrong === n ? '#dc2626' : `hsl(${spec.hue} 60% 40%)`,
              color: n < next ? 'rgba(255,255,255,0.25)' : 'white',
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </Frame>
  )
}

// ---------- lights out ----------

function toggle(grid: boolean[], side: number, i: number) {
  const g = [...grid]
  const r = Math.floor(i / side)
  const c = i % side
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rr = r + dr
    const cc = c + dc
    if (rr >= 0 && rr < side && cc >= 0 && cc < side) g[rr * side + cc] = !g[rr * side + cc]
  }
  return g
}
function makeLights(rng: Rng, side: number) {
  // Built by pressing random cells on a dark board, so every puzzle is guaranteed solvable.
  let g = Array(side * side).fill(false) as boolean[]
  const presses = shuffle(rng, Array.from({ length: side * side }, (_, i) => i)).slice(0, 3 + Math.floor(rng() * 3))
  for (const p of presses) g = toggle(g, side, p)
  return g.some(Boolean) ? g : toggle(g, side, 0)
}

export function LightsOutGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x119)
  const side = spec.size > 0.5 ? 5 : 4
  const [grid, setGrid] = useState(() => makeLights(rng, side))
  const [solved, setSolved] = useState(0)
  const [moves, setMoves] = useState(0)
  const left = useCountdown(60, () => end(solved * 10))

  function press(i: number) {
    const g = toggle(grid, side, i)
    setMoves((m) => m + 1)
    if (g.every((v) => !v)) {
      setSolved((s) => s + 1)
      setGrid(makeLights(rng, side))
      setMoves(0)
    } else setGrid(g)
  }

  return (
    <Frame spec={spec} hud={{ score: solved * 10, time: left, note: `${moves} moves` }}>
      <div className="grid w-full max-w-xs gap-2" style={{ gridTemplateColumns: `repeat(${side}, 1fr)` }}>
        {grid.map((on, i) => (
          <button
            key={i}
            type="button"
            onClick={() => press(i)}
            className="aspect-square rounded-lg transition"
            style={{
              background: on ? `hsl(${spec.hue} 95% 65%)` : 'rgba(255,255,255,0.08)',
              boxShadow: on ? `0 0 16px hsl(${spec.hue} 95% 65%)` : undefined,
            }}
          />
        ))}
      </div>
      <Btn spec={spec} onClick={() => setGrid(makeLights(rng, side))} hueShift={180}>
        New puzzle
      </Btn>
    </Frame>
  )
}

// ---------- minesweeper ----------

const MS = 8
function neighbors(i: number) {
  const r = Math.floor(i / MS)
  const c = i % MS
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const rr = r + dr
      const cc = c + dc
      if (rr >= 0 && rr < MS && cc >= 0 && cc < MS) out.push(rr * MS + cc)
    }
  return out
}

export function MinesweeperGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0xb0b)
  const mineCount = 8 + Math.floor(spec.size * 5)
  const [mines, setMines] = useState<Set<number> | null>(null)
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [flags, setFlags] = useState<Set<number>>(new Set())
  const [flagMode, setFlagMode] = useState(false)
  const [boom, setBoom] = useState<number | null>(null)

  const count = (m: Set<number>, i: number) => neighbors(i).filter((n) => m.has(n)).length

  function reveal(i: number) {
    if (boom !== null || revealed.has(i)) return
    if (flagMode) {
      const f = new Set(flags)
      if (f.has(i)) f.delete(i)
      else f.add(i)
      return setFlags(f)
    }
    if (flags.has(i)) return
    let m = mines
    if (!m) {
      // First tap is always safe: mines avoid the tapped cell and its neighbors.
      const safe = new Set([i, ...neighbors(i)])
      m = new Set(shuffle(rng, Array.from({ length: MS * MS }, (_, j) => j).filter((j) => !safe.has(j))).slice(0, mineCount))
      setMines(m)
    }
    if (m.has(i)) {
      setBoom(i)
      window.setTimeout(() => end(revealed.size), 1500)
      return
    }
    const r = new Set(revealed)
    const stack = [i]
    while (stack.length) {
      const j = stack.pop()!
      if (r.has(j)) continue
      r.add(j)
      if (count(m, j) === 0) for (const n of neighbors(j)) if (!r.has(n) && !m.has(n)) stack.push(n)
    }
    setRevealed(r)
    if (r.size === MS * MS - mineCount) window.setTimeout(() => end(r.size + 50), 800)
  }

  const NUM_COLORS = ['', '#60a5fa', '#4ade80', '#f87171', '#c084fc', '#fbbf24', '#2dd4bf', '#fff', '#aaa']

  return (
    <Frame spec={spec} hud={{ score: revealed.size, note: `💣 ${mineCount - flags.size}` }}>
      <div className="grid w-full max-w-xs grid-cols-8 gap-1">
        {Array.from({ length: MS * MS }, (_, i) => {
          const isOpen = revealed.has(i)
          const isMine = mines?.has(i)
          const n = mines && isOpen ? count(mines, i) : 0
          return (
            <button
              key={i}
              type="button"
              onClick={() => reveal(i)}
              onContextMenu={(e) => {
                e.preventDefault()
                if (boom !== null || revealed.has(i)) return
                const f = new Set(flags)
                if (f.has(i)) f.delete(i)
                else f.add(i)
                setFlags(f)
              }}
              className="flex aspect-square items-center justify-center rounded text-sm font-black"
              style={{
                background: boom === i ? '#dc2626' : isOpen ? 'rgba(255,255,255,0.1)' : `hsl(${spec.hue} 55% 40%)`,
                color: NUM_COLORS[n],
              }}
            >
              {boom !== null && isMine ? '💣' : flags.has(i) ? '🚩' : isOpen && n > 0 ? n : ''}
            </button>
          )
        })}
      </div>
      <Btn spec={spec} onClick={() => setFlagMode((f) => !f)} hueShift={flagMode ? 0 : 180}>
        {flagMode ? '🚩 Flag mode ON' : '⛏ Dig mode'}
      </Btn>
      <Flash text={boom !== null ? 'BOOM!' : ''} tone="bad" />
    </Frame>
  )
}

// ---------- four in a row ----------

const C4_COLS = 7
const C4_ROWS = 6
type Disc = 'P' | 'C' | null

function dropRow(b: Disc[], col: number) {
  for (let r = C4_ROWS - 1; r >= 0; r--) if (!b[r * C4_COLS + col]) return r
  return -1
}
function c4Wins(b: Disc[], who: Disc) {
  const at = (r: number, c: number) => r >= 0 && r < C4_ROWS && c >= 0 && c < C4_COLS && b[r * C4_COLS + c] === who
  for (let r = 0; r < C4_ROWS; r++)
    for (let c = 0; c < C4_COLS; c++)
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]])
        if ([0, 1, 2, 3].every((k) => at(r + dr * k, c + dc * k))) return true
  return false
}
function withDrop(b: Disc[], col: number, who: Disc) {
  const r = dropRow(b, col)
  if (r < 0) return null
  const n = [...b]
  n[r * C4_COLS + col] = who
  return n
}

const C4_GAMES = 3

export function Connect4Game({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0xc4)
  const skill = clamp(spec.density - 0.4, 0.3, 0.95)
  const [board, setBoard] = useState<Disc[]>(Array(C4_COLS * C4_ROWS).fill(null))
  const [game, setGame] = useState(1)
  const [score, setScore] = useState(0)
  const [msg, setMsg] = useState('')
  const [locked, setLocked] = useState(false)

  function cpuMove(b: Disc[]) {
    const legal = Array.from({ length: C4_COLS }, (_, c) => c).filter((c) => dropRow(b, c) >= 0)
    for (const c of legal) if (c4Wins(withDrop(b, c, 'C')!, 'C')) return c
    if (rng() < skill) for (const c of legal) if (c4Wins(withDrop(b, c, 'P')!, 'P')) return c
    // Otherwise lean toward the center columns.
    const weighted = legal.flatMap((c) => Array(4 - Math.abs(3 - c)).fill(c) as number[])
    return weighted[Math.floor(rng() * weighted.length)]
  }

  function finish(text: string, gained: number) {
    const total = score + gained
    setScore(total)
    setMsg(text)
    setLocked(true)
    window.setTimeout(() => {
      if (game >= C4_GAMES) return end(total)
      setGame((g) => g + 1)
      setBoard(Array(C4_COLS * C4_ROWS).fill(null))
      setMsg('')
      setLocked(false)
    }, 1500)
  }

  function drop(col: number) {
    if (locked) return
    const b = withDrop(board, col, 'P')
    if (!b) return
    if (c4Wins(b, 'P')) {
      setBoard(b)
      return finish('You win! +3', 3)
    }
    if (b.every(Boolean)) {
      setBoard(b)
      return finish('Draw +1', 1)
    }
    const b2 = withDrop(b, cpuMove(b), 'C')!
    setBoard(b2)
    if (c4Wins(b2, 'C')) return finish('Computer wins', 0)
    if (b2.every(Boolean)) return finish('Draw +1', 1)
  }

  return (
    <Frame spec={spec} hud={{ score, note: `Game ${game}/${C4_GAMES}` }}>
      <div
        className="grid w-full max-w-sm grid-cols-7 gap-1 rounded-xl p-2"
        style={{ background: `hsl(${spec.hue} 60% 35%)` }}
      >
        {board.map((d, i) => (
          <button
            key={i}
            type="button"
            onClick={() => drop(i % C4_COLS)}
            className="aspect-square rounded-full"
            style={{ background: d === 'P' ? '#ef4444' : d === 'C' ? '#facc15' : 'rgba(0,0,0,0.45)' }}
          />
        ))}
      </div>
      <Flash text={msg || 'You are 🔴 — tap a column'} tone={msg.startsWith('You') ? 'good' : msg.startsWith('Computer') ? 'bad' : 'info'} />
    </Frame>
  )
}

// ---------- slide puzzle ----------

function makeSlide(rng: Rng, shuffles: number) {
  const t = [1, 2, 3, 4, 5, 6, 7, 8, 0]
  let blank = 8
  let prev = -1
  for (let k = 0; k < shuffles; k++) {
    const opts = slideNeighbors(blank).filter((n) => n !== prev)
    const n = opts[Math.floor(rng() * opts.length)]
    ;[t[blank], t[n]] = [t[n], t[blank]]
    prev = blank
    blank = n
  }
  return t
}
function slideNeighbors(i: number) {
  const r = Math.floor(i / 3)
  const c = i % 3
  const out: number[] = []
  if (r > 0) out.push(i - 3)
  if (r < 2) out.push(i + 3)
  if (c > 0) out.push(i - 1)
  if (c < 2) out.push(i + 1)
  return out
}

export function SlideGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x511)
  const shuffles = 18 + Math.floor(spec.size * 30)
  const [tiles, setTiles] = useState(() => makeSlide(rng, shuffles))
  const [solved, setSolved] = useState(0)
  const [moves, setMoves] = useState(0)
  const left = useCountdown(spec.duration * 3, () => end(solved * 10))

  function move(i: number) {
    const blank = tiles.indexOf(0)
    if (!slideNeighbors(blank).includes(i)) return
    const t = [...tiles]
    ;[t[blank], t[i]] = [t[i], t[blank]]
    setMoves((m) => m + 1)
    if (t.every((v, j) => v === (j === 8 ? 0 : j + 1))) {
      setSolved((s) => s + 1)
      setMoves(0)
      setTiles(makeSlide(rng, shuffles))
    } else setTiles(t)
  }

  return (
    <Frame spec={spec} hud={{ score: solved * 10, time: left, note: `${moves} moves` }}>
      <div className="grid w-full max-w-[280px] grid-cols-3 gap-2">
        {tiles.map((v, i) => (
          <button
            key={i}
            type="button"
            onClick={() => move(i)}
            className="flex aspect-square items-center justify-center rounded-xl text-3xl font-black"
            style={{ background: v ? `hsl(${(spec.hue + v * 12) % 360} 65% 45%)` : 'transparent' }}
          >
            {v || ''}
          </button>
        ))}
      </div>
      <p className="text-xs text-white/50">Put the tiles in order 1–8, blank in the bottom right.</p>
    </Frame>
  )
}
