import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ui = dirname(fileURLToPath(import.meta.url))
const showcase = process.argv.includes('--site')
const root = resolve(ui, '..')
const read = (path) => readFile(resolve(root, path), 'utf8')
const assets = resolve(root, 'src/veylfit/studio_assets')
const samples = JSON.parse(await read('src/veylfit/studio_assets/examples.json'))
const manifest = JSON.parse(await read('packaging/assets-manifest.json'))
const sources = {}
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
for (const p of samples) {
  if (!/^example-(counter|daily|lookbook)-[a-z]+$/.test(p.id)) throw Error('Unexpected catalogue entry')
  const name = 'pieces/' + p.id.slice(8) + '.webp'
  const data = await readFile(resolve(assets, name))
  const key = sha(data)
  if (manifest['studio_assets/' + name].sha256 !== key) throw Error('Sample image mismatch')
  sources[key] = 'data:image/webp;base64,' + data.toString('base64')
  Object.assign(p, {
    asset: key,
    original: key,
    revision: 1,
    favorite: false,
    ownership: 'sample',
    details: [],
    sourceType: 'flat',
    archived: false,
    created: 'example',
    modified: 'example',
    brand: '',
    purchase: '',
    labelSize: '',
  })
}
const notices =
  (await read('LICENSE')) +
  '\n\n' +
  (await read('licenses/studio/frontend.txt')) +
  '\n\nVeylfit Display · Noto Serif SC subset · (c) 2017-2024 Adobe\n' +
  (await read('licenses/studio/notoserifsc/OFL.txt'))
const version = JSON.parse(await read('ui/package.json')).version
const bundle = await build({
  absWorkingDir: ui,
  entryPoints: ['src/Guide.tsx'],
  bundle: true,
  minify: true,
  write: false,
  target: 'chrome109',
  format: 'iife',
  platform: 'browser',
  loader: { '.svg': 'dataurl', '.woff2': 'dataurl', '.webp': 'dataurl' },
  legalComments: 'inline',
  outfile: 'guide.js',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const js = bundle.outputFiles.find((f) => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script')
const css = bundle.outputFiles.find((f) => f.path.endsWith('.css')).text
const data = JSON.stringify({ samples, sources, version, notices, showcase }).replace(/</g, '\\u003c')
const hash = createHash('sha256').update(js).digest('base64')
const mark = (await readFile(resolve(ui, 'art/mark.svg'))).toString('base64')
const title = showcase ? '映衣间 · 不同身形，同角度看穿搭' : '映衣间 · 离线试穿对照与使用指引'
const doc =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-" +
  hash +
  "'; connect-src 'none'; form-action 'none'; base-uri 'none'\">" +
  '<title>' +
  title +
  '</title><meta name="theme-color" content="#772738">' +
  '<meta name="description" content="走路、坐下、抬手、站立。同一个人、同一个角度，比较两款衣服。四组虚拟示例可直接体验，不需要提交照片。">' +
  '<link rel="icon" href="data:image/svg+xml;base64,' +
  mark +
  '"><style>' +
  css +
  '</style></head><body><div id="root">正在打开试衣间…</div>' +
  '<noscript>请在启用 JavaScript 的现代浏览器中打开这份本机试搭手册。</noscript>' +
  '<script id="guide-data" type="application/json">' +
  data +
  '</script><script>' +
  js +
  '</script></body></html>'
const dest = resolve(root, showcase ? 'build/site' : 'build/guide')
await mkdir(dest, { recursive: true })
await writeFile(resolve(dest, showcase ? 'index.html' : '快速上手.html'), doc)
if (showcase) await writeFile(resolve(dest, '.nojekyll'), '')
else {
  const windows=await read('docs/Windows使用说明.md')
  await writeFile(resolve(dest,'Windows使用说明.md'),windows
    .replaceAll('](media/','](docs/media/')
    .replaceAll('](隐私与资产边界.md)','](docs/隐私与资产边界.md)'))
  // Keep links to source-only documents usable from the installation directory.
  const installed=(await read('README.md')).replace(/\]\((docs\/(?!media\/|Windows使用说明|隐私与资产边界)[^)]+\.md|DESIGN\.md|CHANGELOG\.md)\)/g,
    (_,file)=>'](https://github.com/Yhmx6/veylfit/blob/v'+version+'/'+file+')')
  await writeFile(resolve(dest,'README.md'), installed)
}
console.log(
  '已打包' +
    (showcase ? '静态演示页' : '离线试搭手册') +
    '，含 ' +
    samples.length +
    ' 件通用衣物和本地许可。',
)
