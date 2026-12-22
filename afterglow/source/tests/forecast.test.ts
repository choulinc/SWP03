import { describe, expect, it } from 'vitest'
import snapshot from '@/data/snapshot.json'
import { levelOf, parseForecast, sunsetScore, whyTitle, type Clouds } from '@/lib/forecast'
import { hit } from '@/components/Journal'

const sky = (c: Partial<Clouds>): Clouds => ({ low: 0, mid: 0, high: 0, visibility: 30000, humidity: 60, rain: 0, ...c })

describe('火燒雲指數', () => {
  it('中雲 50%、沒有低雲：接近滿分', () => {
    expect(sunsetScore(sky({ mid: 50 }))).toBeGreaterThanOrEqual(90)
  })

  it('全晴：乾淨的落日，不是火燒雲', () => {
    const s = sunsetScore(sky({}))
    expect(levelOf(s).key).toBe('clean')
  })

  it('低雲 80% 擋住海平線：多半看不到', () => {
    expect(levelOf(sunsetScore(sky({ mid: 50, low: 80 }))).key).toBe('poor')
  })

  it('中雲 100% 太厚，分數比 50% 低很多', () => {
    expect(sunsetScore(sky({ mid: 100 }))).toBeLessThan(sunsetScore(sky({ mid: 50 })) - 40)
  })

  it('下雨與霧霾都會扣分', () => {
    const base = sunsetScore(sky({ mid: 40 }))
    expect(sunsetScore(sky({ mid: 40, rain: 80 }))).toBeLessThan(base)
    expect(sunsetScore(sky({ mid: 40, visibility: 4000 }))).toBeLessThan(base)
  })

  it('分數一定在 0–100 之間', () => {
    for (const low of [0, 50, 100]) for (const mid of [0, 50, 100]) for (const rain of [0, 100]) {
      const s = sunsetScore(sky({ low, mid, high: mid, rain, visibility: 1000, humidity: 99 }))
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(100)
    }
  })

  it('標題的原因和雲況一致', () => {
    expect(whyTitle(sky({ low: 60, mid: 50 }), 20)).toContain('低雲')
    expect(whyTitle(sky({}), 35)).toContain('乾淨')
    expect(whyTitle(sky({ mid: 50 }), 90)).toContain('對的高度')
  })
})

describe('解析 Open-Meteo 預報', () => {
  const days = parseForecast(snapshot as never)
  it('七天，每天都有日落時刻與分數', () => {
    expect(days).toHaveLength(7)
    expect(days[0].date).toBe('2026-12-22')
    expect(days[0].sunset).toMatch(/^17:(1|2)\d$/)
    for (const d of days) expect(d.reasons.length).toBeGreaterThan(0)
  })
  it('12/26 中雲 100% 加低雲：分數最低', () => {
    const d26 = days.find((d) => d.date === '2026-12-26')!
    expect(Math.min(...days.map((d) => d.score))).toBe(d26.score)
  })
})

describe('預報有沒有猜中', () => {
  it('高分配 4 顆以上、低分配 3 顆以下算猜中；沒有預報不判斷', () => {
    expect(hit({ predicted: 80, rating: 5 })).toBe(true)
    expect(hit({ predicted: 80, rating: 2 })).toBe(false)
    expect(hit({ predicted: 30, rating: 2 })).toBe(true)
    expect(hit({ predicted: 30, rating: 5 })).toBe(false)
    expect(hit({ predicted: null, rating: 5 })).toBeNull()
  })
})
