// Capture only synthetic looks from the public package. No user files or network.
import { chromium } from 'playwright'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const project = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const out = resolve(process.env.VEYL_ARTIFACTS || resolve(project, 'build/portrait-review'))
await mkdir(out, { recursive: true })
const app = await chromium.launch({ headless: true, channel: process.env.VEYL_BROWSER || 'chrome' })
const errors = []
try {
  const page = await app.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  page.setDefaultTimeout(6000)
  await page.route(/^https?:/i, (r) => {
    errors.push('unexpected connection')
    return r.abort()
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 120))
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const tap = (name) => button(name).tap()
  const snap = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      const tiles = [...document.querySelectorAll('.fitting-shot,.garment-swatch')]
      await Promise.all(
        Array.from(new Set(tiles.map((n) => n.style.backgroundImage.slice(5, -2)))).map((src) => {
          const img = new Image()
          img.src = src
          return img.decode()
        }),
      )
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    const dims = await page.evaluate(() => {
      const host = document.querySelector('.fitting-room')
      return {
        w: innerWidth,
        h: innerHeight,
        x: host.scrollWidth - host.clientWidth,
        y: host.scrollHeight - host.clientHeight,
      }
    })
    console.log(name, dims)
    assert.ok(dims.x < 2)
    await page.screenshot({ path: resolve(out, name + '.png'), animations: 'disabled' })
  }
  await page.goto(pathToFileURL(resolve(project, 'build/site/index.html')).href)
  await page.locator('.mirror-pair').waitFor()
  await snap('desktop')
  await tap('坐下喝咖啡')
  await tap('选用水洗牛仔夹克')
  await tap('左侧 A')
  await tap('选用莓红针织开衫')
  await snap('cafe')
  await tap('交换左右款式')
  assert.equal(
    await page
      .locator('.mirror-view figcaption')
      .first()
      .innerText()
      .then((x) => x.includes('水洗牛仔夹克')),
    true,
  )
  await tap('右侧 B')
  await tap('伸手取书')
  await tap('选用赤陶色灯芯绒衬衫')
  await tap('左侧 A')
  await tap('选用灰褐棉质短袖')
  await snap('books')
  await tap('肩背')
  await snap('detail')
  await tap('全身')
  await tap('正面站立')
  await tap('选用卡其短风衣')
  await tap('右侧 B')
  await tap('选用酒红飞行夹克')
  await snap('studio')
  await tap('走在街头')
  await tap('左侧 A')
  await tap('选用米白圆领短袖')
  await tap('右侧 B')
  await tap('选用橄榄绿工装外套')
  await page.setViewportSize({ width: 970, height: 620 })
  await snap('compact')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  const photo = await page.locator('.mirror-photo').last().boundingBox()
  const x = photo.x + photo.width * 0.78,
    y = photo.y + photo.height * 0.55
  const cdp = await page.context().newCDPSession(page)
  for (const [type, px] of [
    ['touchStart', x],
    ['touchMove', x - 65],
    ['touchMove', x - 105],
    ['touchEnd', x - 105],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }],
    })
  }
  await button('选用藏蓝休闲西装').locator('b').waitFor()
  await tap('坐下喝咖啡')
  await tap('左侧 A')
  await tap('选用莓红针织开衫')
  await tap('右侧 B')
  await snap('mobile-cafe')
  await tap('腰腹')
  await snap('mobile-waist')
  await tap('伸手取书')
  await snap('mobile-books')
  await tap('正面站立')
  await snap('mobile-studio')
  await tap('使用指引')
  await page.getByRole('heading', { name: '映衣间使用指引' }).waitFor()
  await snap('instructions')
  await tap('返回')
  await page.setViewportSize({ width: 390, height: 950 })
  for (const [name, selection] of [
    ['books', '伸手取书'],
    ['cafe', '坐下喝咖啡'],
    ['walk', '走在街头'],
  ]) {
    await tap(selection)
    if (name === 'walk') {
      await tap('左侧 A')
      await tap('选用米白圆领短袖')
      await tap('右侧 B')
      await tap('选用橄榄绿工装外套')
    }
    await snap('phone-' + name)
  }
  await tap('体验搭配台')
  await page.locator('.show-stage-head').waitFor()
  await tap('试衣间')
  await page.locator('.mirror-pair').waitFor()
  await tap('关于示例')
  await page.getByRole('heading', { name: '关于这些试穿图' }).waitFor()
  await page.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  console.log('OK • public scenes, garment references, tap, swipe, zoom, swap and back')
} finally {
  await app.close()
}
