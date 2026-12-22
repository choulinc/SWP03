import { useEffect, useState } from 'react'
import { Pencil, Plus, Sun, Trash2 } from 'lucide-react'
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from '@/components/animate-ui/primitives/animate/tabs'
import {
  ExpandableScreen,
  ExpandableScreenContent,
  ExpandableScreenTrigger,
  useExpandableScreen,
} from '@/components/ui/expandable-screen'
import { Tilt } from '@/components/ui/tilt'
import { levelOf, type DayForecast } from '@/lib/forecast'
import { COLORS, SPOTS, type Entry, type EntryInput } from '@/lib/store'
import { addDays, dateKeyOf, duskTimes, weekday } from '@/lib/sun'
import { cn } from '@/lib/utils'

type Props = {
  entries: Entry[]
  days: DayForecast[]
  loading: boolean
  signedIn: boolean
  onSignIn: () => void
  onSave: (e: EntryInput, id?: string) => Promise<void>
  onDelete: (e: Entry) => void
  reduced: boolean
}

/** 預報有沒有猜中：高分配上 4 顆以上、低分配上 3 顆以下，都算猜中 */
export function hit(e: Pick<Entry, 'predicted' | 'rating'>) {
  if (e.predicted == null) return null
  return e.predicted >= 55 ? e.rating >= 4 : e.rating <= 3
}

const FILTERS = [
  { id: 'all', name: '全部' },
  { id: 'best', name: '4 顆太陽以上' },
  { id: 'miss', name: '預報猜錯的' },
]

