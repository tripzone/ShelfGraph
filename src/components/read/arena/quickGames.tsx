import { useEffect, useRef, useState } from 'react'
import { clamp, pick, randInt, shuffle, type GameProps, type Rng } from './core'
import { Btn, Flash, Frame, useCountdown, useEnd, useRng } from './domKit'

const WORDS = [
  'novel', 'chapter', 'library', 'author', 'shelf', 'reader', 'poetry', 'fiction', 'mystery',
  'fantasy', 'bookmark', 'sequel', 'trilogy', 'plot', 'villain', 'hero', 'dragon', 'wizard',
  'castle', 'journey', 'story', 'margin', 'spine', 'cover', 'index', 'prologue', 'epilogue',
  'paperback', 'hardcover', 'publisher', 'legend', 'quest', 'riddle', 'chronicle', 'saga',
  'thriller', 'romance', 'memoir', 'biography', 'library', 'parchment', 'scroll', 'ink',
]

// ---------- memory (Simon) ----------

export function MemoryGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x51ed27)
  const pads = 4 + Math.floor(spec.size * 3)
  const [sequence, setSequence] = useState<number[]>(() => [Math.floor(rng() * pads)])
  const [lit, setLit] = useState<number | null>(null)
  const [inputIdx, setInputIdx] = useState(0)
  const [showing, setShowing] = useState(true)
  const [locked, setLocked] = useState(false)
  const stepMs = Math.round(620 / spec.speed)

  useEffect(() => {
    if (!showing) return
    let i = 0
    const timers: number[] = []
    const play = () => {
      if (i >= sequence.length) {
        setShowing(false)
        return
      }
      setLit(sequence[i])
      timers.push(window.setTimeout(() => setLit(null), stepMs * 0.6))
      i++
      timers.push(window.setTimeout(play, stepMs))
    }
    timers.push(window.setTimeout(play, 600))
    return () => timers.forEach(clearTimeout)
  }, [showing, sequence, stepMs])

  function press(pad: number) {
    if (showing || locked) return
    setLit(pad)
    window.setTimeout(() => setLit((l) => (l === pad ? null : l)), 180)
    if (sequence[inputIdx] !== pad) return end(sequence.length - 1)
    if (inputIdx + 1 === sequence.length) {
      setLocked(true)
      window.setTimeout(() => {
        setSequence((seq) => [...seq, Math.floor(rng() * pads)])
        setInputIdx(0)
        setLocked(false)
        setShowing(true)
      }, 500)
    } else setInputIdx(inputIdx + 1)
  }

  return (
    <Frame spec={spec} hud={{ score: sequence.length - 1, note: `Round ${sequence.length}` }}>
      <p className="text-sm font-bold">{showing || locked ? 'Watch…' : 'Your turn!'}</p>
      <div className="grid w-full max-w-xs grid-cols-3 gap-3">
        {Array.from({ length: pads }, (_, pad) => {
          const hue = (spec.hue + (pad * 360) / pads) % 360
          return (
            <button
              key={pad}
              type="button"
              onClick={() => press(pad)}
              className="aspect-square rounded-2xl text-3xl transition-all"
              style={{
                background: `hsl(${hue} 80% ${lit === pad ? 70 : 38}%)`,
                transform: lit === pad ? 'scale(1.08)' : undefined,
                boxShadow: lit === pad ? `0 0 24px hsl(${hue} 90% 65%)` : undefined,
              }}
            >
              {pad === 0 ? spec.emoji : ''}
            </button>
          )
        })}
      </div>
    </Frame>
  )
}

// ---------- whack-a-mole ----------

