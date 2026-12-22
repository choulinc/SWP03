import { useEffect, useState } from 'react'
import { loadForecast, type ForecastResult } from '@/lib/forecast'
import { getStore, type Store, type User } from '@/lib/store'

/** 每隔 ms 更新一次的現在時間 */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

export const ROUTES = ['tonight', 'week', 'crowd', 'journal'] as const
export type Route = (typeof ROUTES)[number]

/** 前端路由：網址 #journal 這類簡單 hash，切換畫面不重新載入 */
export function useHashRoute(): Route {
  const read = (): Route => {
    const h = location.hash.slice(1) as Route
    return ROUTES.includes(h) ? h : 'tonight'
  }
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => setRoute(read())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return route
}

export function useForecast() {
  const [data, setData] = useState<ForecastResult | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    loadForecast(ac.signal).then(setData, () => {})
    return () => ac.abort()
  }, [tick])
  return { data, reload: () => setTick((t) => t + 1) }
}

export function useStore() {
  const [store, setStore] = useState<Store | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let unsub = () => {}
    getStore().then((s) => {
      setStore(s)
      unsub = s.onAuth((u) => {
        setUser(u)
        setReady(true)
      })
    })
    return () => unsub()
  }, [])
  return { store, user, ready }
}

export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}
