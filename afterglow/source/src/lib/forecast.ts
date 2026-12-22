// 從 Open-Meteo 取得雲層預報，算出每天傍晚的「火燒雲指數」。
// 這是實驗性的估算：中、高雲適量時最容易被夕陽染紅；低雲擋住地平線、下雨、霧霾都會扣分。

import snapshot from '@/data/snapshot.json'
import { SIZIHWAN, duskTimes } from './sun'

export type Clouds = {
  low: number // 低雲量 %
  mid: number // 中雲量 %
  high: number // 高雲量 %
  visibility: number // 能見度（公尺）
  humidity: number // 相對濕度 %
  rain: number // 降雨機率 %
}

export type DayForecast = {
  date: string // yyyy-mm-dd（台灣時間）
  sunset: string // HH:mm
  clouds: Clouds
  score: number // 0–100
  level: Level
  reasons: string[]
}

export type Level = { key: 'epic' | 'good' | 'clean' | 'poor'; label: string; verdict: string }

export const LEVELS: Level[] = [
  { key: 'epic', label: '火燒雲機率高', verdict: '的夕陽，很可能燒起來' },
  { key: 'good', label: '值得一去', verdict: '的夕陽，值得一去' },
  { key: 'clean', label: '乾淨的落日', verdict: '會是乾淨的落日' },
  { key: 'poor', label: '多半看不到', verdict: '的夕陽多半被雲擋住' },
]

export function levelOf(score: number): Level {
  if (score >= 75) return LEVELS[0]
  if (score >= 55) return LEVELS[1]
  if (score >= 35) return LEVELS[2]
  return LEVELS[3]
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** 中、高雲合計覆蓋率（%） */
export const upperCover = (c: Clouds) => 100 * (1 - (1 - c.mid / 100) * (1 - c.high / 100))

/** 火燒雲指數 0–100 */
export function sunsetScore(c: Clouds): number {
  const upper = upperCover(c)
  const canvas = Math.exp(-(((upper - 50) / 28) ** 2)) // 中高雲 50% 左右最好
  const vivid = 0.32 + 0.68 * canvas // 全晴也有基本分：太陽乾淨落海
  const block = 1 - 0.8 * smoothstep(10, 70, c.low) // 低雲擋住光
  const haze = 0.6 + 0.4 * smoothstep(5000, 20000, c.visibility)
  const damp = c.humidity > 85 ? 0.9 : 1
  const rain = 1 - 0.6 * (c.rain / 100)
  return Math.round(100 * vivid * block * haze * damp * rain)
}

/** 用白話說明分數的來源 */
export function explain(c: Clouds): string[] {
  const upper = Math.round(upperCover(c))
  const out: string[] = []
  if (upper < 10) out.push('天上幾乎沒有中高雲，夕陽乾淨落海，但沒有雲可以被染紅。')
  else if (upper <= 75) out.push(`中高雲約 ${upper}%，剛好當畫布接住夕陽的紅光。`)
  else out.push(`中高雲多達 ${upper}%，整片雲太厚，光透不過來。`)
  if (c.low >= 40) out.push(`低雲 ${Math.round(c.low)}% 會擋住海平線上的太陽。`)
  else if (c.low >= 15) out.push(`海平線附近有些低雲（${Math.round(c.low)}%），可能遮掉最後幾分鐘。`)
  else out.push('海平線附近幾乎沒有低雲。')
  if (c.rain >= 30) out.push(`降雨機率 ${Math.round(c.rain)}%，記得帶傘。`)
  if (c.visibility < 10000) out.push(`能見度 ${(c.visibility / 1000).toFixed(0)} 公里，空氣偏霧。`)
  return out
}

/** 標題用的一句話原因 */
export function whyTitle(c: Clouds, score: number): string {
  const upper = upperCover(c)
  if (c.rain >= 50) return '因為很可能下雨'
  if (c.low >= 40) return '因為低雲擋在海平線上'
  if (upper > 75) return '因為雲層太厚'
  if (upper < 10) return '因為天空乾淨到沒有雲可以燒'
  if (score >= 55) return '因為雲在對的高度'
  return '因為能被染紅的雲還不夠多'
}

// ---- Open-Meteo ----

type MeteoResponse = {
  hourly: {
    time: string[]
    cloud_cover_low: number[]
    cloud_cover_mid: number[]
    cloud_cover_high: number[]
    visibility: number[]
    relative_humidity_2m: number[]
    precipitation_probability: (number | null)[]
  }
  daily: { time: string[]; sunset: string[] }
}

const URL =
  'https://api.open-meteo.com/v1/forecast?' +
  new URLSearchParams({
    latitude: String(SIZIHWAN.lat),
    longitude: String(SIZIHWAN.lng),
    hourly: 'cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,relative_humidity_2m,precipitation_probability',
    daily: 'sunset',
    timezone: 'Asia/Taipei',
    forecast_days: '7',
  })

/** 依日落時刻，在前後兩個整點之間內插雲量 */
export function parseForecast(r: MeteoResponse): DayForecast[] {
  const h = r.hourly
  return r.daily.time.map((date) => {
    const set = duskTimes(date).sunset
    const local = new Date(set.getTime() + 8 * 3600e3) // 轉成台灣時間的「牆上時間」
    const hour = local.getUTCHours() + local.getUTCMinutes() / 60
    const base = h.time.indexOf(`${date}T${String(Math.floor(hour)).padStart(2, '0')}:00`)
    const t = hour - Math.floor(hour)
    const at = (arr: (number | null)[]) => {
      if (base < 0) return 0
      const a = arr[base] ?? 0
      const b = arr[Math.min(arr.length - 1, base + 1)] ?? a
      return a + (b - a) * t
    }
    const clouds: Clouds = {
      low: at(h.cloud_cover_low),
      mid: at(h.cloud_cover_mid),
      high: at(h.cloud_cover_high),
      visibility: at(h.visibility),
      humidity: at(h.relative_humidity_2m),
      rain: at(h.precipitation_probability),
    }
    const score = sunsetScore(clouds)
    const hh = String(local.getUTCHours()).padStart(2, '0')
    const mm = String(local.getUTCMinutes()).padStart(2, '0')
    return { date, sunset: `${hh}:${mm}`, clouds, score, level: levelOf(score), reasons: explain(clouds) }
  })
}

export type ForecastResult = {
  days: DayForecast[]
  source: 'live' | 'cache' | 'snapshot'
  fetchedAt: number
}

const CACHE_KEY = 'afterglow:forecast:v1'
const SNAPSHOT_AT = Date.parse('2026-12-22T23:30:00+08:00')

function readCache(): ForecastResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const { data, fetchedAt } = JSON.parse(raw) as { data: MeteoResponse; fetchedAt: number }
    return { days: parseForecast(data), source: 'cache', fetchedAt }
  } catch {
    return null
  }
}

export function snapshotForecast(): ForecastResult {
  return { days: parseForecast(snapshot as MeteoResponse), source: 'snapshot', fetchedAt: SNAPSHOT_AT }
}

/** 先試即時資料，失敗時用上次的快取，再不行就用內建快照 */
export async function loadForecast(signal?: AbortSignal): Promise<ForecastResult> {
  try {
    const res = await fetch(URL, { signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as MeteoResponse
    const fetchedAt = Date.now()
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ data, fetchedAt }))
    } catch {
      /* 無法寫入快取也沒關係 */
    }
    return { days: parseForecast(data), source: 'live', fetchedAt }
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err
    return readCache() ?? snapshotForecast()
  }
}
