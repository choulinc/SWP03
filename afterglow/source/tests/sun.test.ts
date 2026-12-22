import { describe, expect, it } from 'vitest'
import { addDays, dayLabel, duskTimes, hhmm, sunPosition, targetDay } from '@/lib/sun'

describe('西子灣的日落時刻', () => {
  it('12/22 日落約 17:19（與 Open-Meteo 相差 2 分鐘內）', () => {
    const { sunset } = duskTimes('2026-12-22')
    const ref = Date.parse('2026-12-22T17:19:00+08:00')
    expect(Math.abs(sunset.getTime() - ref)).toBeLessThan(2 * 60e3)
  })

  it('日落那一刻，太陽高度角約 -0.83°，在西南方', () => {
    const { sunset } = duskTimes('2026-12-22')
    const p = sunPosition(sunset)
    expect(p.altitude).toBeCloseTo(-0.833, 0)
    expect(p.azimuth).toBeGreaterThan(235)
    expect(p.azimuth).toBeLessThan(260)
  })

  it('時刻依序：黃金時刻 → 日落 → 火燒雲 → 藍調結束', () => {
    const t = duskTimes('2026-06-21')
    expect(t.goldenStart < t.sunset && t.sunset < t.glowEnd && t.glowEnd < t.blueEnd).toBe(true)
    expect(hhmm(t.sunset)).toMatch(/^18:/) // 夏至日落在 18 點多
  })
})

describe('要看哪一天', () => {
  it('下午看今天，晚上藍調結束後改看明天', () => {
    expect(targetDay(new Date('2026-12-22T15:00:00+08:00'))).toBe('2026-12-22')
    expect(targetDay(new Date('2026-12-22T23:45:00+08:00'))).toBe('2026-12-23')
  })

  it('日期用口語表示，跨月也正確', () => {
    expect(dayLabel('2026-12-22', '2026-12-22')).toBe('今天')
    expect(dayLabel('2026-12-23', '2026-12-22')).toBe('明天')
    expect(dayLabel('2026-12-25', '2026-12-22')).toBe('12月25日')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
