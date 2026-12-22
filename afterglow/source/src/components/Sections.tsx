import { useEffect, useState } from 'react'
import { ArrowUp, Radio } from 'lucide-react'
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from '@/components/animate-ui/primitives/animate/tabs'
import { whyTitle, type DayForecast, type ForecastResult } from '@/lib/forecast'
import { scoreColor } from '@/lib/sky'
import { SPOTS, type Checkin, type User } from '@/lib/store'
import { dayLabel, weekday } from '@/lib/sun'
import { cn } from '@/lib/utils'

/* ---------------- 為什麼是這個分數 ---------------- */

export function Explain({ f, label }: { f: DayForecast | null; label: string }) {
  if (!f) return null
  const c = f.clouds
  const rows = [
    { name: '高雲', alt: '6–12 公里', v: c.high, good: [30, 70] as const, note: '卷雲：薄，最先被染成粉紅' },
    { name: '中雲', alt: '2–6 公里', v: c.mid, good: [30, 70] as const, note: '高積雲：一片片，火燒雲的主角' },
    { name: '低雲', alt: '2 公里以下', v: c.low, bad: 40, note: '貼著海平線，會擋住太陽' },
  ]
  return (
    <section id="why" className="band py-[clamp(48px,7vw,96px)]">
      <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div>
          <h2 className="font-display text-[clamp(30px,4vw,44px)] leading-[1.1] font-bold">
            {label}是 {f.score} 分，{whyTitle(c, f.score)}
          </h2>
          <ul className="mt-6 grid gap-3 text-[17px] leading-relaxed">
            {f.reasons.map((r) => (
              <li key={r} className="flex gap-3">
                <span className="mt-[0.7em] size-2 shrink-0 rounded-full bg-accent" />
                {r}
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[36em] text-[15px] text-soft">
            火燒雲指數是實驗性的估算：拿日落前後的雲層預報，看中、高雲夠不夠當「畫布」、低雲會不會擋光，再扣掉下雨和霧霾。它不是氣象局的官方預報。
          </p>
        </div>

        <figure className="rounded-2xl bg-panel p-5 sm:p-7">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-[15px] text-soft">
            <span>日落 {f.sunset} 前後的雲層剖面</span>
            <span className="flex items-center gap-3 text-[13px]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-sm bg-accent/25 outline outline-1 outline-accent/70" />
                理想範圍
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-sm bg-[#8b93b3]/50" />
                會擋光
              </span>
            </span>
          </figcaption>
          <div className="mt-6 grid gap-6">
            {rows.map((r) => (
              <div key={r.name} className="grid grid-cols-[4.5em_minmax(0,1fr)_3.2em] items-center gap-x-4 gap-y-1">
                <div>
                  <div className="text-[17px] font-medium">{r.name}</div>
                  <div className="text-[13px] text-soft">{r.alt}</div>
                </div>
                <div className="relative h-9 overflow-hidden rounded-lg bg-ink/8">
                  {'good' in r && r.good && (
                    <span className="absolute inset-y-0 bg-accent/15 outline outline-1 -outline-offset-1 outline-accent/60" style={{ left: `${r.good[0]}%`, width: `${r.good[1] - r.good[0]}%` }} />
                  )}
                  {'bad' in r && r.bad && <span className="absolute inset-y-0 right-0 bg-[#8b93b3]/30" style={{ left: `${r.bad}%` }} />}
                  <span
                    className="absolute inset-y-1.5 left-0 rounded-r-md transition-[width] duration-700"
                    style={{ width: `${Math.max(1.5, r.v)}%`, background: r.name === '低雲' ? '#c9cede' : 'var(--accent)' }}
                  />
                </div>
                <div className="num text-right text-[22px]">{Math.round(r.v)}%</div>
                <div className="col-start-2 col-end-4 text-[13px] text-soft">{r.note}</div>
              </div>
            ))}
          </div>
          <div className="mt-7 grid grid-cols-3 gap-3 border-t border-line pt-5 text-[13px] text-soft">
            <div>
              能見度
              <div className="num text-[24px] text-ink">{(c.visibility / 1000).toFixed(0)} 公里</div>
            </div>
            <div>
              濕度
              <div className="num text-[24px] text-ink">{Math.round(c.humidity)}%</div>
            </div>
            <div>
              降雨機率
              <div className="num text-[24px] text-ink">{Math.round(c.rain)}%</div>
            </div>
          </div>
        </figure>
      </div>
    </section>
  )
}

/* ---------------- 七天 ---------------- */

export function Week({
  days,
  selected,
  today,
  onSelect,
  source,
}: {
  days: DayForecast[]
  selected: string
  today: string
  onSelect: (d: string) => void
  source: ForecastResult | null
}) {
  if (!days.length) return null
  const best = days.reduce((a, b) => (b.score > a.score ? b : a))
  const sel = days.find((d) => d.date === selected) ?? days[0]
  return (
    <section id="week" className="band bg-[color-mix(in_oklab,var(--ground)_80%,black)] py-[clamp(48px,7vw,96px)]">
      <div className="wrap">
        <h2 className="font-display text-[clamp(30px,4vw,44px)] leading-[1.1] font-bold">
          接下來 {days.length} 天，{dayLabel(best.date, today)}（{weekday(best.date)}）最值得去
        </h2>
        <p className="mt-3 text-[16px] text-soft">點一天，上方的天空和說明會換成那天的預報。</p>

        <Tabs value={selected} onValueChange={onSelect} className="mt-8">
          <TabsHighlight className="absolute inset-0 z-0 rounded-2xl bg-panel outline outline-1 outline-line">
            <TabsList className="grid gap-1 sm:gap-2" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }} aria-label="選擇日期">
              {days.map((d) => (
                <TabsHighlightItem key={d.date} value={d.date}>
                  <TabsTrigger
                    value={d.date}
                    aria-selected={d.date === selected}
                    aria-label={`${dayLabel(d.date, today)}，火燒雲指數 ${d.score}，${d.level.label}，日落 ${d.sunset}`}
                    className="relative z-10 flex h-[260px] w-full cursor-pointer flex-col items-center rounded-2xl px-0.5 pt-3 pb-3 sm:h-[300px]"
                  >
                    <span className={cn('text-[13px] sm:text-[15px]', d.date === selected ? 'text-ink' : 'text-soft')}>
                      {dayLabel(d.date, today).replace(/(\d+)月/, '')}
                    </span>
                    <span className="text-[13px] text-soft">週{weekday(d.date)}</span>
                    <span className="relative mt-2 flex w-full flex-1 items-end justify-center">
                      <span
                        className="w-[58%] max-w-12 rounded-t-lg transition-[height] duration-700"
                        style={{ height: `${Math.max(6, d.score)}%`, background: scoreColor(d.score) }}
                      />
                      {d.date === best.date && (
                        <span className="absolute top-0 rounded-full bg-accent px-1.5 text-[12px] leading-5 font-semibold text-[var(--accent-ink)] sm:text-[13px]">
                          最佳
                        </span>
                      )}
                    </span>
                    <span className="num mt-2 text-[22px] leading-none sm:text-[28px]">{d.score}</span>
                    <span className="num mt-1 text-[13px] text-soft">{d.sunset}</span>
                  </TabsTrigger>
                </TabsHighlightItem>
              ))}
            </TabsList>
          </TabsHighlight>
        </Tabs>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line p-5">
          <p className="text-[17px]">
            <b>
              {dayLabel(sel.date, today)}（{weekday(sel.date)}）{sel.level.label}
            </b>
            ：{sel.reasons[0]}
          </p>
          <a href="#tonight" className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-ground no-underline">
            <ArrowUp className="size-4" /> 看那天的天空
          </a>
        </div>
        {source?.source === 'snapshot' && (
          <p className="mt-3 text-[13px] text-soft">連不上 Open-Meteo，暫時顯示 12/22 晚上抓取的預報快照；連線後會自動換成最新資料。</p>
        )}
      </div>
    </section>
  )
}

/* ---------------- 誰會去 ---------------- */

export function Crowd({
  list,
  user,
  mine,
  title,
  canCheckIn,
  onCheckIn,
  onCancel,
  busy,
  live,
  error,
}: {
  list: Checkin[]
  user: User | null
  mine: Checkin | null
  title: string
  canCheckIn: boolean
  onCheckIn: (spot: string) => void
  onCancel: () => void
  busy: boolean
  live: boolean
  error: string | null
}) {
  const [spot, setSpot] = useState<string>(mine?.spot ?? SPOTS[0])
  useEffect(() => {
    if (mine) setSpot(mine.spot)
  }, [mine])
  const counts = SPOTS.map((s) => ({ s, n: list.filter((c) => c.spot === s).length }))
  const top = Math.max(1, ...counts.map((c) => c.n))
  const ago = (t: number) => {
    const m = Math.max(0, Math.round((Date.now() - t) / 60000))
    return m < 1 ? '剛剛' : m < 60 ? `${m} 分鐘前` : `${Math.round(m / 60)} 小時前`
  }
  return (
    <section id="crowd" className="band py-[clamp(48px,7vw,96px)]">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-[clamp(30px,4vw,44px)] leading-[1.1] font-bold">
            {user ? `${title}有 ${list.length} 人會去看夕陽` : `${title}誰會去看夕陽`}
          </h2>
          <span className="flex items-center gap-2 text-[14px] text-soft">
            <Radio className={cn('size-4', live && 'text-accent')} />
            {live ? '即時更新' : '示範資料：標著「示範」的是範例'}
          </span>
        </div>
        {error && <p className="mt-3 rounded-lg bg-[#e2264d]/20 px-4 py-2 text-[15px]">{error}</p>}

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <div>
            <ul className="grid gap-3">
              {counts.map(({ s, n }) => (
                <li key={s} className="grid grid-cols-[7.5em_minmax(0,1fr)_2.5em] items-center gap-3">
                  <span className="text-[16px]">{s}</span>
                  <span className="h-7 overflow-hidden rounded-md bg-ink/8">
                    <span
                      className="block h-full rounded-md transition-[width] duration-700"
                      style={{ width: `${(n / top) * 100}%`, background: n === top && n > 0 ? 'var(--accent)' : 'color-mix(in oklab, var(--ink) 35%, transparent)' }}
                    />
                  </span>
                  <span className="num text-right text-[22px]">{n}</span>
                </li>
              ))}
            </ul>

            <form
              className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl bg-panel p-5"
              onSubmit={(e) => {
                e.preventDefault()
                onCheckIn(spot)
              }}
            >
              <label className="grid gap-1.5 text-[14px] text-soft" htmlFor="spot">
                你要去哪裡看
                <select
                  id="spot"
                  value={spot}
                  onChange={(e) => setSpot(e.target.value)}
                  className="min-h-11 rounded-xl border border-line bg-ground px-3 text-ink"
                >
                  {SPOTS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={!canCheckIn || busy}
                className="min-h-11 rounded-full bg-accent px-5 font-semibold text-[var(--accent-ink)] disabled:opacity-50"
              >
                {mine ? (mine.spot === spot ? '已打卡' : '改到這裡') : '打卡'}
              </button>
              {mine && (
                <button type="button" onClick={onCancel} disabled={busy} className="min-h-11 px-2 text-[15px] underline disabled:opacity-50">
                  取消打卡
                </button>
              )}
              {!canCheckIn && <span className="w-full text-[14px] text-soft">{user ? '' : '先登入才能打卡。'}</span>}
            </form>
          </div>

          <div>
            <h3 className="text-[17px] font-medium">最近打卡</h3>
            {list.length === 0 ? (
              <p className="mt-4 text-[16px] text-soft">
                {user ? '還沒有人打卡。第一個說要去的人，會出現在海堤上。' : '登入後就能看到打卡名單。'}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {list.slice(0, 8).map((c) => (
                  <li key={c.uid} className="flex items-center gap-3 py-3 text-[16px]">
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-semibold"
                      style={{ background: c.uid === user?.uid ? 'var(--accent)' : 'color-mix(in oklab, var(--ink) 16%, transparent)', color: c.uid === user?.uid ? 'var(--accent-ink)' : undefined }}
                    >
                      {c.name.slice(0, 1)}
                    </span>
                    <span className="flex-1">
                      {c.uid === user?.uid ? '你' : c.name}
                      <span className="inline-block text-soft">・{c.spot}</span>
                    </span>
                    {c.sample && <span className="rounded border border-line px-1.5 text-[12px] text-soft">示範</span>}
                    <span className="text-[13px] text-soft">{ago(c.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
