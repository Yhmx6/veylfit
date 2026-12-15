import { build } from 'esbuild'
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '../build/studio/web')
await mkdir(out, { recursive: true })
await build({
  absWorkingDir: here,
  entryPoints: ['src/main.tsx'],
  outfile: resolve(out, 'app.js'),
  bundle: true,
  minify: true,
  sourcemap: false,
  target: 'chrome109',
  loader: { '.svg': 'dataurl', '.woff2': 'dataurl', '.webp': 'dataurl' },
  platform: 'browser',
  format: 'iife',
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
})
await copyFile(resolve(here, 'index.html'), resolve(out, 'index.html'))
const notices = []
for (const name of ['react', 'react-dom', 'scheduler', 'lucide-react']) {
  const folder = resolve(here, 'node_modules', name)
  const info = JSON.parse(await readFile(resolve(folder, 'package.json'), 'utf8'))
  const text = await readFile(resolve(folder, 'LICENSE'), 'utf8')
  notices.push(name + ' ' + info.version + '\n' + text)
}
const noticeFile = resolve(here, '../licenses/studio/frontend.txt')
await mkdir(dirname(noticeFile), { recursive: true })
const body = notices.join('\n\n').replace(/\r\n/g, '\n').trim() + '\n'
if (process.argv.includes('--collect')) await writeFile(noticeFile, body)
else if (body !== (await readFile(noticeFile, 'utf8')))
  throw Error('前端组件版本或许可已改变，请审阅后重新收集。')
