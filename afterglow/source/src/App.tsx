import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { CalendarDays, NotebookPen, Sunset, Users } from 'lucide-react'
import { Hero, TopBar } from '@/components/Hero'
import { Journal } from '@/components/Journal'
import { Scene } from '@/components/scene/Scene'
import { Crowd, Explain, Week } from '@/components/Sections'
import { FloatingDock } from '@/components/ui/floating-dock'
import { useForecast, useHashRoute, useNow, useReducedMotion, useStore } from '@/hooks'
import { skyPalette } from '@/lib/sky'
import { friendlyError, type Checkin, type Entry, type EntryInput } from '@/lib/store'
import { dateKeyOf, dayLabel, duskTimes, sunPosition, targetDay } from '@/lib/sun'

type Toast = { msg: string; action?: { label: string; run: () => void } }

export default function App() {
  const now = useNow(20_000)
  const route = useHashRoute()
  const reduced = useReducedMotion()
  const { data } = useForecast()
  const { store, user, ready } = useStore()

  const today = dateKeyOf(now)
  const target = targetDay(now)
  const [picked, setPicked] = useState<string | null>(null)
  const selected = picked ?? target
  const [preview, setPreview] = useState<number | null>(null)
  // 今天的傍晚已經過了，就只列明天起的預報
  const days = useMemo(() => (data?.days ?? []).filter((d) => d.date >= target), [data, target])
  const f = days.find((d) => d.date === selected) ?? null

  // 換一天就回到「現在」
  const pick = useCallback((d: string) => {
    setPicked(d)
    setPreview(null)
  }, [])

  // ---- 整個介面的顏色跟著天空走 ----
  const when = preview ? new Date(preview) : now
  const pal = skyPalette(sunPosition(when).altitude, f ? f.score / 100 : 0.5)
  useEffect(() => {
    const r = document.documentElement.style
    r.setProperty('--ground', pal.ground)
    r.setProperty('--ink', pal.ink)
    r.setProperty('--accent', pal.accent)
    r.setProperty('--glow', pal.glow)
    r.setProperty('--sea', pal.sea)
    r.setProperty('--land', pal.land)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', pal.zenith)
  }, [pal.ground, pal.ink, pal.accent, pal.glow, pal.sea, pal.land, pal.zenith])

  // ---- 提示訊息 ----
  const [toast, setToast] = useState<Toast | null>(null)

  // ---- 打卡（即時） ----
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [crowdError, setCrowdError] = useState<string | null>(null)
  useEffect(() => {
    // 打卡名單只給登入的人看（安全規則也這樣限制）
    if (!store || !user) {
      setCheckins([])
      return
    }
    setCrowdError(null)
    return store.watchCheckins(target, setCheckins, setCrowdError)
  }, [store, user, target])
  const mine = user ? (checkins.find((c) => c.uid === user.uid) ?? null) : null
  const people = useMemo(
    () => checkins.filter((c) => c.spot === '西子灣海堤').map((c) => ({ uid: c.uid, mine: c.uid === user?.uid })),
    [checkins, user],
  )

  // ---- 日誌 ----
  const [entries, setEntries] = useState<Entry[]>([])
  const [entriesLoading, setEntriesLoading] = useState(true)
  useEffect(() => {
    if (!store || !user) {
      setEntries([])
      return
    }
    setEntriesLoading(true)
    return store.watchEntries(
      user.uid,
      (list) => {
        setEntries(list)
        setEntriesLoading(false)
      },
      (msg) => {
        setEntriesLoading(false)
        setToast({ msg })
      },
    )
  }, [store, user])

  // ---- 提示訊息（toast 的計時在下面） ----
  const timer = useRef(0)
  useEffect(() => {
    if (!toast) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), toast.action ? 7000 : 4000)
    return () => window.clearTimeout(timer.current)
  }, [toast])

  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    try {
      await fn()
      if (ok) setToast({ msg: ok })
    } catch (e) {
      setToast({ msg: friendlyError(e) })
    } finally {
      setBusy(false)
    }
  }
  const tonight = target === today ? '今晚' : '明天傍晚'
  const signIn = () => store && run(() => store.signIn())
  const signOut = () => store && run(() => store.signOut(), '已登出')
  const checkIn = (spot = '西子灣海堤') => store && user && run(() => store.checkIn(user, target, spot), `打卡成功：${tonight}在${spot}見`)
  const cancel = () => store && user && run(() => store.cancelCheckIn(user, target), '已取消打卡')

  const save = async (e: EntryInput, id?: string) => {
    if (!store || !user) throw new Error('請先登入')
    try {
      if (id) await store.updateEntry(user.uid, id, e)
      else await store.addEntry(user.uid, e)
      setToast({ msg: id ? '已儲存修改' : `已記下 ${e.date.slice(5).replace('-', '/')} 的夕陽` })
    } catch (err) {
      throw new Error(friendlyError(err))
    }
  }
  const remove = (e: Entry) =>
    store &&
    user &&
    run(async () => {
      await store.deleteEntry(user.uid, e.id)
      setToast({ msg: '已刪除一筆紀錄', action: { label: '復原', run: () => run(() => store.restoreEntry(user.uid, e), '已復原') } })
    })

  // 從日誌回到 #week、#crowd 時，等畫面出現再捲過去
  useEffect(() => {
    if (route === 'week' || route === 'crowd') document.getElementById(route)?.scrollIntoView()
    if (route === 'journal' || route === 'tonight') window.scrollTo({ top: 0 })
  }, [route])

  // 捲動時標示目前看到哪一段
  const [section, setSection] = useState<'tonight' | 'week' | 'crowd'>('tonight')
  useEffect(() => {
    if (route === 'journal') return
    const ids = ['tonight', 'why', 'week', 'crowd'] as const
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) {
          if (!e.isIntersecting) continue
          const id = e.target.id
          setSection(id === 'why' ? 'tonight' : (id as 'tonight' | 'week' | 'crowd'))
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [route, days.length])
  const at = route === 'journal' ? 'journal' : section

  const dock = [
    { title: '今晚', href: '#tonight', icon: <Sunset className="size-full" />, active: at === 'tonight' },
    { title: '七天', href: '#week', icon: <CalendarDays className="size-full" />, active: at === 'week' },
    { title: '誰會去', href: '#crowd', icon: <Users className="size-full" />, active: at === 'crowd' },
    { title: '日誌', href: '#journal', icon: <NotebookPen className="size-full" />, active: at === 'journal' },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-ground">
        跳到主要內容
      </a>
      {route === 'journal' ? (
        <>
          <header className="relative h-[clamp(220px,34svh,340px)] overflow-hidden">
            <Scene when={now} sunsetAt={duskTimes(today).sunset} clouds={f?.clouds ?? null} vivid={f ? f.score / 100 : 0.5} people={[]} reduced={reduced} />
            <TopBar user={user} mode={store?.mode ?? null} onSignIn={signIn} onSignOut={signOut} />
          </header>
          <main id="main">
            <Journal
              entries={entries}
              days={data?.days ?? []}
              loading={!ready || entriesLoading}
              signedIn={!!user}
              onSignIn={signIn}
              onSave={save}
              onDelete={remove}
              reduced={reduced}
            />
          </main>
        </>
      ) : (
        <>
          <Hero
            now={now}
            selected={selected}
            today={today}
            target={target}
            forecast={f}
            source={data}
            preview={preview}
            setPreview={setPreview}
            onPickTarget={() => pick(target)}
            people={people}
            goingCount={checkins.length}
            user={user}
            mode={store?.mode ?? null}
            onSignIn={signIn}
            onSignOut={signOut}
            mine={mine}
            onCheckIn={() => checkIn()}
            onCancel={cancel}
            busy={busy}
            reduced={reduced}
          />
          <main id="main">
            <Explain f={f} label={dayLabel(selected, today)} />
            <Week days={days} selected={selected} today={today} onSelect={pick} source={data} />
            <Crowd
              list={checkins}
              user={user}
              mine={mine}
              title={tonight}
              canCheckIn={!!user}
              onCheckIn={(s) => checkIn(s)}
              onCancel={cancel}
              busy={busy}
              live={store?.mode === 'firebase'}
              error={crowdError}
            />
          </main>
        </>
      )}

      <footer className="band border-t border-line pt-10 pb-36 text-[14px] text-soft">
        <div className="wrap flex flex-wrap justify-between gap-6">
          <p className="max-w-[40em]">
            餘暉・西子灣夕照預報。雲層資料來自{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
            ，太陽位置在你的瀏覽器裡即時計算。火燒雲指數是實驗性估算，不代表氣象局預報。
          </p>
          <p>{store?.mode === 'demo' ? '示範模式：日誌與打卡只存在這台裝置。' : '登入後資料存在 Firebase。'}</p>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pb-[env(safe-area-inset-bottom)]">
        <FloatingDock items={dock} mobileClassName="w-full max-w-md" />
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-28">
        {toast && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-[15px] text-ground shadow-[0_10px_30px_rgb(0_0_0/0.35)]">
            {toast.msg}
            {toast.action ? (
              <button
                onClick={() => {
                  toast.action!.run()
                  setToast(null)
                }}
                className="min-h-10 rounded-full bg-ground px-4 font-medium text-ink"
              >
                {toast.action.label}
              </button>
            ) : (
              <span className="w-3" />
            )}
          </div>
        )}
      </div>
    </MotionConfig>
  )
}
