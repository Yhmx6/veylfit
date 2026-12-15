// Compose the lookbook cover and index only approved, isolated captures.
// Keep exports outside docs until a human has checked every screenshot.
import { chromium } from 'playwright'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url)),
  root = resolve(here, '../..')
const dir = resolve(root, 'build/portrait-showcase')
const shots = process.env.VEYL_ARTIFACTS || resolve(root, 'build/portrait-review')
const desktop = process.env.VEYL_ISOLATED_SCREEN
if (!desktop) throw Error('Set VEYL_ISOLATED_SCREEN to a reviewed Windows --studio-capture file.')
const marks = JSON.parse(await readFile(resolve(root, 'packaging/assets-manifest.json'), 'utf8'))
const hash = (b) => createHash('sha256').update(b).digest('hex')
const uri = (mime, b) => 'data:' + mime + ';base64,' + b.toString('base64')
const reviewed = async (name, mime = 'image/webp') => {
  const file = 'studio_assets/' + name
  const data = await readFile(resolve(root, 'src/veylfit', file))
  if (hash(data) !== marks[file]?.sha256) throw Error('Resource mismatch ' + name)
  return uri(mime, data)
}
const mark = uri('image/svg+xml', await readFile(resolve(here, 'mark.svg')))
const face = await reviewed('veylfit-display.woff2', 'font/woff2')
const manifest = {}
await mkdir(dir, { recursive: true })
async function save(name, bytes, origin) {
  const photo = await sharp(bytes).webp({ lossless: true, effort: 5 }).toBuffer()
  const meta = Buffer.from(
    JSON.stringify(
      {
        prompt:
          origin +
          ' 人像和服装是 OpenAI Imagegen 合成的虚构示例，源图与提示词见 src/veylfit/studio_assets/portraits/。',
      },
      null,
      2,
    ) + '\n',
  )
  for (const [suffix, buf] of [
    ['.webp', photo],
    ['.webp.json', meta],
  ]) {
    const file = name + suffix
    await writeFile(resolve(dir, file), buf)
    manifest['docs/media/' + file] = { bytes: buf.length, sha256: hash(buf) }
  }
  console.log(name, photo.length)
}
async function screenshot(file, w, h) {
  const buffer = await readFile(file)
  const { format, width, height } = await sharp(buffer).metadata()
  if (format !== 'png' || w !== width || h !== height)
    throw Error('Confirm the approved viewport before use: ' + w + ' × ' + h)
  return buffer
}

