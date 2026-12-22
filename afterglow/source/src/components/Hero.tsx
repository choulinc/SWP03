import { BorderBeam } from 'border-beam'
import { LogIn, LogOut, RotateCcw } from 'lucide-react'
import BlurText from '@/components/BlurText'
import ClickSpark from '@/components/ClickSpark'
import { Scene, type Person } from '@/components/scene/Scene'
import { StatusIsland } from '@/components/StatusIsland'
import { TextEffect } from '@/components/ui/text-effect'
import { LEVELS, type DayForecast, type ForecastResult } from '@/lib/forecast'
import type { Checkin, User } from '@/lib/store'
import { dayLabel, duskTimes, hhmm, sunPosition, weekday } from '@/lib/sun'

type Props = {
  now: Date
  selected: string
  today: string
  target: string
  forecast: DayForecast | null
  source: ForecastResult | null
  preview: number | null
  setPreview: (v: number | null) => void
  onPickTarget: () => void
  people: Person[]
  goingCount: number
  user: User | null
  mode: 'firebase' | 'demo' | null
  onSignIn: () => void
  onSignOut: () => void
  mine: Checkin | null
  onCheckIn: () => void
  onCancel: () => void
  busy: boolean
  reduced: boolean
}

export function Hero(p: Props) {
  const times = duskTimes(p.selected)
  const when = p.preview ? new Date(p.preview) : p.now
  const f = p.forecast
  const label = dayLabel(p.selected, p.today)
  const headline = f ? `${label}${f.level.verdict}` : '正在讀取西子灣的雲層預報'
  const [, m, d] = p.selected.split('-').map(Number)

  return (
    <header id="tonight" className="relative">
      <section className="relative h-[calc(100svh-244px)] max-h-[840px] min-h-[500px] overflow-hidden">
        <Scene
          when={when}
          sunsetAt={times.sunset}
          clouds={f?.clouds ?? null}
          vivid={f ? f.score / 100 : 0.5}
          people={p.selected === p.target ? p.people : []}
          reduced={p.reduced}
        />
        {/* 讓文字在亮色天空上也讀得清楚的頂部遮罩 */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[62%] bg-[linear-gradient(to_bottom,rgb(4_8_20/0.55),rgb(4_8_20/0.18)_55%,transparent)]" />

        <TopBar user={p.user} mode={p.mode} onSignIn={p.onSignIn} onSignOut={p.onSignOut} />

        <div className="band absolute inset-x-0 top-[132px] sm:top-[17%]">
          <div className="wrap [text-shadow:0_2px_14px_rgb(0_0_0/0.35)]">
            <p className="text-[15px] text-ink/85">
              {m}月{d}日（{weekday(p.selected)}）傍晚・西子灣
            </p>
            <BlurText
              key={headline}
              as="h1"
              text={headline}
              animateBy="letters"
              trigger="load"
              delay={45}
              blur={6}
              distance={18}
              className="mt-2 max-w-[13em] font-display text-[clamp(34px,6.2vw,64px)] leading-[1.08] font-bold tracking-[-0.01em] text-ink"
            />
            {f && (
              <TextEffect
                key={f.date}
                per="word"
                preset="fade"
                delay={0.5}
                className="mt-4 max-w-[34em] text-[16px] leading-relaxed text-ink/90 sm:text-[17px]"
              >
                {f.reasons[0]}
              </TextEffect>
            )}
            {f && <Facts f={f} source={p.source} sunset={hhmm(times.sunset)} />}
            <Action {...p} label={label} />
          </div>
        </div>
      </section>
      <Scrubber
        selected={p.selected}
        label={label}
        now={p.now}
        preview={p.preview}
        setPreview={p.setPreview}
        altitude={sunPosition(when).altitude}
      />
    </header>
  )
}

export function TopBar({ user, mode, onSignIn, onSignOut }: Pick<Props, 'user' | 'mode' | 'onSignIn' | 'onSignOut'>) {
  return (
    <div className="band absolute inset-x-0 top-0 z-20 pt-3">
      <div className="wrap grid grid-cols-[1fr_auto] items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <a href="#tonight" className="flex items-baseline gap-2 no-underline">
          <span className="font-display text-[26px] leading-none font-bold">餘暉</span>
          <span className="hidden text-[13px] text-ink/80 lg:inline">西子灣夕照預報</span>
        </a>
        <div className="order-3 col-span-2 flex justify-center sm:order-none sm:col-span-1">
          <StatusIsland />
        </div>
        <div className="flex justify-end">
          {mode === 'demo' && (
            <span className="rounded-full border border-ink/25 bg-black/25 px-3 py-1.5 text-[13px] text-ink/90" title="沒有設定 Firebase，資料只存在這台裝置的瀏覽器">
              示範模式
            </span>
          )}
          {mode === 'firebase' &&
            (user ? (
              <button onClick={onSignOut} className="flex min-h-11 items-center gap-2 rounded-full bg-black/30 py-1 pr-3 pl-1 text-[14px]">
                {user.photo ? <img src={user.photo} alt="" className="size-8 rounded-full" /> : <span className="size-8 rounded-full bg-accent" />}
                {user.name}
                <LogOut className="size-4 opacity-70" aria-label="登出" />
              </button>
            ) : (
              <button onClick={onSignIn} className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-medium text-ground">
                <LogIn className="size-4" /> 用 Google 登入
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}

function Facts({ f, source, sunset }: { f: DayForecast; source: ForecastResult | null; sunset: string }) {
  const idx = LEVELS.length - 1 - LEVELS.indexOf(f.level) // poor=0 … epic=3
  const src =
    source?.source === 'live' ? 'Open-Meteo 即時預報' : source?.source === 'cache' ? '上次讀到的預報' : '內建預報快照（12/22 抓取）'
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
      <span>
        火燒雲指數 <b className="num text-[26px] text-ink">{f.score}</b>
        <span className="text-ink/70">／100</span>
      </span>
      <span className="flex items-center gap-1" aria-label={`等級：${f.level.label}`}>
        {['多半看不到', '乾淨', '值得', '火燒雲'].map((n, i) => (
          <span
            key={n}
            className="h-2 w-7 rounded-full"
            style={{ background: i <= idx ? ['#8b8fa3', '#ffc14a', '#ff6a2b', '#e2264d'][i] : 'rgb(255 255 255 / 0.22)' }}
          />
        ))}
        <span className="ml-1.5">{f.level.label}</span>
      </span>
      <span>
        日落 <b className="num text-[19px]">{sunset}</b>
      </span>
      <span className="text-[13px] text-ink/75">資料：{src}</span>
    </div>
  )
}

function Action(p: Props & { label: string }) {
  if (p.selected !== p.target)
    return (
      <div className="mt-6 flex flex-wrap items-center gap-3 text-[15px]">
        <span className="text-ink/85">只能替最近一次的傍晚打卡。</span>
        <button onClick={p.onPickTarget} className="min-h-11 rounded-full border border-ink/40 bg-black/20 px-4">
          回到{dayLabel(p.target, p.today)}
        </button>
      </div>
    )
  const count = p.goingCount
  const tonight = p.target === p.today ? '今晚' : '明天傍晚'
  if (p.mode === 'firebase' && !p.user)
    return (
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button onClick={p.onSignIn} className="min-h-12 rounded-full bg-accent px-6 text-[16px] font-semibold text-[var(--accent-ink)]">
          登入後打卡：{tonight}我會去
        </button>
        <span className="text-[15px] text-ink/85">登入後就能看看還有誰會去</span>
      </div>
    )
  if (p.mine)
    return (
      <div className="mt-6 flex flex-wrap items-center gap-3 text-[15px]">
        <span className="rounded-full bg-black/30 px-4 py-2.5">
          你已打卡：<b>{p.mine.spot}</b>，和另外 {Math.max(0, count - 1)} 人一起
        </span>
        <button onClick={p.onCancel} disabled={p.busy} className="min-h-11 rounded-full px-3 underline disabled:opacity-50">
          取消打卡
        </button>
      </div>
    )
  const hot = (p.forecast?.score ?? 0) >= 55
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
      <BorderBeam size="md" colorVariant="sunset" theme="dark" active={hot && !p.reduced} strength={0.9} borderRadius={999}>
        <ClickSpark sparkColor={['#ffd27a', '#ff6a2b', '#e2264d']} sparkCount={12} sparkRadius={34} shape="star" className="rounded-full">
          <button
            onClick={p.onCheckIn}
            disabled={p.busy}
            className="relative min-h-12 rounded-full bg-accent px-6 text-[16px] font-semibold text-[var(--accent-ink)] shadow-[0_6px_20px_rgb(0_0_0/0.3)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {p.busy ? '打卡中…' : `${tonight}我會去西子灣海堤`}
          </button>
        </ClickSpark>
      </BorderBeam>
      <span className="text-[15px] text-ink/90">
        已有 <b className="num text-[19px]">{count}</b> 人會去・
        <a href="#crowd">改去別的地點</a>
      </span>
    </div>
  )
}

function Scrubber({
  selected,
  label,
  now,
  preview,
  setPreview,
  altitude,
}: {
  selected: string
  label: string
  now: Date
  preview: number | null
  setPreview: (v: number | null) => void
  altitude: number
}) {
  const t = duskTimes(selected)
  const step = 60e3
  const min = Math.floor((t.goldenStart.getTime() - 100 * 60e3) / (10 * step)) * 10 * step
  const max = Math.ceil((t.blueEnd.getTime() + 25 * 60e3) / (10 * step)) * 10 * step
  const nowIn = now.getTime() >= min && now.getTime() <= max
  const value = preview ?? Math.min(max, Math.max(min, now.getTime()))
  const pct = (v: number) => ((v - min) / (max - min)) * 100
  const bands = [
    { from: t.goldenStart, to: t.sunset, c: '#ffc14a', n: '黃金時刻' },
    { from: t.sunset, to: t.glowEnd, c: '#ff5a2a', n: '火燒雲' },
    { from: t.glowEnd, to: t.blueEnd, c: '#5b6bc8', n: '藍調' },
  ]
  const hours: number[] = []
  for (let h = Math.ceil(min / 36e5) * 36e5; h <= max; h += 36e5) hours.push(h)

  return (
    <div className="band bg-[color-mix(in_oklab,var(--land)_70%,black)] pt-3 pb-[92px]">
      <div className="wrap">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <label htmlFor="scrub" className="text-[15px]">
            {preview ? (
              <>
                預覽 <b className="num text-[19px]">{hhmm(new Date(preview))}</b>・太陽高度{' '}
                <span className="num">{altitude.toFixed(1)}°</span>
              </>
            ) : nowIn ? (
              <>現在的天空・拖曳太陽，看{label}傍晚怎麼變</>
            ) : (
              <>拖曳太陽，預覽{label}傍晚的天空（現在 {hhmm(now)}）</>
            )}
          </label>
          {preview && (
            <button onClick={() => setPreview(null)} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] underline">
              <RotateCcw className="size-4" /> 回到現在
            </button>
          )}
        </div>
        <div className="relative mt-1">
          <div className="absolute inset-x-[13px] top-[19px] h-1.5 rounded-full bg-ink/15">
            {bands.map((b) => (
              <span
                key={b.n}
                className="absolute inset-y-0 rounded-full"
                style={{ left: `${pct(b.from.getTime())}%`, width: `${pct(b.to.getTime()) - pct(b.from.getTime())}%`, background: b.c }}
              />
            ))}
          </div>
          <input
            id="scrub"
            className="scrub relative"
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => setPreview(Number(e.target.value))}
            aria-valuetext={hhmm(new Date(value))}
          />
          <div className="relative mx-[13px] h-5 text-[13px] text-ink/75">
            {hours.map((h) => (
              <span key={h} className="num absolute -translate-x-1/2" style={{ left: `${pct(h)}%` }}>
                {hhmm(new Date(h))}
              </span>
            ))}
          </div>
          <div className="relative mx-[13px] mt-1 hidden h-5 text-[13px] sm:block">
            {bands.map((b) => (
              <span key={b.n} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${(pct(b.from.getTime()) + pct(b.to.getTime())) / 2}%`, color: b.c }}>
                {b.n}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
