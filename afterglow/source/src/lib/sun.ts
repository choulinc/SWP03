// 太陽位置與日落時刻計算（公式改寫自 SunCalc，BSD 授權，作者 Vladimir Agafonkin）
// 全部在瀏覽器端計算，不需要網路。

export const SIZIHWAN = { lat: 22.6245, lng: 120.2645 } // 西子灣海堤

const rad = Math.PI / 180
const dayMs = 864e5
const J1970 = 2440588
const J2000 = 2451545
const e = rad * 23.4397
const J0 = 0.0009

const toJulian = (d: Date) => d.valueOf() / dayMs - 0.5 + J1970
const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * dayMs)
const toDays = (d: Date) => toJulian(d) - J2000

const declination = (l: number, b: number) =>
  Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l))
const rightAscension = (l: number, b: number) =>
  Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l))
const siderealTime = (d: number, lw: number) => rad * (280.16 + 360.9856235 * d) - lw
const solarMeanAnomaly = (d: number) => rad * (357.5291 + 0.98560028 * d)
const eclipticLongitude = (M: number) => {
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  return M + C + rad * 102.9372 + Math.PI
}

/** 太陽高度角與方位角（度）。方位角以正北為 0、順時針。 */
export function sunPosition(date: Date, lat = SIZIHWAN.lat, lng = SIZIHWAN.lng) {
  const lw = rad * -lng
  const phi = rad * lat
  const d = toDays(date)
  const M = solarMeanAnomaly(d)
  const L = eclipticLongitude(M)
  const dec = declination(L, 0)
  const ra = rightAscension(L, 0)
  const H = siderealTime(d, lw) - ra
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
  return { altitude: altitude / rad, azimuth: (az / rad + 180 + 360) % 360 }
}

/** 太陽下降到指定高度角（度）的時刻；該天不會發生則回傳 null。 */
function setTimeAt(angle: number, date: Date, lat: number, lng: number) {
  const lw = rad * -lng
  const phi = rad * lat
  const d = toDays(date)
  const n = Math.round(d - J0 - lw / (2 * Math.PI))
  const ds = J0 + lw / (2 * Math.PI) + n
  const M = solarMeanAnomaly(ds)
  const L = eclipticLongitude(M)
  const dec = declination(L, 0)
  const transit = (a: number) => J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L)
  const cosW = (Math.sin(angle * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))
  if (cosW < -1 || cosW > 1) return null
  const w = Math.acos(cosW)
  return fromJulian(transit(J0 + (w + lw) / (2 * Math.PI) + n))
}

export type DuskTimes = {
  goldenStart: Date // 太陽高度 +6°
  sunset: Date // -0.833°（太陽上緣碰到海平面）
  glowEnd: Date // -4°：火燒雲最常出現在這段
  blueEnd: Date // -8°：藍調時刻結束
}

/** 某一天（台灣日期 yyyy-mm-dd）的傍晚時刻表 */
export function duskTimes(dateKey: string, lat = SIZIHWAN.lat, lng = SIZIHWAN.lng): DuskTimes {
  const noon = new Date(`${dateKey}T12:00:00+08:00`)
  const at = (a: number) => setTimeAt(a, noon, lat, lng) as Date
  return { goldenStart: at(6), sunset: at(-0.833), glowEnd: at(-4), blueEnd: at(-8) }
}

// ---- 台灣時間工具 ----
const TZ = 'Asia/Taipei'

export function dateKeyOf(d: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function hhmm(d: Date) {
  return new Intl.DateTimeFormat('zh-TW', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

export function addDays(dateKey: string, n: number) {
  const d = new Date(`${dateKey}T12:00:00+08:00`)
  d.setUTCDate(d.getUTCDate() + n)
  return dateKeyOf(d)
}

const WEEK = ['日', '一', '二', '三', '四', '五', '六']
export function weekday(dateKey: string) {
  return WEEK[new Date(`${dateKey}T12:00:00+08:00`).getUTCDay()]
}

/** 「今天／明天／12月25日」這類貼近口語的日期 */
export function dayLabel(dateKey: string, today: string) {
  if (dateKey === today) return '今天'
  if (dateKey === addDays(today, 1)) return '明天'
  if (dateKey === addDays(today, -1)) return '昨天'
  const [, m, d] = dateKey.split('-').map(Number)
  return `${m}月${d}日`
}

/** 傍晚已經過了（藍調時刻結束），就改看明天 */
export function targetDay(now: Date) {
  const today = dateKeyOf(now)
  return now > duskTimes(today).blueEnd ? addDays(today, 1) : today
}
