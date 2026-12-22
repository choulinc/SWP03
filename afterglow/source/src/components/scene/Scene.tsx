import { useEffect, useMemo, useRef, useState } from 'react'
import { StarsBackground } from '@/components/animate-ui/components/backgrounds/stars'
import type { Clouds } from '@/lib/forecast'
import { type Palette, skyPalette } from '@/lib/sky'
import { sunPosition } from '@/lib/sun'

export type Person = { uid: string; mine: boolean }

type Props = {
  when: Date
  sunsetAt: Date
  clouds: Clouds | null
  vivid: number // 0–1
  people: Person[]
  reduced: boolean
  className?: string
}

// 畫面比例：海平線在 70%，海堤頂在 90%
const HORIZON = 0.7
const WALL = 0.9
const FOV = 110

const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0
  return h
}
const rng = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

type Blob = { x: number; y: number; w: number; h: number; parts: [number, number, number, number][] }

/** 依雲量產生固定的雲（同一天同樣的雲，不會每一幀亂跳） */
function makeClouds(c: Clouds | null, seed: number) {
  const r = rng(seed)
  const upper = c ? Math.min(100, c.mid) : 20
  const high = c ? c.high : 10
  const low = c ? c.low : 5
  const mk = (n: number, y0: number, y1: number, w0: number, w1: number, flat: number): Blob[] =>
    Array.from({ length: n }, () => {
      const w = w0 + r() * (w1 - w0)
      const h = w * flat * (0.6 + r() * 0.5)
      return {
        x: r() * 1.3 - 0.15,
        y: y0 + r() * (y1 - y0),
        w,
        h,
        parts: Array.from({ length: 3 + Math.floor(r() * 4) }, () => [r() - 0.5, r() * 0.6 - 0.3, 0.35 + r() * 0.5, 0.5 + r() * 0.6]),
      }
    })
  return {
    mid: mk(Math.round((upper / 100) * 22), 0.26, 0.6, 0.1, 0.26, 0.16),
    high: mk(Math.round((high / 100) * 12), 0.06, 0.32, 0.2, 0.45, 0.025),
    low: mk(Math.round((low / 100) * 18), 0.86, 0.985, 0.08, 0.2, 0.22),
  }
}