const scenes = [
  ['walk', 1, '走在街头', '#51584a'],
  ['cafe', 1, '坐下喝咖啡', '#942b3f'],
  ['books', 1, '伸手取书', '#985333'],
  ['studio', 2, '自然站立', '#b99c70'],
]
const prints = []
for (const [name, n, caption, tone] of scenes) {
  const photo = await reviewed('portraits/' + name + '.webp')
  prints.push(
    '<figure><div class="look" style="background-image:url(' +
      photo +
      ');background-position:' +
      n * 50 +
      '% 50%"></div>' +
      '<figcaption><i style="background:' +
      tone +
      '"></i>' +
      caption +
      '</figcaption></figure>',
  )
}
const frames = []
for (const key of ['walk', 'cafe', 'books']) {
  const screen = await screenshot(resolve(shots, 'phone-' + key + '.png'), 390, 950)
  frames.push('<img src="' + uri('image/png', screen) + '" alt="">')
}
const browser = await chromium.launch({ headless: true, channel: process.env.VEYL_BROWSER || 'chrome' })
try {
  const page = await browser.newPage({ locale: 'zh-CN', deviceScaleFactor: 1 })
  await page.route(/^https?:/i, (r) => r.abort())
  async function layout(width, height, css, html) {
    await page.setViewportSize({ width, height })
    await page.setContent(
      '<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>' +
        '@font-face{font-family:Display;src:url("' +
        face +
        '") format("woff2");font-weight:500 740}' +
        '*{box-sizing:border-box;margin:0}body{background:#f6f3eb;font-family:Display,SimSun,serif;color:#163e35}' +
        css +
        '</style><body>' +
        html +
        '</body></html>',
    )
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((i) => i.decode()))
      await Promise.all(
        [...document.querySelectorAll('.look')].map((n) => {
          const i = new Image()
          i.src = n.style.backgroundImage.slice(5, -2)
          return i.decode()
        }),
      )
      if (
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight
      )
        throw Error('Layout overflows')
    })
    return page.screenshot({ animations: 'disabled' })
  }
  const cover = await layout(
    1780,
    598,
    'body{display:flex;align-items:center;min-height:598px;padding:0 44px 0 70px;background:#f7f4ec}' +
      'header{display:flex;gap:21px;align-items:center;color:#772738;font-weight:700;letter-spacing:.25em;font-size:36px}' +
      'header img{width:75px;height:75px}section{flex:none;width:512px;align-self:stretch;padding-top:74px}' +
      'h1{font-size:132px;line-height:1.12;font-weight:680;letter-spacing:.095em;margin:47px 0 38px -6px}' +
      'p{font:500 39px/1.4 "Microsoft YaHei UI",sans-serif;letter-spacing:.06em;color:#33372f}' +
      'aside{display:flex;align-items:center;font:500 23px/1 "Microsoft YaHei UI",sans-serif;letter-spacing:.14em;color:#645d51;gap:18px;margin-top:67px}' +
      'aside:before{content:"";border-top:2px solid #a69a83;width:66px}' +
      'main{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;flex:1}' +
      '.look{aspect-ratio:557/941;width:100%;background-size:300% 100%;border-radius:7px}' +
      'figcaption{font:500 23px/1.35 "Microsoft YaHei UI",sans-serif;letter-spacing:.08em;margin-top:21px;display:flex;align-items:center;gap:14px;color:#433d35}' +
      'i{display:block;width:24px;height:24px;border-radius:50%}',
    '<section><header><img alt="" src="' +
      mark +
      '">VEYLFIT</header><h1>映衣间</h1><p>按自己的样子试衣。</p><aside>不同身形　同角度对照</aside></section><main>' +
      prints.join('') +
      '</main>',
  )
  await save(
    'cover-looks',
    cover,
    '映衣间 · 试穿画册封面。用 ui/art/portraits.mjs 排版四组同角度试穿中的各一幅、品牌标志与标题。',
  )
  const mobile = await layout(
    1370,
    1070,
    'body{display:flex;justify-content:center;align-items:center;gap:40px;min-height:1070px;background:#e5e9e3}' +
      'img{display:block;width:390px;height:950px;border-radius:23px;box-shadow:0 0 0 1px #20362d22,0 6px 12px #1932260a,0 19px 39px #19322615}',
    frames.join(''),
  )
  await save(
    'mobile-looks',
    mobile,
    '三个 390 × 950 浏览器视口的实截图并排。使用 ui/checks/fitting.mjs 在公开版依次点选和滑动，保留原像素与文字。',
  )
} finally {
  await browser.close()
}

await save(
  'fitting',
  await screenshot(desktop, 1800, 1125),
  '映衣间 Windows 版 0.3.1 独立资料目录中的 WebView2 试衣间实截图，走在街头，无私人档案。',
)
for (const [shot, file, caption] of [
  ['cafe', 'cafe-demo', '坐姿，大码针织开衫与牛仔夹克'],
  ['books', 'books-demo', '自然前倾抬手，短袖与灯芯绒衬衫'],
  ['detail', 'shoulder-demo', '抬手取书，肩背局部对照'],
  ['studio', 'studio-demo', '正面站立，短袖与酒红夹克'],
]) {
  await save(
    file,
    await screenshot(resolve(shots, shot + '.png'), 1440, 900),
    '映衣间 0.3.1 网页版实际操作截图。' + caption + '。由 ui/checks/fitting.mjs 在隔离浏览器中操作。',
  )
}
await writeFile(resolve(dir, 'review.json'), JSON.stringify(manifest, null, 2) + '\n')
