// 依太陽高度角推算天空、海面與剪影的顏色。整個介面的配色都由這裡決定。

type RGB = [number, number, number]

export type Palette = {
  zenith: string // 天頂
  mid: string // 天空中段
  horizon: string // 海平線
  glow: string // 太陽附近的光
  cloudLit: string // 被照亮的雲底
  cloudShade: string // 雲的背光面
  sea: string // 海面
  seaDeep: string // 近處海面
  land: string // 柴山、旗後山剪影
  ground: string // 頁面下半部的底色
  ink: string // 頁面文字
  accent: string // 太陽色：主要按鈕、重點
  night: number // 0 白天 → 1 全黑夜，控制星星
}

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const toHex = (c: RGB) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as RGB
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

// 依高度角排列的關鍵影格（由高到低）
type Key = { alt: number } & Record<Exclude<keyof Palette, 'night'>, string>
const KEYS: Key[] = [
  { alt: 30, zenith: '#2d6fc4', mid: '#5c9be0', horizon: '#b8dcf2', glow: '#fff8e6', cloudLit: '#ffffff', cloudShade: '#c9d9ea', sea: '#2f7fa8', seaDeep: '#155877', land: '#3d5a52', ground: '#0d3e52', ink: '#f2f7f8', accent: '#ff6a2b' },
  { alt: 12, zenith: '#3a72bd', mid: '#7aa9d9', horizon: '#e9dcb8', glow: '#fff1c9', cloudLit: '#fff3dc', cloudShade: '#a9b8cf', sea: '#3a7a9a', seaDeep: '#174f6a', land: '#33463f', ground: '#103a4d', ink: '#f4f6f3', accent: '#ff6a2b' },
  { alt: 4, zenith: '#3d63a6', mid: '#8a95b8', horizon: '#ffc27a', glow: '#ffd27a', cloudLit: '#ffc070', cloudShade: '#6f6f8f', sea: '#4b6c8a', seaDeep: '#1c3b55', land: '#2a2b34', ground: '#14304a', ink: '#fbf3e8', accent: '#ff5a1f' },
  { alt: 0, zenith: '#344f8e', mid: '#9a7a9a', horizon: '#ff8a4a', glow: '#ff7a2e', cloudLit: '#ff7a3d', cloudShade: '#5a4766', sea: '#5a5470', seaDeep: '#22263f', land: '#211d2a', ground: '#1b2240', ink: '#fdf1e8', accent: '#ff5a1f' },
  { alt: -3, zenith: '#2a3d78', mid: '#7a5b8c', horizon: '#ef6a5e', glow: '#ff5a3a', cloudLit: '#ff5470', cloudShade: '#3f3558', sea: '#43405e', seaDeep: '#1b1e36', land: '#18172a', ground: '#181d3a', ink: '#fbeff0', accent: '#ff5a3a' },
  { alt: -6, zenith: '#1d2b5c', mid: '#3d3f78', horizon: '#9a5a86', glow: '#c25a7a', cloudLit: '#b0507c', cloudShade: '#2a2a4a', sea: '#2c3156', seaDeep: '#141832', land: '#121428', ground: '#121732', ink: '#eef0fb', accent: '#ff6a4a' },
  { alt: -10, zenith: '#111a3c', mid: '#1f2a5a', horizon: '#3a4680', glow: '#4a4f8a', cloudLit: '#3c4274', cloudShade: '#1a1f3c', sea: '#1a2142', seaDeep: '#0c1028', land: '#0b0d1c', ground: '#0c1028', ink: '#e9ecf8', accent: '#ff7a4a' },
  { alt: -18, zenith: '#060a1a', mid: '#0b1230', horizon: '#18214a', glow: '#1f2858', cloudLit: '#1c2346', cloudShade: '#0c1024', sea: '#0d1330', seaDeep: '#060918', land: '#05060f', ground: '#070a1a', ink: '#e6e9f5', accent: '#ff7a4a' },
]

const FIELDS = Object.keys(KEYS[0]).filter((k) => k !== 'alt') as Exclude<keyof Palette, 'night'>[]

/**
 * @param altitude 太陽高度角（度）
 * @param vivid 0–1，預報的火燒雲程度：越高，日落附近的光越飽和
 */
export function skyPalette(altitude: number, vivid = 0.5): Palette {
  let i = KEYS.findIndex((k) => altitude >= k.alt)
  if (i === -1) i = KEYS.length - 1
  const hi = KEYS[Math.max(0, i - 1)]
  const lo = KEYS[i]
  const t = hi === lo ? 0 : smooth((hi.alt - altitude) / (hi.alt - lo.alt))
  const out = {} as Palette
  // 日落前後 ±6° 的光，依火燒雲程度調整：低分偏灰、高分偏紅
  const near = Math.max(0, 1 - Math.abs(altitude + 1.5) / 7.5)
  const grey: RGB = [128, 124, 140]
  for (const f of FIELDS) {
    let c = mix(hex(hi[f]), hex(lo[f]), i === 0 && altitude >= hi.alt ? 0 : t)
    if (f === 'glow' || f === 'cloudLit' || f === 'horizon') {
      const dull = (1 - vivid) * near * 0.55
      c = mix(c, grey, dull)
    }
    out[f] = toHex(c)
  }
  out.night = Math.min(1, Math.max(0, (-altitude - 5) / 9))
  return out
}

/** 由分數取得刻度色，用在七日長條、日誌明信片 */
export function scoreColor(score: number) {
  const stops: [number, string][] = [
    [0, '#5b6583'],
    [35, '#8f84a3'],
    [55, '#ff9a4a'],
    [75, '#ff5a2a'],
    [100, '#e8264a'],
  ]
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i]
    const [a, ca] = stops[i - 1]
    if (score <= b) return toHex(mix(hex(ca), hex(cb), (score - a) / (b - a)))
  }
  return stops[stops.length - 1][1]
}

export { mix, hex, toHex }
