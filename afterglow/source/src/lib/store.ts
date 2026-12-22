// 資料層：有 Firebase 設定時用 Firebase Auth + Firestore；
// 沒有設定（例如第一次 clone 下來、或在預覽環境）時自動切到「示範模式」，資料只存在這台裝置。

export type User = { uid: string; name: string; photo: string | null; demo: boolean }

export type EntryInput = {
  date: string // yyyy-mm-dd
  spot: string
  rating: number // 1–5：實際有多美
  colors: string[]
  note: string
  predicted: number | null // 當天的火燒雲指數（記錄時自動帶入）
}
export type Entry = EntryInput & { id: string; createdAt: number; updatedAt: number }

export type Checkin = { uid: string; name: string; spot: string; date: string; createdAt: number; sample?: boolean }

export const SPOTS = ['西子灣海堤', '打狗英國領事館', '旗津海岸', '柴山步道', '其他地方'] as const

export const COLORS = [
  { id: 'gold', name: '金黃', hex: '#ffc14a' },
  { id: 'orange', name: '橘紅', hex: '#ff6a2b' },
  { id: 'crimson', name: '火燒雲', hex: '#e2264d' },
  { id: 'pink', name: '粉紫', hex: '#c2649a' },
  { id: 'blue', name: '藍調', hex: '#4b5ba8' },
  { id: 'grey', name: '灰濛', hex: '#8b8fa3' },
] as const

type Unsub = () => void

export interface Store {
  mode: 'firebase' | 'demo'
  onAuth(cb: (u: User | null) => void): Unsub
  signIn(): Promise<void>
  signOut(): Promise<void>
  watchEntries(uid: string, cb: (list: Entry[]) => void, onError: (msg: string) => void): Unsub
  addEntry(uid: string, e: EntryInput): Promise<string>
  updateEntry(uid: string, id: string, e: EntryInput): Promise<void>
  deleteEntry(uid: string, id: string): Promise<void>
  restoreEntry(uid: string, e: Entry): Promise<void>
  watchCheckins(date: string, cb: (list: Checkin[]) => void, onError: (msg: string) => void): Unsub
  checkIn(u: User, date: string, spot: string): Promise<void>
  cancelCheckIn(u: User, date: string): Promise<void>
}

/** 把 Firebase 的錯誤代碼翻成白話 */
export function friendlyError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  if (code.includes('popup-closed')) return '登入視窗被關掉了，再按一次「登入」就好。'
  if (code.includes('popup-blocked')) return '瀏覽器擋下了登入視窗，請允許這個網站開啟彈出視窗。'
  if (code.includes('network')) return '網路好像斷了，恢復連線後再試一次。'
  if (code.includes('permission-denied')) return '沒有權限讀寫這筆資料，請重新登入。'
  if (code.includes('unavailable')) return '暫時連不上雲端資料庫，稍後會自動重試。'
  return '出了點問題，請再試一次。'
}

// ---------------- 示範模式 ----------------

const LS = 'afterglow:demo:v1'
type DemoDB = { entries: Entry[]; checkins: Checkin[] }

function readDB(): DemoDB {
  try {
    const raw = localStorage.getItem(LS)
    if (raw) return JSON.parse(raw) as DemoDB
  } catch {
    /* 沒有 localStorage 時就只存在記憶體 */
  }
  return { entries: [], checkins: [] }
}

function createDemoStore(): Store {
  let db = readDB()
  const user: User = { uid: 'demo-user', name: '你', photo: null, demo: true }
  const subs = new Set<() => void>()
  const save = () => {
    try {
      localStorage.setItem(LS, JSON.stringify(db))
    } catch {
      /* 忽略 */
    }
    subs.forEach((f) => f())
  }
  const id = () => Math.random().toString(36).slice(2, 10)
  const listen = (f: () => void) => {
    subs.add(f)
    f()
    return () => void subs.delete(f)
  }
  // 讓「今晚誰會去」在示範模式也有畫面：幾筆標示為示範的打卡
  const samples = (date: string): Checkin[] =>
    [
      ['阿哲', '西子灣海堤', 50],
      ['海科院 Yuki', '西子灣海堤', 41],
      ['騎車路過的小林', '旗津海岸', 33],
      ['攝影社 Ken', '柴山步道', 28],
      ['Mia', '打狗英國領事館', 19],
      ['剛下課的 Leo', '西子灣海堤', 9],
    ].map(([name, spot, ago]) => ({
      uid: `sample-${name}`,
      name: name as string,
      spot: spot as string,
      date,
      createdAt: Date.now() - (ago as number) * 60e3,
      sample: true,
    }))

  return {
    mode: 'demo',
    onAuth: (cb) => {
      cb(user)
      return () => {}
    },
    signIn: async () => {},
    signOut: async () => {},
    watchEntries: (_uid, cb) =>
      listen(() => cb([...db.entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt))),
    addEntry: async (_uid, e) => {
      const now = Date.now()
      const entry = { ...e, id: id(), createdAt: now, updatedAt: now }
      db = { ...db, entries: [entry, ...db.entries] }
      save()
      return entry.id
    },
    updateEntry: async (_uid, eid, e) => {
      db = { ...db, entries: db.entries.map((x) => (x.id === eid ? { ...x, ...e, updatedAt: Date.now() } : x)) }
      save()
    },
    deleteEntry: async (_uid, eid) => {
      db = { ...db, entries: db.entries.filter((x) => x.id !== eid) }
      save()
    },
    restoreEntry: async (_uid, e) => {
      db = { ...db, entries: [e, ...db.entries.filter((x) => x.id !== e.id)] }
      save()
    },
    watchCheckins: (date, cb) =>
      listen(() =>
        cb([...samples(date), ...db.checkins.filter((c) => c.date === date)].sort((a, b) => b.createdAt - a.createdAt)),
      ),
    checkIn: async (u, date, spot) => {
      const rest = db.checkins.filter((c) => !(c.uid === u.uid && c.date === date))
      db = { ...db, checkins: [...rest, { uid: u.uid, name: u.name, spot, date, createdAt: Date.now() }] }
      save()
    },
    cancelCheckIn: async (u, date) => {
      db = { ...db, checkins: db.checkins.filter((c) => !(c.uid === u.uid && c.date === date)) }
      save()
    },
  }
}

