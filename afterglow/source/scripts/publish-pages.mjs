// 把 dist/ 的建置結果複製到上一層資料夾，讓 GitHub Pages 直接提供網站。
// 只在「afterglow/source」這個結構下執行，避免不小心覆寫其他地方。
import { cpSync, rmSync } from 'node:fs'
import path from 'node:path'

const here = import.meta.dirname
const source = path.resolve(here, '..')
const site = path.resolve(source, '..')
if (path.basename(source) !== 'source' || path.basename(site) !== 'afterglow') {
  console.error('請在 afterglow/source 資料夾裡執行，網站會輸出到 afterglow/。')
  process.exit(1)
}
for (const f of ['index.html', 'assets', 'favicon.svg']) rmSync(path.join(site, f), { recursive: true, force: true })
cpSync(path.join(source, 'dist'), site, { recursive: true })
console.log('已更新', site)