export function Scene({ when, sunsetAt, clouds, vivid, people, reduced, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ W: 0, H: 0 })
  useEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(() => setSize({ W: el.clientWidth, H: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const sun = sunPosition(when)
  const pal = skyPalette(sun.altitude, vivid)
  const centerAz = useMemo(() => sunPosition(sunsetAt).azimuth - 6, [sunsetAt])
  const sx = 0.5 + (sun.azimuth - centerAz) / FOV // 太陽在畫面上的水平位置（0–1）
  const sy = HORIZON * (1 - sun.altitude / 42) // 垂直位置（0–1）
  const seed = hash(sunsetAt.toDateString())
  const cloudSet = useMemo(() => makeClouds(clouds, seed), [clouds, seed])

  // 用 ref 存最新狀態，讓動畫迴圈不必重建
  const state = useRef({ pal, sx, sy, alt: sun.altitude, cloudSet, vivid })
  state.current = { pal, sx, sy, alt: sun.altitude, cloudSet, vivid }

  useEffect(() => {
    const cv = canvasRef.current!
    const ctx = cv.getContext('2d')!
    let raf = 0
    let last = 0
    let drift = 0
    const fit = () => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      const { width, height } = cv.getBoundingClientRect()
      cv.width = Math.round(width * dpr)
      cv.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const draw = () => drawSky(ctx, cv.clientWidth, cv.clientHeight, state.current, drift)
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (t - last < 33) return
      drift += (t - last) * 0.0000045
      last = t
      draw()
    }
    const ro = new ResizeObserver(() => {
      fit()
      draw()
    })
    ro.observe(cv)
    fit()
    draw()
    if (!reduced) raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [reduced])

  // reduced motion 時沒有動畫迴圈，參數變了就重畫一次
  useEffect(() => {
    if (!reduced) return
    const cv = canvasRef.current!
    drawSky(cv.getContext('2d')!, cv.clientWidth, cv.clientHeight, state.current, 0)
  })

  const reflect = Math.max(0, Math.min(1, (sun.altitude + 3) / 6)) * Math.max(0, 1 - Math.max(0, sun.altitude - 8) / 25)

  return (
    <div ref={wrapRef} className={className} style={{ position: 'absolute', inset: 0, background: pal.horizon }} aria-hidden>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      {pal.night > 0.02 && (
        <div className="absolute inset-x-0 top-0 transition-opacity duration-700" style={{ height: `${HORIZON * 100}%`, opacity: pal.night * 0.9 }}>
          <StarsBackground className="bg-none bg-transparent" speed={reduced ? 1e9 : 120} factor={0.02} />
        </div>
      )}
      <Foreground W={size.W} H={size.H} pal={pal} sx={sx} reflect={reflect} people={people} reduced={reduced} />
    </div>
  )
}

type DrawState = { pal: Palette; sx: number; sy: number; alt: number; cloudSet: ReturnType<typeof makeClouds>; vivid: number }

function drawSky(ctx: CanvasRenderingContext2D, W: number, H: number, s: DrawState, drift: number) {
  const { pal, sx, sy, alt } = s
  const hy = H * HORIZON
  const x = sx * W
  const y = sy * H

  // 天空漸層
  const g = ctx.createLinearGradient(0, 0, 0, hy)
  g.addColorStop(0, pal.zenith)
  g.addColorStop(0.55, pal.mid)
  g.addColorStop(1, pal.horizon)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, hy + 2)

  // 海平線上的餘暉帶：太陽下山後仍會亮一陣子
  const band = Math.max(0, 1 - Math.abs(alt + 1) / 9)
  if (band > 0) {
    const rg = ctx.createRadialGradient(x, hy, 0, x, hy, W * 0.75)
    rg.addColorStop(0, withAlpha(pal.glow, 0.85 * band))
    rg.addColorStop(0.35, withAlpha(pal.glow, 0.35 * band))
    rg.addColorStop(1, withAlpha(pal.glow, 0))
    ctx.save()
    ctx.translate(0, hy)
    ctx.scale(1, 0.42)
    ctx.translate(0, -hy)
    ctx.fillStyle = rg
    ctx.fillRect(0, 0, W, hy * 2.4)
    ctx.restore()
  }

  // 太陽光暈
  if (alt > -6) {
    const r = Math.max(W, H) * 0.32
    const sg = ctx.createRadialGradient(x, y, 0, x, y, r)
    const a = alt > 0 ? 0.7 : 0.7 * (1 + alt / 6)
    sg.addColorStop(0, withAlpha(pal.glow, a))
    sg.addColorStop(0.25, withAlpha(pal.glow, a * 0.35))
    sg.addColorStop(1, withAlpha(pal.glow, 0))
    ctx.fillStyle = sg
    ctx.fillRect(0, 0, W, hy)
  }

  // 太陽本體（會被海平線切掉）
  if (alt > -1.2) {
    const r = Math.max(9, W * 0.016)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, hy)
    ctx.clip()
    const core = ctx.createRadialGradient(x, y, 0, x, y, r)
    core.addColorStop(0, '#fffdf4')
    core.addColorStop(0.7, alt < 4 ? '#ffd9a0' : '#fff6dc')
    core.addColorStop(1, withAlpha(pal.glow, 0.9))
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.ellipse(x, y, r, alt < 2 ? r * 0.9 : r, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const { cloudSet } = s
  // 越接近太陽的雲越亮
  const litFor = (cx: number) => Math.max(0.15, 1 - Math.abs(cx - sx) * 1.1)
  const lowSun = alt < 10 ? 1 : Math.max(0, 1 - (alt - 10) / 15)

  // 高雲：細長的卷雲
  for (const c of cloudSet.high) {
    const cx = wrap(c.x + drift * 0.6) * W
    const cy = c.y * hy
    const lit = litFor(cx / W)
    ctx.strokeStyle = withAlpha(mixHex(pal.cloudShade, pal.cloudLit, Math.min(1, lit * lowSun + 0.25)), 0.55)
    ctx.lineCap = 'round'
    for (const [dx, dy, , t] of c.parts) {
      ctx.lineWidth = Math.max(1, c.w * W * 0.012 * t)
      ctx.beginPath()
      const x0 = cx + dx * c.w * W
      const y0 = cy + dy * c.w * H * 0.05
      ctx.moveTo(x0 - c.w * W * 0.4, y0 + 4)
      ctx.quadraticCurveTo(x0, y0 - 6, x0 + c.w * W * 0.45, y0 + 2)
      ctx.stroke()
    }
  }

  // 中雲：一團團的高積雲，雲底被夕陽染色
  for (const c of cloudSet.mid) {
    const cx = wrap(c.x + drift) * W
    const cy = c.y * hy
    const w = c.w * W
    const h = c.h * W
    const lit = litFor(cx / W)
    const grad = ctx.createLinearGradient(0, cy - h, 0, cy + h * 0.8)
    grad.addColorStop(0, withAlpha(pal.cloudShade, 0.9))
    grad.addColorStop(1, withAlpha(mixHex(pal.cloudShade, pal.cloudLit, Math.min(1, lit * (0.4 + lowSun * 0.6))), 0.95))
    ctx.fillStyle = grad
    for (const [dx, dy, sw, sh] of c.parts) {
      ctx.beginPath()
      ctx.ellipse(cx + dx * w, cy + dy * h, (w * sw) / 2, (h * sh) / 2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 低雲：貼著海平線、背光的暗雲
  for (const c of cloudSet.low) {
    const cx = wrap(c.x + drift * 1.4) * W
    const cy = c.y * hy
    ctx.fillStyle = withAlpha(mixHex(pal.land, pal.cloudShade, 0.55), 0.92)
    for (const [dx, dy, sw, sh] of c.parts) {
      ctx.beginPath()
      ctx.ellipse(cx + dx * c.w * W, cy + dy * c.h * W, (c.w * W * sw) / 2, (c.h * W * sh) / 2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

const wrap = (v: number) => ((((v + 0.2) % 1.4) + 1.4) % 1.4) - 0.2

function withAlpha(hexColor: string, a: number) {
  const n = parseInt(hexColor.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`
}
function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t)
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')
}

/** 海面、倒影、柴山、旗後山與燈塔、海堤和坐在上面的人（以實際像素繪製，人物不會被拉長） */
function Foreground({ W, H, pal, sx, reflect, people, reduced }: { W: number; H: number; pal: Palette; sx: number; reflect: number; people: Person[]; reduced: boolean }) {
  const hy = HORIZON * H
  const wy = WALL * H
  const x = sx * W
  const X = (v: number) => (v / 1000) * W // 水平比例
  const V = (v: number) => (v / 1000) * H // 垂直比例
  const s = Math.min(1.15, Math.max(0.62, H / 860)) // 人物、燈塔的大小
  const seats = useMemo(() => {
    const used: number[] = []
    const gap = 34 * s
    return people.slice(0, 16).map((p) => {
      let px = 0.12 + ((hash(p.uid) % 1000) / 1000) * 0.76
      for (let i = 0; i < 10 && used.some((u) => Math.abs(u - px) * W < gap); i++) px = 0.12 + ((px - 0.12 + 0.097) % 0.76)
      used.push(px)
      return { ...p, x: px * W, lean: (hash(p.uid + 'l') % 7) - 3 }
    })
  }, [people, W, s])

  if (!W || !H) return null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full">
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.sea} />
          <stop offset="1" stopColor={pal.seaDeep} />
        </linearGradient>
        <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mixHex(pal.land, pal.horizon, 0.18)} />
          <stop offset="1" stopColor={pal.land} />
        </linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mixHex(pal.land, pal.glow, 0.16)} />
          <stop offset="0.1" stopColor={pal.land} />
          <stop offset="1" stopColor={mixHex(pal.land, '#000000', 0.35)} />
        </linearGradient>
      </defs>

      {/* 海 */}
      <rect x="0" y={hy} width={W} height={H - hy} fill="url(#sea)" />
      {/* 夕陽倒影：一條條碎光 */}
      {reflect > 0.02 && (
        <g className={reduced ? '' : 'shimmer'} opacity={reflect}>
          {Array.from({ length: 14 }, (_, i) => {
            const yy = hy + 5 + i * ((wy - hy) / 14)
            const w = (18 + i * 8 + ((i * 37) % 23)) * s
            return <rect key={i} x={x - w / 2 + (((i * 53) % 21) - 10) * s} y={yy} width={w} height={(2.4 + i * 0.25) * s} rx="1.3" fill={pal.glow} opacity={0.9 - i * 0.045} />
          })}
        </g>
      )}

      {/* 旗後山與燈塔（左，南方） */}
      <path d={`M0 ${hy - V(46)} C ${X(40)} ${hy - V(70)}, ${X(90)} ${hy - V(74)}, ${X(128)} ${hy - V(52)} C ${X(160)} ${hy - V(34)}, ${X(190)} ${hy - V(12)}, ${X(236)} ${hy} L 0 ${hy} Z`} fill="url(#hill)" />
      <path d={`M${X(128)} ${hy - V(52)} C ${X(160)} ${hy - V(34)}, ${X(190)} ${hy - V(12)}, ${X(236)} ${hy} L ${X(150)} ${hy} C ${X(140)} ${hy - V(20)}, ${X(136)} ${hy - V(36)}, ${X(128)} ${hy - V(52)} Z`} fill={pal.land} opacity="0.55" />
      <g transform={`translate(${X(84)} ${hy - V(72)}) scale(${s})`}>
        <rect x="-5" y="-30" width="10" height="31" fill={mixHex(pal.land, '#ffffff', 0.32)} />
        <rect x="-7" y="-36" width="14" height="7" rx="1" fill={mixHex(pal.land, '#ffffff', 0.22)} />
        <path d="M-6 -36 L0 -43 L6 -36 Z" fill={pal.land} />
        {pal.night > 0.2 && <circle cx="0" cy="-32.5" r="3" fill="#fff3c4" />}
      </g>

      {/* 柴山（右，北方）：面向太陽的稜線有一道亮邊 */}
      <path d={`M${W} ${hy - V(250)} C ${X(950)} ${hy - V(262)}, ${X(900)} ${hy - V(230)}, ${X(860)} ${hy - V(180)} C ${X(815)} ${hy - V(120)}, ${X(770)} ${hy - V(60)}, ${X(690)} ${hy} L ${W} ${hy} Z`} fill="url(#hill)" />
      <path d={`M${W} ${hy - V(250)} C ${X(950)} ${hy - V(262)}, ${X(900)} ${hy - V(230)}, ${X(860)} ${hy - V(180)} C ${X(815)} ${hy - V(120)}, ${X(770)} ${hy - V(60)}, ${X(690)} ${hy}`} fill="none" stroke={pal.glow} strokeOpacity={0.4} strokeWidth="2" />
      <path d={`M${W} ${hy - V(150)} C ${X(960)} ${hy - V(140)}, ${X(920)} ${hy - V(100)}, ${X(880)} ${hy - V(40)} C ${X(860)} ${hy - V(14)}, ${X(840)} ${hy}, ${X(830)} ${hy} L ${W} ${hy} Z`} fill={pal.land} opacity="0.5" />

      {/* 海堤 */}
      <rect x="0" y={wy} width={W} height={H - wy} fill="url(#wall)" />
      {/* 坐在海堤上的人：每一個都是今晚打卡的人，你自己是太陽色 */}
      {seats.map((p) => (
        <g key={p.uid} transform={`translate(${p.x} ${wy}) rotate(${p.lean}) scale(${s})`}>
          <ellipse cx="0" cy="-44" rx="6.5" ry="7.5" fill={p.mine ? pal.accent : pal.land} />
          <path d="M-9 -36 C -11 -24, -11 -12, -12 0 L 12 0 C 11 -12, 11 -24, 9 -36 Q 0 -40 -9 -36 Z" fill={p.mine ? pal.accent : pal.land} />
        </g>
      ))}
    </svg>
  )
}
