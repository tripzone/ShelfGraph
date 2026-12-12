/**
 * Shared core for the secret 5-5-1-1 game arena. Every one of the 10^58 − 1 game numbers
 * deterministically seeds a GameSpec — its kind, name, colors, emoji and difficulty knobs — so
 * game #N is always the same game.
 */

/** 9,999,…,999 — fifty-eight nines. */
export const TOTAL_GAMES = 10n ** 58n - 1n

export const GAME_KINDS = [
  // real-time canvas games
  'tap', 'dodge', 'catch', 'snake', 'pong', 'breakout', 'flappy', 'shooter', 'runner', 'stacker',
  'balloon', 'asteroids',
  // DOM games
  'memory', 'whack', 'math', 'reaction', 'scramble', 'tictactoe', 'pairs', 'rps', 'higherlower',
  'stroop', 'typing', 'schulte', 'mash', 'lightsout', 'minesweeper', 'oddone', 'sequence',
  'connect4', 'slide',
] as const
export type GameKind = (typeof GAME_KINDS)[number]

export interface KindInfo {
  icon: string
  label: string
  howto: string
  suffixes: readonly string[]
}

export const KIND_INFO: Record<GameKind, KindInfo> = {
  tap: { icon: '👆', label: 'Tap', howto: 'Tap the targets before they vanish.', suffixes: ['Frenzy', 'Blitz', 'Poppers', 'Clicker'] },
  dodge: { icon: '🏃', label: 'Dodge', howto: 'Move left and right to dodge the falling hazards.', suffixes: ['Escape', 'Dodge', 'Panic', 'Gauntlet'] },
  catch: { icon: '🧺', label: 'Catch', howto: 'Catch the good stuff, avoid the hazards.', suffixes: ['Catcher', 'Harvest', 'Grab', 'Rain'] },
  snake: { icon: '🐍', label: 'Snake', howto: 'Arrow keys or tap a side to turn. Eat, grow, don’t bite yourself.', suffixes: ['Snake', 'Slither', 'Noodle Trail', 'Serpent'] },
  pong: { icon: '🏓', label: 'Pong', howto: 'Move your paddle at the bottom. Get the ball past the computer.', suffixes: ['Pong', 'Rally', 'Paddle Duel', 'Volley'] },
  breakout: { icon: '🧱', label: 'Brick Breaker', howto: 'Bounce the ball with your paddle and smash every brick.', suffixes: ['Breakout', 'Brick Smash', 'Wall Wrecker', 'Demolition'] },
  flappy: { icon: '🐦', label: 'Flappy', howto: 'Tap (or Space) to flap through the gaps.', suffixes: ['Flap', 'Flight', 'Glide', 'Wings'] },
  shooter: { icon: '🚀', label: 'Shooter', howto: 'Move your ship; it fires on its own. Blast everything.', suffixes: ['Invaders', 'Blaster', 'Space Siege', 'Starfighter'] },
  runner: { icon: '🦘', label: 'Runner', howto: 'Tap (or Space) to jump over obstacles.', suffixes: ['Dash', 'Sprint', 'Hop', 'Marathon'] },
  stacker: { icon: '🏗️', label: 'Stacker', howto: 'Tap to drop the sliding block. Stack as high as you can.', suffixes: ['Tower', 'Stack', 'Skyscraper', 'Pile-Up'] },
  balloon: { icon: '🎈', label: 'Balloon Pop', howto: 'Pop the rising balloons. Leave the hazards alone.', suffixes: ['Pop', 'Balloon Party', 'Float', 'Pop-a-thon'] },
  asteroids: { icon: '☄️', label: 'Asteroid Field', howto: 'Steer your ship with your finger. Survive the asteroid field.', suffixes: ['Asteroids', 'Meteor Run', 'Orbit', 'Drift'] },
  memory: { icon: '🧠', label: 'Memory', howto: 'Watch the pattern, then repeat it.', suffixes: ['Recall', 'Echo', 'Pattern', 'Mind Meld'] },
  whack: { icon: '🔨', label: 'Whack-a-Mole', howto: 'Whack them as they pop up. Don’t whack the hazards.', suffixes: ['Whack', 'Bonk', 'Mole Mayhem', 'Smackdown'] },
  math: { icon: '🔢', label: 'Quick Math', howto: 'Pick the right answer, fast.', suffixes: ['Math', 'Calculator', 'Brain Burn', 'Numbers'] },
  reaction: { icon: '⚡', label: 'Reaction', howto: 'Tap the moment it turns green. Not before!', suffixes: ['Reflex', 'Quickdraw', 'Reaction', 'Twitch'] },
  scramble: { icon: '🔤', label: 'Word Scramble', howto: 'Tap the letters in order to unscramble the word.', suffixes: ['Scramble', 'Anagram', 'Jumble', 'Word Mix'] },
  tictactoe: { icon: '⭕', label: 'Tic-Tac-Toe', howto: 'Beat the computer at tic-tac-toe. 5 games.', suffixes: ['Tic-Tac-Toe', 'X’s & O’s', 'Grid Wars', 'Three in a Row'] },
  pairs: { icon: '🃏', label: 'Pairs', howto: 'Flip cards two at a time and find every pair.', suffixes: ['Pairs', 'Match-Up', 'Concentration', 'Twins'] },
  rps: { icon: '✊', label: 'Rock Paper Scissors', howto: '10 rounds of rock-paper-scissors. The computer has habits…', suffixes: ['Showdown', 'Throwdown', 'RPS Duel', 'Hand Battle'] },
  higherlower: { icon: '📈', label: 'Higher or Lower', howto: 'Will the next number be higher or lower? Keep the streak alive.', suffixes: ['Higher Lower', 'Hunch', 'Over-Under', 'Gamble'] },
  stroop: { icon: '🎨', label: 'Color Clash', howto: 'Does the word match its ink color? Answer fast.', suffixes: ['Color Clash', 'Ink Trap', 'Mind Bender', 'Stroop'] },
  typing: { icon: '⌨️', label: 'Typing', howto: 'Type each word as fast as you can.', suffixes: ['Typer', 'Keyboard Rush', 'Speed Type', 'Word Race'] },
  schulte: { icon: '🔟', label: 'Number Hunt', howto: 'Tap the numbers in order, starting at 1.', suffixes: ['Number Hunt', 'Count-Up', 'Seek', 'Order'] },
  mash: { icon: '👊', label: 'Button Mash', howto: 'Tap the button as many times as you can.', suffixes: ['Mash', 'Tapocalypse', 'Button Smash', 'Pummel'] },
  lightsout: { icon: '💡', label: 'Lights Out', howto: 'Tapping a light flips it and its neighbors. Turn them all off.', suffixes: ['Lights Out', 'Blackout', 'Switchboard', 'Flicker'] },
  minesweeper: { icon: '💥', label: 'Minesweeper', howto: 'Reveal every safe square. Use flag mode to mark mines.', suffixes: ['Minesweeper', 'Minefield', 'Sweeper', 'Defuser'] },
  oddone: { icon: '🔍', label: 'Odd One Out', howto: 'Find the one that’s different.', suffixes: ['Odd One Out', 'Spotter', 'Eagle Eye', 'Impostor'] },
  sequence: { icon: '➕', label: 'Next Number', howto: 'What comes next in the sequence?', suffixes: ['Sequence', 'Patterns', 'Series', 'Puzzler'] },
  connect4: { icon: '🔴', label: 'Four in a Row', howto: 'Drop discs to get four in a row before the computer. 3 games.', suffixes: ['Four in a Row', 'Drop Zone', 'Connect', 'Disc Duel'] },
  slide: { icon: '🧩', label: 'Slide Puzzle', howto: 'Slide the tiles into order, 1 to 8.', suffixes: ['Slider', 'Tile Shuffle', 'Puzzle Box', 'Slide'] },
}