export function Journal(p: Props) {
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState<Entry | null>(null)
  const list = p.entries.filter((e) => (filter === 'best' ? e.rating >= 4 : filter === 'miss' ? hit(e) === false : true))
  const judged = p.entries.filter((e) => hit(e) !== null)
  const hits = judged.filter((e) => hit(e)).length
  const avg = p.entries.length ? p.entries.reduce((s, e) => s + e.rating, 0) / p.entries.length : 0

  return (
    <section id="journal" className="band py-[clamp(40px,6vw,80px)]">
      <ExpandableScreen layoutId="entry-form" triggerRadius="999px" contentRadius="24px" onExpandChange={(open) => !open && setEditing(null)}>
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-[clamp(34px,5vw,52px)] leading-[1.06] font-bold">我的夕陽日誌</h1>
              {p.entries.length > 0 ? (
                <p className="mt-3 text-[17px] text-soft">
                  看過 <b className="num text-[22px] text-ink">{p.entries.length}</b> 次・平均{' '}
                  <b className="num text-[22px] text-ink">{avg.toFixed(1)}</b> 顆太陽
                  {judged.length > 0 && (
                    <>
                      ・預報猜中 <b className="num text-[22px] text-ink">{hits}</b>／{judged.length} 次
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-3 text-[17px] text-soft">每看一次夕陽就記一筆，順便幫預報打分數。</p>
              )}
            </div>
            {p.signedIn && (
              <ExpandableScreenTrigger>
                <button type="button" className="flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-[16px] font-semibold text-[var(--accent-ink)]">
                  <Plus className="size-5" /> 記一筆夕陽
                </button>
              </ExpandableScreenTrigger>
            )}
          </div>

          {!p.signedIn ? (
            <div className="mt-10 rounded-2xl bg-panel p-8 text-[17px]">
              <p>日誌存在你自己的 Google 帳號底下，只有你看得到。</p>
              <button onClick={p.onSignIn} className="mt-4 min-h-12 rounded-full bg-ink px-6 font-medium text-ground">
                用 Google 登入
              </button>
            </div>
          ) : (
            <>
              <Tabs value={filter} onValueChange={setFilter} className="mt-8">
                <TabsHighlight className="absolute inset-0 z-0 rounded-full bg-ink">
                  <TabsList className="inline-flex flex-wrap gap-1 rounded-full border border-line p-1" aria-label="篩選紀錄">
                    {FILTERS.map((f) => (
                      <TabsHighlightItem key={f.id} value={f.id}>
                        <TabsTrigger
                          value={f.id}
                          aria-selected={filter === f.id}
                          className={cn(
                            'relative z-10 min-h-10 cursor-pointer rounded-full px-4 text-[15px] transition-colors',
                            filter === f.id ? 'text-ground' : 'text-soft',
                          )}
                        >
                          {f.name}
                        </TabsTrigger>
                      </TabsHighlightItem>
                    ))}
                  </TabsList>
                </TabsHighlight>
              </Tabs>

              {p.loading ? (
                <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="讀取中">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-80 animate-pulse rounded-2xl bg-panel" />
                  ))}
                </div>
              ) : list.length === 0 ? (
                <Empty filter={filter} total={p.entries.length} />
              ) : (
                <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((e) => (
                    <li key={e.id}>
                      <Postcard e={e} onEdit={() => setEditing(e)} onDelete={() => p.onDelete(e)} reduced={p.reduced} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>

        <ExpandableScreenContent className="bg-[color-mix(in_oklab,var(--ground)_88%,black)] text-ink" closeButtonClassName="text-ink hover:bg-ink/10">
          <EntryForm key={editing?.id ?? 'new'} editing={editing} days={p.days} entries={p.entries} onSave={p.onSave} />
        </ExpandableScreenContent>
      </ExpandableScreen>
    </section>
  )
}

function Empty({ filter, total }: { filter: string; total: number }) {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center text-[17px]">
      {total === 0 ? (
        <>
          <p>還沒有紀錄。</p>
          <p className="mt-2 text-soft">傍晚去看一次夕陽，回來按「記一筆夕陽」。</p>
        </>
      ) : (
        <p className="text-soft">{filter === 'miss' ? '目前預報都猜中，沒有猜錯的紀錄。' : '沒有符合這個篩選的紀錄。'}</p>
      )}
    </div>
  )
}

function Postcard({ e, onEdit, onDelete, reduced }: { e: Entry; onEdit: () => void; onDelete: () => void; reduced: boolean }) {
  const { expand } = useExpandableScreen()
  const cols = e.colors.length ? e.colors.map((id) => COLORS.find((c) => c.id === id)?.hex ?? '#888') : ['#8b8fa3']
  const sky = `linear-gradient(180deg, #1d2b5c 0%, ${cols.map((c, i) => `${c} ${30 + (i * 55) / Math.max(1, cols.length - 1 || 1)}%`).join(', ')})`
  const [, m, d] = e.date.split('-')
  const h = hit(e)
  const card = (
    <article className="overflow-hidden rounded-2xl bg-panel shadow-[0_10px_30px_rgb(0_0_0/0.25)]">
      <div className="relative h-40" style={{ background: sky }}>
        <span className="absolute bottom-[26%] left-[62%] size-9 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_40%_35%,#fffdf4,#ffd9a0_60%,#ff8a3d)]" />
        <span className="absolute inset-x-0 bottom-0 h-[28%] bg-[linear-gradient(#2a3150,#141832)]" />
        <div className="absolute top-3 left-4 text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.4)]">
          <div className="num text-[40px] leading-none font-bold">
            {Number(m)}.{d}
          </div>
          <div className="text-[14px]">週{weekday(e.date)}・{e.spot}</div>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex" aria-label={`實際 ${e.rating} 顆太陽`}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Sun key={i} className={cn('size-5', i <= e.rating ? 'fill-accent text-accent' : 'text-ink/25')} />
            ))}
          </span>
          {h !== null && (
            <span className={cn('rounded-full px-2.5 py-0.5 text-[13px]', h ? 'bg-ink/12' : 'bg-[#e2264d]/25')}>
              預報 {e.predicted} 分・{h ? '猜中' : '猜錯'}
            </span>
          )}
        </div>
        {e.colors.length > 0 && (
          <p className="mt-3 text-[14px] text-soft">{e.colors.map((id) => COLORS.find((c) => c.id === id)?.name).join('、')}</p>
        )}
        {e.note && <p className="mt-2 text-[16px] leading-relaxed [overflow-wrap:anywhere]">{e.note}</p>}
        <div className="mt-3 flex justify-end gap-1">
          <button
            onClick={() => {
              onEdit()
              expand()
            }}
            className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14px] hover:bg-ink/10"
          >
            <Pencil className="size-4" /> 編輯
          </button>
          <button onClick={onDelete} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14px] hover:bg-ink/10">
            <Trash2 className="size-4" /> 刪除
          </button>
        </div>
      </div>
    </article>
  )
  return reduced ? card : <Tilt rotationFactor={5}>{card}</Tilt>
}

/** 最近一次已經結束的傍晚：還沒日落就預設昨天 */
function lastDusk(now = new Date()) {
  const today = dateKeyOf(now)
  return now >= duskTimes(today).sunset ? today : addDays(today, -1)
}

