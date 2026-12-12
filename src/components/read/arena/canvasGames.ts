import { clamp, type GameKind } from './core'
import type { Env, Factory, Input } from './CanvasShell'

// ---------- helpers ----------

function bg(env: Env) {
  env.ctx.fillStyle = `hsl(${env.spec.hue} 45% 12%)`
  env.ctx.fillRect(0, 0, env.W, env.H)
}

function redFlash(env: Env, amount: number) {
  if (amount <= 0) return
  env.ctx.fillStyle = `rgba(255,40,40,${amount * 1.6})`
  env.ctx.fillRect(0, 0, env.W, env.H)
}

function glyph(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, size: number) {
  ctx.font = `${size}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(ch, x, y)
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = 'white') {
  ctx.font = `bold ${size}px system-ui, sans-serif`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(s, x, y)
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

const near = (ax: number, ay: number, bx: number, by: number, d: number) =>
  (ax - bx) ** 2 + (ay - by) ** 2 < d * d

/** Horizontal steering: follow the pointer, or arrow keys nudge the pointer target. */
function steer(env: Env, x: number, dt: number, halfWidth: number) {
  const { input } = env
  if (input.keys.has('ArrowLeft')) input.x -= 520 * dt
  if (input.keys.has('ArrowRight')) input.x += 520 * dt
  input.x = clamp(input.x, halfWidth, env.W - halfWidth)
  return x + (input.x - x) * Math.min(1, dt * 14)
}

/** Two-axis steering for free-flying games. */
function steer2(env: Env, p: { x: number; y: number }, dt: number, r: number) {
  const { input } = env
  if (input.keys.has('ArrowLeft')) input.x -= 420 * dt
  if (input.keys.has('ArrowRight')) input.x += 420 * dt
  if (input.keys.has('ArrowUp')) input.y -= 420 * dt
  if (input.keys.has('ArrowDown')) input.y += 420 * dt
  input.x = clamp(input.x, r, env.W - r)
  input.y = clamp(input.y, r + 30, env.H - r)
  p.x += (input.x - p.x) * Math.min(1, dt * 8)
  p.y += (input.y - p.y) * Math.min(1, dt * 8)
}

const actionPressed = (input: Input) =>
  input.taps.length > 0 || input.pressed.some((k) => k === ' ' || k === 'ArrowUp')

// ---------- tap ----------

const tap: Factory = (env) => {
  const { spec, rng } = env
  let targets: { x: number; y: number; r: number; age: number; life: number }[] = []
  let score = 0
  let lives = 3
  let spawnT = 0
  let flash = 0
  return (dt, t) => {
    const { ctx, W, H, input } = env
    if (t >= spec.duration) return env.end(score)
    const ramp = 1 + t / spec.duration
    spawnT -= dt
    if (spawnT <= 0) {
      spawnT = 1 / (spec.density * spec.speed * ramp)
      const r = 26 + rng() * 14
      targets.push({
        x: r + rng() * Math.max(1, W - 2 * r),
        y: r + 40 + rng() * Math.max(1, H - 2 * r - 60),
        r,
        age: 0,
        life: 1.9 / spec.speed / ramp + 0.5,
      })
    }
    for (const p of input.taps) {
      const i = targets.findIndex((o) => near(o.x, o.y, p.x, p.y, o.r + 6))
      if (i >= 0) {
        targets.splice(i, 1)
        score++
      }
    }
    targets = targets.filter((o) => {
      o.age += dt
      if (o.age >= o.life) {
        lives--
        flash = 0.25
        return false
      }
      return true
    })
    if (lives <= 0) return env.end(score)
    flash = Math.max(0, flash - dt)

    bg(env)
    redFlash(env, flash)
    for (const o of targets) {
      disc(ctx, o.x, o.y, o.r, `hsl(${spec.hue} 80% 60% / 0.35)`)
      ctx.beginPath()
      ctx.arc(o.x, o.y, o.r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - o.age / o.life))
      ctx.strokeStyle = `hsl(${spec.hue} 90% 70%)`
      ctx.lineWidth = 4
      ctx.stroke()
      glyph(ctx, spec.emoji, o.x, o.y + 2, o.r * 1.1)
    }
    env.hud({ score, lives, time: spec.duration - t })
  }
}

// ---------- dodge / catch ----------

function fallers(mode: 'dodge' | 'catch'): Factory {
  return (env) => {
    const { spec, rng } = env
    let items: { x: number; y: number; r: number; vy: number; bad: boolean }[] = []
    let px = env.W / 2
    let score = 0
    let lives = 3
    let spawnT = 0
    let flash = 0
    const pr = 22
    return (dt, t) => {
      const { ctx, W, H } = env
      if (t >= spec.duration) return env.end(score)
      const ramp = 1 + t / spec.duration
      spawnT -= dt
      if (spawnT <= 0) {
        spawnT = 0.75 / (spec.density * spec.speed * ramp)
        const r = 16 + rng() * 6
        items.push({
          x: r + rng() * (W - 2 * r),
          y: -r,
          r,
          vy: (140 + rng() * 120) * spec.speed * ramp,
          bad: mode === 'dodge' || rng() < 0.25,
        })
      }
      px = steer(env, px, dt, pr)
      const py = H - 40
      items = items.filter((it) => {
        it.y += it.vy * dt
        if (near(it.x, it.y, px, py, it.r + pr - 4)) {
          if (it.bad) {
            lives--
            flash = 0.25
          } else score++
          return false
        }
        if (it.y - it.r > H) {
          if (mode === 'dodge') score++
          else if (!it.bad) {
            lives--
            flash = 0.25
          }
          return false
        }
        return true
      })
      if (lives <= 0) return env.end(score)
      flash = Math.max(0, flash - dt)

      bg(env)
      redFlash(env, flash)
      for (const it of items) glyph(ctx, it.bad ? spec.hazard : spec.emoji, it.x, it.y, it.r * 1.8)
      disc(ctx, px, py, pr, `hsl(${spec.hue} 85% 60%)`)
      glyph(ctx, mode === 'dodge' ? '🏃' : '🧺', px, py + 2, 26)
      env.hud({ score, lives, time: spec.duration - t })
    }
  }
}

// ---------- snake ----------

const snake: Factory = (env) => {
  const { spec, rng } = env
  const cols = 12 + Math.floor(spec.size * 8)
  const cell = Math.floor(env.W / cols)
  const rows = Math.max(8, Math.floor((env.H - 36) / cell))
  const ox = (env.W - cols * cell) / 2
  const oy = 32 + (env.H - 32 - rows * cell) / 2
  type Pt = { x: number; y: number }
  const body: Pt[] = []
  const sx = Math.floor(cols / 2)
  const sy = Math.floor(rows / 2)
  for (let i = 0; i < 3; i++) body.push({ x: sx - i, y: sy })
  let dir: Pt = { x: 1, y: 0 }
  const queue: Pt[] = []
  let score = 0
  let acc = 0
  const stepTime = 0.15 / spec.speed

  function placeFood(): Pt {
    for (;;) {
      const f = { x: Math.floor(rng() * cols), y: Math.floor(rng() * rows) }
      if (!body.some((b) => b.x === f.x && b.y === f.y)) return f
    }
  }
  let food = placeFood()

  function turn(nx: number, ny: number) {
    const last = queue.length ? queue[queue.length - 1] : dir
    if ((last.x === -nx && last.y === -ny) || (last.x === nx && last.y === ny)) return
    if (queue.length < 3) queue.push({ x: nx, y: ny })
  }

  return (dt) => {
    const { ctx, input } = env
    for (const k of input.pressed) {
      if (k === 'ArrowLeft') turn(-1, 0)
      if (k === 'ArrowRight') turn(1, 0)
      if (k === 'ArrowUp') turn(0, -1)
      if (k === 'ArrowDown') turn(0, 1)
    }
    for (const p of input.taps) {
      // Tap relative to the head: turn toward the side you tapped.
      const last = queue.length ? queue[queue.length - 1] : dir
      const hx = ox + (body[0].x + 0.5) * cell
      const hy = oy + (body[0].y + 0.5) * cell
      if (last.x !== 0) turn(0, p.y < hy ? -1 : 1)
      else turn(p.x < hx ? -1 : 1, 0)
    }
    acc += dt
    while (acc >= stepTime) {
      acc -= stepTime
      if (queue.length) dir = queue.shift()!
      const head = { x: (body[0].x + dir.x + cols) % cols, y: (body[0].y + dir.y + rows) % rows }
      const eating = head.x === food.x && head.y === food.y
      const hitsSelf = body.some((b, i) => (eating || i < body.length - 1) && b.x === head.x && b.y === head.y)
      if (hitsSelf) return env.end(score)
      body.unshift(head)
      if (eating) {
        score++
        food = placeFood()
      } else body.pop()
    }

    bg(env)
    ctx.fillStyle = `hsl(${spec.hue} 40% 18%)`
    ctx.fillRect(ox, oy, cols * cell, rows * cell)
    body.forEach((b, i) => {
      ctx.fillStyle = `hsl(${spec.hue} 80% ${i === 0 ? 70 : 55 - Math.min(20, i)}%)`
      ctx.fillRect(ox + b.x * cell + 1, oy + b.y * cell + 1, cell - 2, cell - 2)
    })
    glyph(ctx, spec.emoji, ox + (food.x + 0.5) * cell, oy + (food.y + 0.5) * cell + 1, cell * 0.85)
    env.hud({ score, note: `Length ${body.length}` })
  }
}

// ---------- pong ----------

const pong: Factory = (env) => {
  const { spec, rng } = env
  const pw = 100 - spec.size * 30
  const ph = 12
  const r = 8
  let px = env.W / 2
  let ax = env.W / 2
  let score = 0
  let lives = 3
  const aiMax = 150 + 130 * spec.density
  function serve(dirY: number) {
    const sp = 260 * spec.speed
    const ang = (rng() - 0.5) * 1.0
    return { x: env.W / 2, y: env.H / 2, vx: Math.sin(ang) * sp, vy: Math.cos(ang) * sp * dirY, sp }
  }
  let ball = serve(1)
  function bounce(paddleX: number, dirY: number) {
    const off = clamp((ball.x - paddleX) / (pw / 2), -1, 1)
    ball.sp *= 1.05
    ball.vx = off * ball.sp * 0.75
    ball.vy = dirY * Math.sqrt(ball.sp ** 2 - ball.vx ** 2)
  }
  return (dt, t) => {
    const { ctx, W, H } = env
    if (t >= spec.duration) return env.end(score)
    px = steer(env, px, dt, pw / 2)
    const aiTarget = ball.vy < 0 ? ball.x : W / 2
    ax = clamp(ax + clamp(aiTarget - ax, -aiMax * dt, aiMax * dt), pw / 2, W - pw / 2)
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (ball.x < r) {
      ball.x = r
      ball.vx = Math.abs(ball.vx)
    }
    if (ball.x > W - r) {
      ball.x = W - r
      ball.vx = -Math.abs(ball.vx)
    }
    const playerTop = H - 34
    const aiBottom = 44 + ph
    if (ball.vy > 0 && ball.y + r >= playerTop && ball.y + r <= playerTop + ph + 14 && Math.abs(ball.x - px) <= pw / 2 + r) {
      bounce(px, -1)
    }
    if (ball.vy < 0 && ball.y - r <= aiBottom && ball.y - r >= aiBottom - ph - 14 && Math.abs(ball.x - ax) <= pw / 2 + r) {
      bounce(ax, 1)
    }
    if (ball.y > H + r) {
      lives--
      if (lives <= 0) return env.end(score)
      ball = serve(-1)
    }
    if (ball.y < -r) {
      score++
      ball = serve(1)
    }

    bg(env)
    ctx.setLineDash([8, 10])
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'
    ctx.beginPath()
    ctx.moveTo(0, H / 2)
    ctx.lineTo(W, H / 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.fillRect(ax - pw / 2, 44, pw, ph)
    ctx.fillStyle = `hsl(${spec.hue} 85% 62%)`
    ctx.fillRect(px - pw / 2, playerTop, pw, ph)
    disc(ctx, ball.x, ball.y, r, 'white')
    env.hud({ score, lives, time: spec.duration - t })
  }
}

// ---------- breakout ----------

const breakout: Factory = (env) => {
  const { spec, rng } = env
  const rowsN = 4 + Math.floor(spec.size * 3)
  const colsN = 7
  const r = 7
  const pw = 95 - spec.size * 25
  const sp = 300 * spec.speed
  let bricks: { x: number; y: number; w: number; h: number; alive: boolean; hue: number }[] = []
  function build() {
    const gap = 4
    const bw = (env.W - gap * (colsN + 1)) / colsN
    bricks = []
    for (let row = 0; row < rowsN; row++)
      for (let c = 0; c < colsN; c++)
        bricks.push({ x: gap + c * (bw + gap), y: 44 + row * 20, w: bw, h: 16, alive: true, hue: (spec.hue + row * 28) % 360 })
  }
  build()
  let px = env.W / 2
  let stuck = true
  const ball = { x: px, y: 0, vx: 0, vy: 0 }
  let score = 0
  let lives = 3
  return (dt, t) => {
    const { ctx, W, H, input } = env
    if (t >= spec.duration * 3) return env.end(score)
    px = steer(env, px, dt, pw / 2)
    const paddleY = H - 34
    if (stuck) {
      ball.x = px
      ball.y = paddleY - r - 1
      if (actionPressed(input)) {
        stuck = false
        const ang = (rng() - 0.5) * 0.9
        ball.vx = Math.sin(ang) * sp
        ball.vy = -Math.cos(ang) * sp
      }
    } else {
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
      if (ball.x < r) {
        ball.x = r
        ball.vx = Math.abs(ball.vx)
      }
      if (ball.x > W - r) {
        ball.x = W - r
        ball.vx = -Math.abs(ball.vx)
      }
      if (ball.y < 32 + r) {
        ball.y = 32 + r
        ball.vy = Math.abs(ball.vy)
      }
      if (ball.vy > 0 && ball.y + r >= paddleY && ball.y + r <= paddleY + 22 && Math.abs(ball.x - px) <= pw / 2 + r) {
        const off = clamp((ball.x - px) / (pw / 2), -1, 1)
        ball.vx = off * sp * 0.75
        ball.vy = -Math.sqrt(sp ** 2 - ball.vx ** 2)
      }
      for (const b of bricks) {
        if (!b.alive) continue
        if (ball.x + r < b.x || ball.x - r > b.x + b.w || ball.y + r < b.y || ball.y - r > b.y + b.h) continue
        b.alive = false
        score++
        const overlapX = Math.min(ball.x + r - b.x, b.x + b.w - (ball.x - r))
        const overlapY = Math.min(ball.y + r - b.y, b.y + b.h - (ball.y - r))
        if (overlapX < overlapY) ball.vx = -ball.vx
        else ball.vy = -ball.vy
        break
      }
      if (bricks.every((b) => !b.alive)) {
        score += 5
        build()
        stuck = true
      }
      if (ball.y > H + r) {
        lives--
        if (lives <= 0) return env.end(score)
        stuck = true
      }
    }

    bg(env)
    for (const b of bricks) {
      if (!b.alive) continue
      ctx.fillStyle = `hsl(${b.hue} 75% 58%)`
      ctx.fillRect(b.x, b.y, b.w, b.h)
    }
    ctx.fillStyle = `hsl(${spec.hue} 85% 65%)`
    ctx.fillRect(px - pw / 2, paddleY, pw, 12)
    disc(ctx, ball.x, ball.y, r, 'white')
    if (stuck) text(ctx, 'Tap to launch', W / 2, H / 2 + 40, 16, 'rgba(255,255,255,0.7)')
    env.hud({ score, lives })
  }
}

// ---------- flappy ----------

const flappy: Factory = (env) => {
  const { spec, rng } = env
  const r = 16
  const pipeW = 58
  const speed = 150 * spec.speed
  const spacing = 240
  const bird = { x: env.W * 0.28, y: env.H / 2, vy: 0 }
  let pipes: { x: number; gapY: number; passed: boolean }[] = []
  let started = false
  let score = 0
  let wobble = 0
  return (dt) => {
    const { ctx, W, H, input } = env
    const gap = clamp(H * 0.32 - spec.size * 50, 135, 260)
    if (actionPressed(input)) {
      started = true
      bird.vy = -340
    }
    if (!started) {
      wobble += dt
      bird.y = H / 2 + Math.sin(wobble * 4) * 8
    } else {
      bird.vy += 1050 * dt
      bird.y += bird.vy * dt
      const last = pipes[pipes.length - 1]
      if (!last || last.x < W - spacing) {
        pipes.push({ x: W + 30, gapY: 70 + gap / 2 + rng() * Math.max(1, H - 110 - gap), passed: false })
      }
      for (const p of pipes) {
        p.x -= speed * dt
        if (!p.passed && p.x + pipeW < bird.x - r) {
          p.passed = true
          score++
        }
        const overlapsX = bird.x + r > p.x && bird.x - r < p.x + pipeW
        const outsideGap = bird.y - r < p.gapY - gap / 2 || bird.y + r > p.gapY + gap / 2
        if (overlapsX && outsideGap) return env.end(score)
      }
      pipes = pipes.filter((p) => p.x + pipeW > -10)
      if (bird.y + r > H || bird.y - r < 0) return env.end(score)
    }

    bg(env)
    for (const p of pipes) {
      ctx.fillStyle = `hsl(${(spec.hue + 120) % 360} 55% 45%)`
      ctx.fillRect(p.x, 0, pipeW, p.gapY - gap / 2)
      ctx.fillRect(p.x, p.gapY + gap / 2, pipeW, H - (p.gapY + gap / 2))
    }
    ctx.save()
    ctx.translate(bird.x, bird.y)
    ctx.rotate(clamp(bird.vy / 900, -0.5, 0.8))
    glyph(ctx, spec.emoji, 0, 0, r * 2.2)
    ctx.restore()
    if (!started) text(ctx, 'Tap to flap', W / 2, H / 2 + 60, 18, 'rgba(255,255,255,0.8)')
    env.hud({ score })
  }
}

// ---------- shooter ----------

const shooter: Factory = (env) => {
  const { spec, rng } = env
  let px = env.W / 2
  let bullets: { x: number; y: number }[] = []
  let enemies: { x: number; y: number; vy: number; phase: number; r: number }[] = []
  let fireT = 0
  let spawnT = 0
  let score = 0
  let lives = 3
  let flash = 0
  return (dt, t) => {
    const { ctx, W, H } = env
    if (t >= spec.duration) return env.end(score)
    const ramp = 1 + t / spec.duration
    px = steer(env, px, dt, 20)
    const py = H - 44
    fireT -= dt
    if (fireT <= 0) {
      fireT = 0.22
      bullets.push({ x: px, y: py - 20 })
    }
    spawnT -= dt
    if (spawnT <= 0) {
      spawnT = 0.9 / (spec.density * ramp)
      enemies.push({ x: 24 + rng() * (W - 48), y: 20, vy: (55 + rng() * 50) * spec.speed * ramp, phase: rng() * 6, r: 16 })
    }
    bullets = bullets.filter((b) => (b.y -= 520 * dt) > 20)
    enemies = enemies.filter((e) => {
      e.y += e.vy * dt
      e.phase += dt * 2
      e.x = clamp(e.x + Math.sin(e.phase) * 40 * dt, e.r, W - e.r)
      const bi = bullets.findIndex((b) => near(b.x, b.y, e.x, e.y, e.r + 4))
      if (bi >= 0) {
        bullets.splice(bi, 1)
        score++
        return false
      }
      if (e.y > H - 20 || near(e.x, e.y, px, py, e.r + 16)) {
        lives--
        flash = 0.25
        return false
      }
      return true
    })
    if (lives <= 0) return env.end(score)
    flash = Math.max(0, flash - dt)

    bg(env)
    redFlash(env, flash)
    ctx.fillStyle = `hsl(${spec.hue} 90% 70%)`
    for (const b of bullets) ctx.fillRect(b.x - 2, b.y - 8, 4, 12)
    for (const e of enemies) glyph(ctx, spec.hazard, e.x, e.y, e.r * 2)
    glyph(ctx, '🚀', px, py, 32)
    env.hud({ score, lives, time: spec.duration - t })
  }
}

// ---------- runner ----------

const runner: Factory = (env) => {
  const { spec, rng } = env
  const size = 30
  const player = { x: env.W * 0.2, y: 0, vy: 0 }
  let obstacles: { x: number; w: number; h: number; passed: boolean }[] = []
  let coins: { x: number; y: number }[] = []
  let spawnT = 1
  let score = 0
  let lives = 3
  let invuln = 0
  const limit = spec.duration * 1.5
  return (dt, t) => {
    const { ctx, W, H, input } = env
    if (t >= limit) return env.end(score)
    const ground = H - 60
    const onGround = player.y >= 0
    if (onGround && actionPressed(input)) player.vy = -620
    player.vy += 1700 * dt
    player.y = Math.min(0, player.y + player.vy * dt)
    if (player.y === 0) player.vy = 0
    const speed = (250 + t * 6) * spec.speed
    spawnT -= dt
    if (spawnT <= 0) {
      spawnT = (0.8 + rng() * 1.0) / spec.density
      obstacles.push({ x: W + 20, w: 26, h: 26 + rng() * 18, passed: false })
      if (rng() < 0.5) coins.push({ x: W + 140, y: ground - 90 - rng() * 50 })
    }
    const py = ground + player.y - size / 2
    for (const o of obstacles) {
      o.x -= speed * dt
      if (!o.passed && o.x + o.w < player.x - size / 2) {
        o.passed = true
        score++
      }
      const hitX = player.x + size / 2 - 6 > o.x && player.x - size / 2 + 6 < o.x + o.w
      const hitY = py + size / 2 - 4 > ground - o.h
      if (hitX && hitY && invuln <= 0) {
        lives--
        invuln = 1.2
        if (lives <= 0) return env.end(score)
      }
    }
    coins = coins.filter((c) => {
      c.x -= speed * dt
      if (near(c.x, c.y, player.x, py, 28)) {
        score += 3
        return false
      }
      return c.x > -20
    })
    obstacles = obstacles.filter((o) => o.x + o.w > -10)
    invuln = Math.max(0, invuln - dt)

    bg(env)
    ctx.fillStyle = `hsl(${spec.hue} 35% 28%)`
    ctx.fillRect(0, ground, W, H - ground)
    for (const o of obstacles) glyph(ctx, spec.hazard, o.x + o.w / 2, ground - o.h / 2, o.h)
    for (const c of coins) glyph(ctx, spec.emoji, c.x, c.y, 24)
    if (invuln <= 0 || Math.floor(invuln * 10) % 2 === 0) glyph(ctx, '🏃', player.x, py, size)
    env.hud({ score, lives, time: limit - t })
  }
}

// ---------- stacker ----------

const stacker: Factory = (env) => {
  const { spec } = env
  const layerH = 22
  const baseW = env.W * (0.6 - spec.size * 0.2)
  const stack: { x: number; w: number }[] = [{ x: (env.W - baseW) / 2, w: baseW }]
  let moving = { x: 0, w: baseW, dir: 1 }
  let score = 0
  let cam = 0
  return (dt) => {
    const { ctx, W, H, input } = env
    const speed = 170 * spec.speed * (1 + stack.length * 0.04)
    moving.x += moving.dir * speed * dt
    if (moving.x < 0) {
      moving.x = 0
      moving.dir = 1
    }
    if (moving.x + moving.w > W) {
      moving.x = W - moving.w
      moving.dir = -1
    }
    if (actionPressed(input)) {
      const top = stack[stack.length - 1]
      const left = Math.max(moving.x, top.x)
      const right = Math.min(moving.x + moving.w, top.x + top.w)
      if (right <= left) return env.end(score)
      stack.push({ x: left, w: right - left })
      score++
      const fromLeft = stack.length % 2 === 0
      moving = { x: fromLeft ? 0 : W - (right - left), w: right - left, dir: fromLeft ? 1 : -1 }
    }
    const targetCam = Math.max(0, (stack.length + 1) * layerH - H * 0.55)
    cam += (targetCam - cam) * Math.min(1, dt * 6)

    bg(env)
    const yOf = (i: number) => H - 30 - (i + 1) * layerH + cam
    stack.forEach((s, i) => {
      ctx.fillStyle = `hsl(${(spec.hue + i * 9) % 360} 75% 58%)`
      ctx.fillRect(s.x, yOf(i), s.w, layerH - 2)
    })
    ctx.fillStyle = `hsl(${(spec.hue + stack.length * 9) % 360} 85% 68%)`
    ctx.fillRect(moving.x, yOf(stack.length), moving.w, layerH - 2)
    env.hud({ score, note: 'Tap to drop' })
  }
}

// ---------- balloon ----------

const balloon: Factory = (env) => {
  const { spec, rng } = env
  let balloons: { x: number; y: number; r: number; vy: number; bad: boolean; hue: number; phase: number }[] = []
  let spawnT = 0
  let score = 0
  let lives = 3
  let flash = 0
  return (dt, t) => {
    const { ctx, W, H, input } = env
    if (t >= spec.duration) return env.end(score)
    const ramp = 1 + t / spec.duration
    spawnT -= dt
    if (spawnT <= 0) {
      spawnT = 0.6 / (spec.density * ramp)
      const r = 20 + rng() * 10
      balloons.push({
        x: r + rng() * (W - 2 * r),
        y: H + r,
        r,
        vy: (70 + rng() * 60) * spec.speed * ramp,
        bad: rng() < 0.2,
        hue: Math.floor(rng() * 360),
        phase: rng() * 6,
      })
    }
    for (const p of input.taps) {
      const i = balloons.findIndex((b) => near(b.x, b.y, p.x, p.y, b.r + 8))
      if (i < 0) continue
      if (balloons[i].bad) {
        lives--
        flash = 0.25
      } else score++
      balloons.splice(i, 1)
    }
    balloons = balloons.filter((b) => {
      b.y -= b.vy * dt
      b.phase += dt * 2
      b.x += Math.sin(b.phase) * 20 * dt
      if (b.y < -b.r * 2) {
        if (!b.bad) {
          lives--
          flash = 0.2
        }
        return false
      }
      return true
    })
    if (lives <= 0) return env.end(score)
    flash = Math.max(0, flash - dt)

    bg(env)
    redFlash(env, flash)
    for (const b of balloons) {
      if (b.bad) {
        glyph(ctx, spec.hazard, b.x, b.y, b.r * 1.8)
        continue
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(b.x, b.y + b.r)
      ctx.lineTo(b.x + Math.sin(b.phase) * 5, b.y + b.r * 2.4)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(b.x, b.y, b.r * 0.85, b.r, 0, 0, Math.PI * 2)
      ctx.fillStyle = `hsl(${b.hue} 80% 60%)`
      ctx.fill()
    }
    env.hud({ score, lives, time: spec.duration - t })
  }
}

// ---------- asteroids ----------

const asteroids: Factory = (env) => {
  const { spec, rng } = env
  const ship = { x: env.W / 2, y: env.H * 0.7 }
  env.input.y = ship.y
  let rocks: { x: number; y: number; vx: number; vy: number; r: number; spin: number }[] = []
  let stars: { x: number; y: number }[] = []
  let spawnT = 0
  let starT = 2
  let score = 0
  let lives = 3
  let invuln = 0
  let survived = 0
  return (dt, t) => {
    const { ctx, W, H } = env
    if (t >= spec.duration) return env.end(score)
    steer2(env, ship, dt, 16)
    const ramp = 1 + t / spec.duration
    spawnT -= dt
    if (spawnT <= 0) {
      spawnT = 0.7 / (spec.density * ramp)
      const side = Math.floor(rng() * 4)
      const sp = (90 + rng() * 90) * spec.speed * ramp
      const r = 14 + rng() * 16
      const x = side === 0 ? -r : side === 1 ? W + r : rng() * W
      const y = side === 2 ? -r : side === 3 ? H + r : 40 + rng() * (H - 40)
      const ang = Math.atan2(ship.y - y, ship.x - x) + (rng() - 0.5) * 0.9
      rocks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r, spin: 0 })
    }
    starT -= dt
    if (starT <= 0) {
      starT = 2.5
      stars.push({ x: 30 + rng() * (W - 60), y: 60 + rng() * (H - 100) })
    }
    rocks = rocks.filter((rk) => {
      rk.x += rk.vx * dt
      rk.y += rk.vy * dt
      rk.spin += dt
      if (invuln <= 0 && near(rk.x, rk.y, ship.x, ship.y, rk.r + 12)) {
        lives--
        invuln = 1.2
        return false
      }
      return rk.x > -60 && rk.x < W + 60 && rk.y > -60 && rk.y < H + 60
    })
    if (lives <= 0) return env.end(score)
    stars = stars.filter((s) => {
      if (near(s.x, s.y, ship.x, ship.y, 26)) {
        score += 5
        return false
      }
      return true
    })
    survived += dt
    if (survived >= 1) {
      survived -= 1
      score++
    }
    invuln = Math.max(0, invuln - dt)

    bg(env)
    for (const s of stars) glyph(ctx, spec.emoji, s.x, s.y, 24)
    for (const rk of rocks) {
      ctx.save()
      ctx.translate(rk.x, rk.y)
      ctx.rotate(rk.spin)
      glyph(ctx, '🪨', 0, 0, rk.r * 2)
      ctx.restore()
    }
    if (invuln <= 0 || Math.floor(invuln * 10) % 2 === 0) glyph(ctx, '🛸', ship.x, ship.y, 30)
    env.hud({ score, lives, time: spec.duration - t })
  }
}

export const CANVAS_GAMES: Partial<Record<GameKind, Factory>> = {
  tap,
  dodge: fallers('dodge'),
  catch: fallers('catch'),
  snake,
  pong,
  breakout,
  flappy,
  shooter,
  runner,
  stacker,
  balloon,
  asteroids,
}
