// Compose the public project cover and pack a named list of isolated UI captures.
// This command writes to build/showcase for review, never directly into docs.
import { chromium } from 'playwright'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import sharp from 'sharp'
import { createHash } from 'node:crypto'

const here = dirname(fileURLToPath(import.meta.url)),
  root = resolve(here, '../..')
const assets = resolve(root, 'src/veylfit/studio_assets')
const out = resolve(root, 'build/showcase')
const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null)
const hash = (data) => createHash('sha256').update(data).digest('hex')
const index = JSON.parse(await readFile(resolve(root, 'packaging/assets-manifest.json'), 'utf8'))
await mkdir(out, { recursive: true })
const binary = async (relative, mime) => {
  const data = await readFile(resolve(assets, relative))
  if (index['studio_assets/' + relative]?.sha256 !== hash(data)) throw Error('Unreviewed artwork')
  return 'data:' + mime + ';base64,' + data.toString('base64')
}

const manifest = {}
async function publish(name, bytes, origin) {
  for (const [filename, data] of [
    [name, bytes],
    [name + '.json', Buffer.from(JSON.stringify({ prompt: origin }, null, 2) + '\n')],
  ]) {
    await writeFile(resolve(out, filename), data)
    manifest['docs/media/' + filename] = { bytes: data.length, sha256: hash(data) }
  }
}
const pieces = [
  ['counter-trench', 731, 38, 418, 355, -7],
  ['counter-tee', 1221, 31, 265, 180, 7],
  ['counter-pants', 1195, 235, 296, 354, 6],
  ['counter-loafers', 975, 419, 161, 166, 15],
  ['counter-bag', 765, 419, 185, 161, -9],
]
const layers = []
for (const [id, x, y, w, h, r] of pieces) {
  layers.push(
    '<img alt="" src="' +
      (await binary('pieces/' + id + '.webp', 'image/webp')) +
      '" style="left:' +
      x +
      'px;top:' +
      y +
      'px;width:' +
      w +
      'px;height:' +
      h +
      'px;transform:rotate(' +
      r +
      'deg)">',
  )
}
const logo = 'data:image/svg+xml;base64,' + (await readFile(resolve(here, 'mark.svg'))).toString('base64')
const type = await binary('veylfit-display.woff2', 'font/woff2')
const browser = await chromium.launch({ headless: true, channel: process.env.VEYL_BROWSER || 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1680, height: 630 },
    locale: 'zh-CN',
    deviceScaleFactor: 1,
  })
  await page.route(/^https?:/i, (r) => r.abort())
  await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
    @font-face{font-family:Display;src:url("${type}") format("woff2");font-weight:500 740}
    *{box-sizing:border-box}
    body{margin:0;font-family:Display,SimSun,serif;overflow:hidden;background:#f8f3e9;color:#772738}
    header{position:absolute;left:97px;top:89px;display:flex;align-items:center;gap:28px;font-size:43px;font-weight:700;letter-spacing:.242em}
    header img{width:94px;height:94px}
    h1{font-size:153px;letter-spacing:.111em;font-weight:685;position:absolute;top:207px;left:93px;line-height:1.19;margin:0}
    p{position:absolute;top:421px;left:104px;letter-spacing:.05em;font-size:43px;font-weight:555;line-height:1.56;color:#392d28;margin:0}
    .strip{position:absolute;left:105px;top:535px;display:flex;gap:9px}
    .strip i{width:76px;height:12px}
    main img{position:absolute;object-fit:contain;filter:drop-shadow(0 8px 7px #5e43231f) drop-shadow(0 2px 2px #35271926)}
    .tag{position:absolute;font-size:24px;letter-spacing:.06em;border:1.5px solid #b7a081;background:#fffaf3;border-radius:7px;width:60px;height:40px;display:grid;place-items:center}
    .tag:before{content:"";display:block;position:absolute;left:100%;width:47px;height:2px;background:#a75356}
    .tag.a{left:650px;top:178px;background:#772738;border-color:#772738;color:white}
    .tag.b{left:1519px;top:353px;color:#413125}
    .tag.b:before{left:auto;right:100%;background:#b7a081;width:54px}
    .tag.shirt{top:94px}
    .tag.shoes{left:1154px;top:470px}
    .tag.shoes:before{width:31px}
    .tag.bag{left:650px;top:474px;color:#413125}
    .tag.bag:before{width:60px;background:#b7a081}
  </style><header><img alt="" src="${logo}"><span>VEYLFIT</span></header>
  <h1>映衣间</h1><p>换一件，看看一整套。</p>
  <div class="strip">${['#772738', '#ccad82', '#3b4f66', '#b26a3a', '#523529'].map((c) => '<i style="background:' + c + '"></i>').join('')}</div>
  <div class="tag a">01</div><div class="tag b shirt">02</div><div class="tag b">03</div>
  <div class="tag b shoes">04</div><div class="tag bag">05</div><main>${layers.join('')}</main>
  </html>`)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
  })
  const frame = await page.screenshot({ animations: 'disabled' })
  await publish(
    'cover.webp',
    await sharp(frame).webp({ quality: 94, effort: 5, smartSubsample: true }).toBuffer(),
    '映衣间项目封面。由 ui/art/showcase.mjs 排版，使用 ui/art/mark.svg、counter.svg 和随附的标题字体子集。',
  )
} finally {
  await browser.close()
}

const screens = arg('--screens')
if (screens) {
  // Intentionally omit any reference, result, filename and photo preview screen.
  const capture = [
    ['board', '01-board.png', '搭配台'],
    ['compare', '02-compare.png', '并排对照'],
    ['closet', '05-closet.png', '示例衣橱'],
    ['collection', '04-collection.png', '搭配册'],
    ['options', '06b-options.png', '一衣多搭'],
    ['assembly', '07b-assembly.png', '穿着位置预览'],
    ['scenes', '10-scenes.png', '场景与穿法选择'],
  ]
  for (const [name, file, caption] of capture) {
    const native = name === 'board' && arg('--board')
    const img = sharp(native || resolve(screens, file))
    const meta = await img.metadata()
    if (meta.format !== 'png' || meta.width < 1100 || meta.width / meta.height !== 1.6)
      throw Error('Review capture size: ' + name)
    const data = await img.webp({ lossless: true, effort: 4 }).toBuffer()
    await publish(
      name + '.webp',
      data,
      '映衣间 ' +
        caption +
        '。' +
        (native ? 'Windows 独立程序的 WebView2 窗口' : '工作室界面在 Chromium 的实际渲染') +
        '，隔离衣橱，使用本项目原创示例单品。',
    )
  }
  await writeFile(resolve(root, 'build/showcase-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
}
console.log('待审阅的展示文件共 ' + Object.keys(manifest).length + ' 份。')