function EntryForm({
  editing,
  days,
  entries,
  onSave,
}: {
  editing: Entry | null
  days: DayForecast[]
  entries: Entry[]
  onSave: (e: EntryInput, id?: string) => Promise<void>
}) {
  const { collapse } = useExpandableScreen()
  const today = dateKeyOf(new Date())
  const [date, setDate] = useState(editing?.date ?? lastDusk())
  const [spot, setSpot] = useState(editing?.spot ?? entries[0]?.spot ?? SPOTS[0])
  const [rating, setRating] = useState(editing?.rating ?? 0)
  const [colors, setColors] = useState<string[]>(editing?.colors ?? [])
  const [note, setNote] = useState(editing?.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<string | null>(null)

  const fc = days.find((d) => d.date === date)
  const predicted = editing && editing.date === date ? editing.predicted : (fc?.score ?? null)

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && collapse()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [collapse])

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const err: Record<string, string> = {}
    if (!date) err.date = '請選擇日期。'
    else if (date > today) err.date = '還沒發生的夕陽不能記錄，請選今天或之前的日期。'
    if (!rating) err.rating = '選一下實際有多美（1 到 5 顆太陽）。'
    setErrors(err)
    if (Object.keys(err).length) return
    setBusy(true)
    setFail(null)
    try {
      await onSave({ date, spot, rating, colors, note: note.trim(), predicted }, editing?.id)
      collapse()
    } catch (e) {
      setFail((e as Error).message || '儲存失敗，請再試一次。')
    } finally {
      setBusy(false)
    }
  }

  const ratingWords = ['', '很普通', '還可以', '不錯', '很美', '這輩子看過最美']

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-2xl gap-7 px-5 py-14 sm:px-8" noValidate>
      <h2 className="font-display text-[clamp(30px,5vw,44px)] leading-[1.1] font-bold">{editing ? '修改這筆紀錄' : '記一筆夕陽'}</h2>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-1.5 text-[15px]" htmlFor="entry-date">
          哪一天
          <input
            id="entry-date"
            type="date"
            max={today}
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              setErrors(({ date: _, ...rest }) => rest)
            }}
            aria-invalid={!!errors.date}
            aria-describedby="entry-date-msg"
            className="min-h-12 rounded-xl border border-line bg-ground px-3 text-ink"
          />
          <span id="entry-date-msg" className={cn('text-[14px]', errors.date ? 'text-[#ff8fa3]' : 'text-soft')}>
            {errors.date ??
              (predicted != null ? `當天預報 ${predicted} 分（${levelOf(predicted).label}），會一起存下來。` : '這天不在預報範圍內，不會記錄預報分數。')}
          </span>
        </label>
        <label className="grid content-start gap-1.5 text-[15px]" htmlFor="entry-spot">
          在哪裡看
          <select id="entry-spot" value={spot} onChange={(e) => setSpot(e.target.value)} className="min-h-12 rounded-xl border border-line bg-ground px-3 text-ink">
            {SPOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="grid gap-2">
        <legend className="text-[15px]">實際有多美</legend>
        <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-describedby="entry-rating-msg">
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={rating === i}
              aria-label={`${i} 顆太陽：${ratingWords[i]}`}
              onClick={() => {
                setRating(i)
                setErrors(({ rating: _, ...rest }) => rest)
              }}
              className="grid size-12 place-items-center rounded-full hover:bg-ink/10"
            >
              <Sun className={cn('size-8 transition-colors', i <= rating ? 'fill-accent text-accent' : 'text-ink/30')} />
            </button>
          ))}
          <span className="ml-2 text-[16px]">{ratingWords[rating]}</span>
        </div>
        <span id="entry-rating-msg" className="text-[14px] text-[#ff8fa3]">
          {errors.rating}
        </span>
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="text-[15px]">天空出現哪些顏色（可複選）</legend>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => {
            const on = colors.includes(c.id)
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setColors(on ? colors.filter((x) => x !== c.id) : [...colors, c.id])}
                className={cn('flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px]', on ? 'border-ink bg-ink/12' : 'border-line')}
              >
                <span className="size-4 rounded-full" style={{ background: c.hex }} />
                {c.name}
              </button>
            )
          })}
        </div>
      </fieldset>

      <label className="grid gap-1.5 text-[15px]" htmlFor="entry-note">
        一句話
        <textarea
          id="entry-note"
          rows={3}
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="例：雲在最後五分鐘突然燒起來，海堤上大家一起拍照。"
          className="rounded-xl border border-line bg-ground px-3 py-2.5 text-ink placeholder:text-soft"
        />
        <span className="text-right text-[13px] text-soft">{note.length}／200</span>
      </label>

      {fail && <p className="rounded-lg bg-[#e2264d]/20 px-4 py-2 text-[15px]">{fail}</p>}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="min-h-12 rounded-full bg-accent px-7 text-[16px] font-semibold text-[var(--accent-ink)] disabled:opacity-60">
          {busy ? '儲存中…' : editing ? '儲存修改' : '記下來'}
        </button>
        <button type="button" onClick={collapse} className="min-h-12 rounded-full px-5 text-[16px] underline">
          取消
        </button>
      </div>
    </form>
  )
}
