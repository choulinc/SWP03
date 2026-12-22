import { useState } from 'react'
import { Sunset, Moon, Sun } from 'lucide-react'
import {
  DynamicContainer,
  DynamicIsland,
  DynamicIslandProvider,
  useDynamicIslandSize,
} from '@/components/ui/dynamic-island'
import { SlidingNumber } from '@/components/ui/sliding-number'
import { useNow } from '@/hooks'
import { addDays, dateKeyOf, duskTimes, hhmm } from '@/lib/sun'

type Phase = { label: string; target: Date; icon: 'sun' | 'set' | 'moon' }

/** 現在處於傍晚的哪個階段、倒數到哪個時刻 */
export function phaseOf(now: Date): Phase {
  const today = dateKeyOf(now)
  const t = duskTimes(today)
  if (now < t.goldenStart) return { label: '日落倒數', target: t.sunset, icon: 'sun' }
  if (now < t.sunset) return { label: '黃金時刻・日落倒數', target: t.sunset, icon: 'set' }
  if (now < t.glowEnd) return { label: '火燒雲時段・剩下', target: t.glowEnd, icon: 'set' }
  if (now < t.blueEnd) return { label: '藍調時刻・剩下', target: t.blueEnd, icon: 'moon' }
  return { label: '明天日落倒數', target: duskTimes(addDays(today, 1)).sunset, icon: 'moon' }
}

function Countdown({ ms }: { ms: number }) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return (
    <span className="num inline-flex items-center text-[19px] leading-none font-semibold" aria-hidden>
      {h > 0 && (
        <>
          <SlidingNumber value={h} />
          <span className="px-px opacity-60">:</span>
        </>
      )}
      <SlidingNumber value={m} padStart />
      <span className="px-px opacity-60">:</span>
      <SlidingNumber value={sec} padStart />
    </span>
  )
}

function Inner() {
  const now = useNow(1000)
  const { state, dispatch } = useDynamicIslandSize()
  const [open, setOpen] = useState(false)
  const p = phaseOf(now)
  const left = p.target.getTime() - now.getTime()
  const day = dateKeyOf(p.target)
  const t = duskTimes(day)
  const Icon = p.icon === 'sun' ? Sun : p.icon === 'set' ? Sunset : Moon
  const mins = Math.round(left / 60000)
  const spoken = `${p.label} ${Math.floor(mins / 60)} 小時 ${mins % 60} 分鐘`

  const toggle = () => {
    setOpen(!open)
    dispatch({ type: 'SET_SIZE', newSize: open ? 'compactLong' : 'tall' })
  }

  return (
    <DynamicIsland id="status-island">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`${spoken}。${open ? '收合' : '展開'}今天傍晚的時刻表`}
        className="block size-full cursor-pointer rounded-[inherit] text-left"
      >
        {state.size === 'tall' ? (
          <DynamicContainer className="flex h-full flex-col justify-between p-5 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[14px] text-white/70">{p.label}</span>
              <Countdown ms={left} />
            </div>
            <ul className="mt-2 grid gap-1.5 text-[15px]">
              {[
                ['黃金時刻', t.goldenStart, '#ffd27a'],
                ['日落', t.sunset, '#ff6a2b'],
                ['火燒雲最常出現', t.glowEnd, '#e2264d'],
                ['藍調時刻結束', t.blueEnd, '#7b8be0'],
              ].map(([name, at, c]) => (
                <li key={name as string} className="flex items-center gap-2.5">
                  <span className="size-2.5 rounded-full" style={{ background: c as string }} />
                  <span className="flex-1 text-white/85">{name as string}</span>
                  <span className="num text-[17px]">{hhmm(at as Date)}</span>
                </li>
              ))}
            </ul>
          </DynamicContainer>
        ) : (
          <DynamicContainer className="flex h-full items-center justify-between gap-2 px-4 text-white">
            <Icon className="size-5 shrink-0 text-[#ffb36b]" aria-hidden />
            <span className="truncate text-[13px] text-white/75">{p.label}</span>
            <Countdown ms={left} />
          </DynamicContainer>
        )}
      </button>
    </DynamicIsland>
  )
}

export function StatusIsland() {
  return (
    <DynamicIslandProvider initialSize="compactLong">
      <Inner />
    </DynamicIslandProvider>
  )
}