export interface GameSpec {
  id: bigint
  name: string
  kind: GameKind
  hue: number
  emoji: string
  hazard: string
  /** ~0.75–1.85: how fast things move. */
  speed: number
  /** ~0.7–1.6: how many things spawn. */
  density: number
  /** Round length in seconds, 20–40. */
  duration: number
  /** 0–1: a generic "bigger / harder board" knob each game interprets its own way. */
  size: number
}

export interface Result {
  score: number
}

export interface GameProps {
  spec: GameSpec
  onEnd: (r: Result) => void
}

// ---------- deterministic randomness ----------

export function seedFromId(id: bigint): number {
  // FNV-1a over the decimal digits — cheap and well spread for a 32-bit seed.
  let h = 0x811c9dc5
  for (const ch of id.toString()) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rng = () => number

/** A game's own RNG stream, separate from the one that built its spec. */
export const gameRng = (spec: GameSpec, salt: number): Rng => mulberry32(seedFromId(spec.id) ^ salt)

export function randomGameId(): bigint {
  // 256 random bits comfortably covers the ~193 bits of TOTAL_GAMES with negligible modulo bias.
  let big = 0n
  for (const w of crypto.getRandomValues(new Uint32Array(8))) big = (big << 32n) | BigInt(w)
  return big % TOTAL_GAMES
}

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]
export const randInt = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1))
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const ADJECTIVES = [
  'Turbo', 'Cosmic', 'Sneaky', 'Mega', 'Wobbly', 'Neon', 'Haunted', 'Galactic', 'Spicy', 'Tiny',
  'Furious', 'Glitchy', 'Royal', 'Sleepy', 'Hyper', 'Frozen', 'Electric', 'Jumbo', 'Midnight',
  'Bouncy', 'Rusty', 'Golden', 'Chaotic', 'Silent', 'Atomic', 'Lucky', 'Feral', 'Pixel',
] as const
const NOUNS = [
  'Pickle', 'Bookworm', 'Penguin', 'Comet', 'Waffle', 'Dragon', 'Library', 'Taco', 'Robot',
  'Wizard', 'Octopus', 'Llama', 'Meteor', 'Goblin', 'Donut', 'Panda', 'Ninja', 'Cactus',
  'Narwhal', 'Volcano', 'Pancake', 'Yeti', 'Gremlin', 'Shark', 'Moose', 'Noodle',
] as const
export const EMOJI = ['📚', '🍕', '⭐', '🍩', '🐸', '👾', '🦄', '🍉', '💎', '🎈', '🌮', '🐙', '🚀', '🍪', '🦆', '🍄'] as const
const HAZARDS = ['💣', '☄️', '🌵', '🔥', '⚡', '🧨', '🦂', '💀'] as const

export function specFor(id: bigint): GameSpec {
  const rng = mulberry32(seedFromId(id))
  const kind = pick(rng, GAME_KINDS)
  return {
    id,
    kind,
    name: `${pick(rng, ADJECTIVES)} ${pick(rng, NOUNS)} ${pick(rng, KIND_INFO[kind].suffixes)}`,
    hue: Math.floor(rng() * 360),
    emoji: pick(rng, EMOJI),
    hazard: pick(rng, HAZARDS),
    speed: 0.75 + rng() * 1.1,
    density: 0.7 + rng() * 0.9,
    duration: 20 + Math.floor(rng() * 21),
    size: rng(),
  }
}