// ---------------- Firebase 模式 ----------------

const env = import.meta.env
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
}

export const hasFirebase = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId)

async function createFirebaseStore(): Promise<Store> {
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ])
  const app = initializeApp(firebaseConfig)
  const a = auth.getAuth(app)
  const db = fs.getFirestore(app)
  const toUser = (u: import('firebase/auth').User): User => ({
    uid: u.uid,
    name: u.displayName?.split(' ')[0] || '匿名觀測者',
    photo: u.photoURL,
    demo: false,
  })
  const entries = (uid: string) => fs.collection(db, 'users', uid, 'entries')
  const ms = (v: unknown) => (v && typeof (v as { toMillis?: () => number }).toMillis === 'function' ? (v as { toMillis: () => number }).toMillis() : Date.now())

  return {
    mode: 'firebase',
    onAuth: (cb) => auth.onAuthStateChanged(a, (u) => cb(u ? toUser(u) : null)),
    signIn: async () => {
      await auth.signInWithPopup(a, new auth.GoogleAuthProvider())
    },
    signOut: () => auth.signOut(a),
    watchEntries: (uid, cb, onError) =>
      fs.onSnapshot(
        fs.query(entries(uid), fs.orderBy('date', 'desc')),
        (snap) =>
          cb(
            snap.docs.map((d) => {
              const x = d.data()
              return { ...(x as EntryInput), id: d.id, createdAt: ms(x.createdAt), updatedAt: ms(x.updatedAt) }
            }),
          ),
        (err) => onError(friendlyError(err)),
      ),
    addEntry: async (uid, e) => {
      const ref = await fs.addDoc(entries(uid), { ...e, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() })
      return ref.id
    },
    updateEntry: (uid, id, e) => fs.updateDoc(fs.doc(entries(uid), id), { ...e, updatedAt: fs.serverTimestamp() }),
    deleteEntry: (uid, id) => fs.deleteDoc(fs.doc(entries(uid), id)),
    restoreEntry: async (uid, e) => {
      const { id, createdAt, ...rest } = e
      await fs.setDoc(fs.doc(entries(uid), id), {
        ...rest,
        createdAt: fs.Timestamp.fromMillis(createdAt),
        updatedAt: fs.serverTimestamp(),
      })
    },
    watchCheckins: (date, cb, onError) =>
      fs.onSnapshot(
        fs.query(fs.collection(db, 'checkins'), fs.where('date', '==', date)),
        (snap) =>
          cb(
            snap.docs
              .map((d) => {
                const x = d.data()
                return { uid: x.uid, name: x.name, spot: x.spot, date: x.date, createdAt: ms(x.createdAt) } as Checkin
              })
              .sort((p, q) => q.createdAt - p.createdAt),
          ),
        (err) => onError(friendlyError(err)),
      ),
    // 文件 id 固定為「日期_uid」：同一天一個人只會有一筆，安全規則也靠它檢查
    checkIn: (u, date, spot) =>
      fs.setDoc(fs.doc(db, 'checkins', `${date}_${u.uid}`), {
        uid: u.uid,
        name: u.name,
        spot,
        date,
        createdAt: fs.serverTimestamp(),
      }),
    cancelCheckIn: (u, date) => fs.deleteDoc(fs.doc(db, 'checkins', `${date}_${u.uid}`)),
  }
}

let storePromise: Promise<Store> | null = null
export function getStore(): Promise<Store> {
  storePromise ??= hasFirebase ? createFirebaseStore().catch(() => createDemoStore()) : Promise.resolve(createDemoStore())
  return storePromise
}