export function WhackGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x3a11)
  const n = spec.size > 0.5 ? 16 : 9
  const [holes, setHoles] = useState<({ bad: boolean; id: number } | null)[]>(() => Array(n).fill(null))
  const [score, setScore] = useState(0)
  const left = useCountdown(spec.duration, () => end(score))

  useEffect(() => {
    let id = 0
    const timers: number[] = []
    const iv = window.setInterval(() => {
      const idx = Math.floor(rng() * n)
      const myId = ++id
      const bad = rng() < 0.2
      setHoles((h) => {
        if (h[idx]) return h
        const c = [...h]
        c[idx] = { bad, id: myId }
        return c
      })
      timers.push(
        window.setTimeout(
          () => setHoles((h) => (h[idx]?.id === myId ? h.map((v, i) => (i === idx ? null : v)) : h)),
          1000 / spec.speed,
        ),
      )
    }, 650 / (spec.speed * spec.density))
    return () => {
      window.clearInterval(iv)
      timers.forEach(clearTimeout)
    }
  }, [rng, n, spec.speed, spec.density])

  function whack(i: number) {
    const h = holes[i]
    if (!h) return
    setScore((s) => Math.max(0, s + (h.bad ? -2 : 1)))
    setHoles((cur) => cur.map((v, j) => (j === i ? null : v)))
  }

  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <div className={`grid w-full max-w-xs gap-3 ${n === 16 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {holes.map((h, i) => (
          <button
            key={i}
            type="button"
            onClick={() => whack(i)}
            className="flex aspect-square items-center justify-center rounded-full text-4xl"
            style={{ background: `hsl(${spec.hue} 35% 22%)`, boxShadow: 'inset 0 6px 12px rgba(0,0,0,0.5)' }}
          >
            {h ? (h.bad ? spec.hazard : spec.emoji) : ''}
          </button>
        ))}
      </div>
    </Frame>
  )
}

// ---------- quick math ----------

function makeMath(rng: Rng, max: number) {
  const op = pick(rng, ['+', '−', '×'] as const)
  let a = randInt(rng, 1, max)
  let b = randInt(rng, 1, max)
  if (op === '×') {
    a = randInt(rng, 2, Math.max(3, Math.floor(max / 3)))
    b = randInt(rng, 2, 12)
  }
  if (op === '−' && b > a) [a, b] = [b, a]
  const answer = op === '+' ? a + b : op === '−' ? a - b : a * b
  const choices = new Set([answer])
  while (choices.size < 4) choices.add(Math.max(0, answer + randInt(rng, -6, 6)))
  return { q: `${a} ${op} ${b}`, answer, choices: shuffle(rng, [...choices]) }
}

export function MathGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x4a7)
  const max = 10 + Math.floor(spec.size * 40)
  const [p, setP] = useState(() => makeMath(rng, max))
  const [score, setScore] = useState(0)
  const [msg, setMsg] = useState<{ text: string; tone: 'good' | 'bad' }>({ text: '', tone: 'good' })
  const left = useCountdown(spec.duration, () => end(score))

  function answer(c: number) {
    if (c === p.answer) {
      setScore((s) => s + 1)
      setMsg({ text: 'Correct!', tone: 'good' })
    } else setMsg({ text: `Nope — it was ${p.answer}`, tone: 'bad' })
    setP(makeMath(rng, max))
  }

  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <p className="text-5xl font-black">{p.q}</p>
      <div className="grid w-full max-w-xs grid-cols-2 gap-3">
        {p.choices.map((c) => (
          <Btn key={c} spec={spec} onClick={() => answer(c)} className="text-2xl">
            {c}
          </Btn>
        ))}
      </div>
      <Flash text={msg.text} tone={msg.tone} />
    </Frame>
  )
}

// ---------- reaction ----------

const REACTION_ROUNDS = 5

export function ReactionGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x7ea)
  const [round, setRound] = useState(1)
  const [stage, setStage] = useState<'wait' | 'go' | 'result' | 'early'>('wait')
  const [total, setTotal] = useState(0)
  const [lastMs, setLastMs] = useState<number | null>(null)
  const goAt = useRef(0)

  useEffect(() => {
    if (stage === 'wait') {
      const t = window.setTimeout(() => {
        goAt.current = performance.now()
        setStage('go')
      }, 1000 + rng() * 3000)
      return () => window.clearTimeout(t)
    }
    if (stage === 'result' || stage === 'early') {
      const t = window.setTimeout(() => {
        if (round >= REACTION_ROUNDS) end(total)
        else {
          setRound((r) => r + 1)
          setStage('wait')
        }
      }, 1300)
      return () => window.clearTimeout(t)
    }
  }, [stage, round, total, rng, end])

  function hit() {
    if (stage === 'wait') return setStage('early')
    if (stage !== 'go') return
    const ms = Math.round(performance.now() - goAt.current)
    setLastMs(ms)
    setTotal((s) => s + clamp(Math.round(100 - (ms - 150) / 5), 0, 100))
    setStage('result')
  }

  const color = stage === 'go' ? '#22c55e' : stage === 'early' ? '#f97316' : stage === 'wait' ? '#dc2626' : `hsl(${spec.hue} 50% 30%)`
  const label =
    stage === 'wait' ? 'Wait for green…' : stage === 'go' ? 'TAP!' : stage === 'early' ? 'Too soon! 0 points' : `${lastMs} ms`

  return (
    <Frame spec={spec} hud={{ score: total, note: `Round ${round}/${REACTION_ROUNDS}` }}>
      <button
        type="button"
        onPointerDown={hit}
        className="flex aspect-square w-full max-w-xs items-center justify-center rounded-3xl text-3xl font-black shadow-2xl"
        style={{ background: color }}
      >
        {label}
      </button>
    </Frame>
  )
}

// ---------- button mash ----------

export function MashGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x3a5)
  const seconds = 10 + Math.floor(spec.size * 6)
  const moving = spec.density > 1.2
  const [count, setCount] = useState(0)
  const [pos, setPos] = useState({ x: 50, y: 50 })
  const left = useCountdown(seconds, () => end(count))

  function mash() {
    setCount((c) => c + 1)
    if (moving) setPos({ x: 20 + rng() * 60, y: 20 + rng() * 60 })
  }

  return (
    <Frame spec={spec} hud={{ score: count, time: left }}>
      <div className="relative h-full min-h-[300px] w-full">
        <button
          type="button"
          onPointerDown={mash}
          className="absolute flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-5xl shadow-2xl transition-[left,top] duration-100 active:scale-90"
          style={{ left: `${pos.x}%`, top: `${pos.y}%`, background: `hsl(${spec.hue} 85% 55%)` }}
        >
          {spec.emoji}
        </button>
      </div>
    </Frame>
  )
}

// ---------- color clash (Stroop) ----------

const INKS = [
  { name: 'RED', css: '#ef4444' },
  { name: 'BLUE', css: '#3b82f6' },
  { name: 'GREEN', css: '#22c55e' },
  { name: 'YELLOW', css: '#eab308' },
  { name: 'PURPLE', css: '#a855f7' },
  { name: 'ORANGE', css: '#f97316' },
]

function makeStroop(rng: Rng) {
  const word = pick(rng, INKS)
  const match = rng() < 0.5
  const ink = match ? word : pick(rng, INKS.filter((i) => i !== word))
  return { word: word.name, ink: ink.css, match }
}

export function StroopGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x5700)
  const [q, setQ] = useState(() => makeStroop(rng))
  const [score, setScore] = useState(0)
  const [msg, setMsg] = useState<{ text: string; tone: 'good' | 'bad' }>({ text: '', tone: 'good' })
  const left = useCountdown(spec.duration, () => end(score))

  function answer(yes: boolean) {
    if (yes === q.match) {
      setScore((s) => s + 1)
      setMsg({ text: 'Correct!', tone: 'good' })
    } else {
      setScore((s) => Math.max(0, s - 1))
      setMsg({ text: 'Wrong! −1', tone: 'bad' })
    }
    setQ(makeStroop(rng))
  }

  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <p className="text-sm text-white/70">Does the word match its ink color?</p>
      <p className="rounded-2xl bg-white px-6 py-4 text-5xl font-black" style={{ color: q.ink }}>
        {q.word}
      </p>
      <div className="flex gap-4">
        <Btn spec={spec} onClick={() => answer(true)} className="w-28 text-xl" hueShift={120}>
          YES
        </Btn>
        <Btn spec={spec} onClick={() => answer(false)} className="w-28 text-xl" hueShift={0}>
          NO
        </Btn>
      </div>
      <Flash text={msg.text} tone={msg.tone} />
    </Frame>
  )
}

// ---------- typing ----------

export function TypingGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x7e9)
  const [word, setWord] = useState(() => pick(rng, WORDS))
  const [next, setNext] = useState(() => pick(rng, WORDS))
  const [value, setValue] = useState('')
  const [score, setScore] = useState(0)
  const left = useCountdown(spec.duration, () => end(score))

  function change(v: string) {
    if (v.trim().toLowerCase() === word) {
      setScore((s) => s + 1)
      setWord(next)
      setNext(pick(rng, WORDS))
      setValue('')
    } else setValue(v)
  }

  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <p className="text-5xl font-black tracking-wide">
        {word.split('').map((ch, i) => (
          <span key={i} className={value[i] === undefined ? '' : value[i].toLowerCase() === ch ? 'text-green-300' : 'text-red-400'}>
            {ch}
          </span>
        ))}
      </p>
      <p className="text-sm text-white/50">next: {next}</p>
      <input
        autoFocus
        value={value}
        onChange={(e) => change(e.target.value)}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="w-full max-w-xs rounded-xl bg-white/10 px-4 py-3 text-center text-2xl text-white outline-none ring-2 ring-white/20 focus:ring-white/60"
        placeholder="type here"
      />
    </Frame>
  )
}

// ---------- word scramble ----------

function scrambled(rng: Rng, word: string) {
  for (let tries = 0; tries < 10; tries++) {
    const s = shuffle(rng, word.split(''))
    if (s.join('') !== word) return s
  }
  return word.split('').reverse()
}

export function ScrambleGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x5c4)
  const [word, setWord] = useState(() => pick(rng, WORDS))
  const [tiles, setTiles] = useState(() => scrambled(rng, word))
  const [picked, setPicked] = useState<number[]>([])
  const [score, setScore] = useState(0)
  const [msg, setMsg] = useState<{ text: string; tone: 'good' | 'bad' | 'info' }>({ text: '', tone: 'info' })
  const left = useCountdown(spec.duration + 20, () => end(score))

  function nextWord(text: string, tone: 'good' | 'bad' | 'info') {
    const w = pick(rng, WORDS)
    setWord(w)
    setTiles(scrambled(rng, w))
    setPicked([])
    setMsg({ text, tone })
  }

  function tap(i: number) {
    if (picked.includes(i)) return
    const p = [...picked, i]
    if (p.length < word.length) return setPicked(p)
    const guess = p.map((j) => tiles[j]).join('')
    if (guess === word) {
      setScore((s) => s + 1)
      nextWord(`Yes! “${word}”`, 'good')
    } else {
      setPicked([])
      setMsg({ text: 'Not quite — try again', tone: 'bad' })
    }
  }

  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <p className="flex min-h-[48px] gap-1 text-4xl font-black uppercase">
        {picked.map((j, i) => (
          <span key={i}>{tiles[j]}</span>
        ))}
        {picked.length === 0 && <span className="text-white/30">?</span>}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {tiles.map((ch, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            disabled={picked.includes(i)}
            className="h-12 w-12 rounded-xl text-2xl font-black uppercase shadow-lg disabled:opacity-25"
            style={{ background: `hsl(${spec.hue} 70% 45%)` }}
          >
            {ch}
          </button>
        ))}
      </div>
      <div className="flex gap-3">
        <Btn spec={spec} onClick={() => setPicked([])} hueShift={200}>
          Clear
        </Btn>
        <Btn spec={spec} onClick={() => nextWord(`Skipped “${word}”`, 'info')} hueShift={40}>
          Skip
        </Btn>
      </div>
      <Flash text={msg.text} tone={msg.tone} />
    </Frame>
  )
}

// ---------- rock paper scissors ----------

const RPS = ['✊', '✋', '✌️'] as const
const RPS_ROUNDS = 10
const beats = (a: number, b: number) => (a - b + 3) % 3 === 1

export function RpsGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x4b5)
  // The computer has a favorite move it throws half the time — spot the habit to win.
  const [favorite] = useState(() => Math.floor(rng() * 3))
  const [round, setRound] = useState(0)
  const [wins, setWins] = useState(0)
  const [last, setLast] = useState<{ me: number; cpu: number } | null>(null)

  function play(me: number) {
    if (round >= RPS_ROUNDS) return
    const cpu = rng() < 0.5 ? favorite : Math.floor(rng() * 3)
    const won = beats(me, cpu)
    const newWins = wins + (won ? 1 : 0)
    setLast({ me, cpu })
    setWins(newWins)
    setRound(round + 1)
    if (round + 1 >= RPS_ROUNDS) window.setTimeout(() => end(newWins), 1200)
  }

  const outcome = last ? (beats(last.me, last.cpu) ? 'You win!' : last.me === last.cpu ? 'Tie' : 'Computer wins') : ''

  return (
    <Frame spec={spec} hud={{ score: wins, note: `Round ${Math.min(round + 1, RPS_ROUNDS)}/${RPS_ROUNDS}` }}>
      <div className="flex items-center gap-6 text-6xl">
        <span>{last ? RPS[last.me] : '❔'}</span>
        <span className="text-xl text-white/50">vs</span>
        <span>{last ? RPS[last.cpu] : '🤖'}</span>
      </div>
      <Flash text={outcome} tone={outcome === 'You win!' ? 'good' : outcome === 'Tie' ? 'info' : 'bad'} />
      <div className="flex gap-3">
        {RPS.map((r, i) => (
          <button
            key={r}
            type="button"
            onClick={() => play(i)}
            className="h-20 w-20 rounded-2xl text-4xl shadow-lg active:scale-95"
            style={{ background: `hsl(${(spec.hue + i * 40) % 360} 70% 45%)` }}
          >
            {r}
          </button>
        ))}
      </div>
    </Frame>
  )
}

// ---------- higher or lower ----------

export function HigherLowerGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x41)
  const max = 50 + Math.floor(spec.size * 100)
  const [current, setCurrent] = useState(() => randInt(rng, 1, max))
  const [streak, setStreak] = useState(0)
  const [msg, setMsg] = useState('')
  const [over, setOver] = useState(false)

  function guess(higher: boolean) {
    if (over) return
    const next = randInt(rng, 1, max)
    const right = next === current || next > current === higher
    setMsg(`${current} → ${next}`)
    setCurrent(next)
    if (right) setStreak((s) => s + 1)
    else {
      setOver(true)
      window.setTimeout(() => end(streak), 1200)
    }
  }

  return (
    <Frame spec={spec} hud={{ score: streak, note: `1–${max}` }}>
      <p className="text-sm text-white/60">{msg || 'Is the next number higher or lower?'}</p>
      <p className="text-7xl font-black">{current}</p>
      {over ? (
        <Flash text="Wrong! Streak over" tone="bad" />
      ) : (
        <div className="flex gap-4">
          <Btn spec={spec} onClick={() => guess(true)} className="w-32 text-xl" hueShift={120}>
            ⬆ Higher
          </Btn>
          <Btn spec={spec} onClick={() => guess(false)} className="w-32 text-xl">
            ⬇ Lower
          </Btn>
        </div>
      )}
    </Frame>
  )
}

// ---------- odd one out ----------

function makeOdd(rng: Rng, level: number) {
  const side = Math.min(6, 3 + Math.floor(level / 3))
  const hue = Math.floor(rng() * 360)
  const diff = Math.max(4, 26 - level * 2)
  return { side, hue, diff, odd: Math.floor(rng() * side * side), lighter: rng() < 0.5 }
}

export function OddOneGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x0dd)
  const [score, setScore] = useState(0)
  const [q, setQ] = useState(() => makeOdd(rng, 0))
  const [msg, setMsg] = useState('')
  const left = useCountdown(spec.duration, () => end(score))

  function tap(i: number) {
    if (i === q.odd) {
      setScore(score + 1)
      setQ(makeOdd(rng, score + 1))
      setMsg('')
    } else setMsg('Not that one!')
  }

  const base = 50
  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <div className="grid w-full max-w-xs gap-2" style={{ gridTemplateColumns: `repeat(${q.side}, 1fr)` }}>
        {Array.from({ length: q.side * q.side }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            className="aspect-square rounded-lg"
            style={{ background: `hsl(${q.hue} 70% ${i === q.odd ? base + (q.lighter ? q.diff : -q.diff) : base}%)` }}
          />
        ))}
      </div>
      <Flash text={msg} tone="bad" />
    </Frame>
  )
}

// ---------- next number ----------

function makeSequence(rng: Rng, hard: boolean) {
  const kind = Math.floor(rng() * (hard ? 5 : 3))
  let terms: number[] = []
  const a = randInt(rng, 1, 12)
  if (kind === 0) {
    const d = randInt(rng, 2, 11) * (rng() < 0.25 ? -1 : 1)
    terms = Array.from({ length: 5 }, (_, i) => a + d * i)
  } else if (kind === 1) {
    const r = randInt(rng, 2, 3)
    terms = Array.from({ length: 5 }, (_, i) => a * r ** i)
  } else if (kind === 2) {
    const s = randInt(rng, 1, 6)
    terms = Array.from({ length: 5 }, (_, i) => (s + i) ** 2)
  } else if (kind === 3) {
    terms = [a, randInt(rng, 1, 9)]
    while (terms.length < 5) terms.push(terms[terms.length - 1] + terms[terms.length - 2])
  } else {
    const d1 = randInt(rng, 2, 9)
    const d2 = randInt(rng, 1, 5)
    terms = [a]
    for (let i = 1; i < 5; i++) terms.push(terms[i - 1] + (i % 2 ? d1 : -d2))
  }
  const answer = terms[4]
  const choices = new Set([answer])
  while (choices.size < 4) choices.add(answer + randInt(rng, -9, 9))
  return { shown: terms.slice(0, 4), answer, choices: shuffle(rng, [...choices]) }
}

export function SequenceGame({ spec, onEnd }: GameProps) {
  const end = useEnd(onEnd)
  const rng = useRng(spec, 0x5e9)
  const hard = spec.size > 0.4
  const [q, setQ] = useState(() => makeSequence(rng, hard))
  const [score, setScore] = useState(0)
  const [msg, setMsg] = useState<{ text: string; tone: 'good' | 'bad' }>({ text: '', tone: 'good' })
  const left = useCountdown(spec.duration + 15, () => end(score))

  function answer(c: number) {
    if (c === q.answer) {
      setScore((s) => s + 1)
      setMsg({ text: 'Correct!', tone: 'good' })
    } else setMsg({ text: `It was ${q.answer}`, tone: 'bad' })
    setQ(makeSequence(rng, hard))
  }

  return (
    <Frame spec={spec} hud={{ score, time: left }}>
      <p className="text-center text-4xl font-black">{q.shown.join(', ')}, ?</p>
      <div className="grid w-full max-w-xs grid-cols-2 gap-3">
        {q.choices.map((c) => (
          <Btn key={c} spec={spec} onClick={() => answer(c)} className="text-2xl">
            {c}
          </Btn>
        ))}
      </div>
      <Flash text={msg.text} tone={msg.tone} />
    </Frame>
  )
}
