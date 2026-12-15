// One focused interaction walkthrough. The only substituted shell actions are
// native file dialogs, in a disposable process, with no browser network access.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const out = resolve(process.env.VEYL_ARTIFACTS || resolve(root, 'build/review'))
await mkdir(out, { recursive: true })
const pipe = spawn(
  process.env.VEYL_PYTHON || 'python',
  ['-u', '-B', resolve(root, 'ui/checks/local_session.py')],
  {
    cwd: root,
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, PYTHONUTF8: '1' },
  },
)
const tasks = new Map()
const lines = createInterface({ input: pipe.stdout })
lines.on('line', (line) => {
  const v = JSON.parse(line)
  if (!v.ok) console.error('Local response:', v.error)
  tasks.get(v.id)?.(v)
  tasks.delete(v.id)
})
pipe.on('exit', (code) => {
  if (code) {
    console.error('session exited', code)
    process.exitCode = 1
  }
})
const browser = await chromium.launch({ headless: true, channel: process.env.VEYL_BROWSER || 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  locale: 'zh-CN',
})
page.setDefaultTimeout(9000)
const errors = []
const calls = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 250))
})
await page.route(/^https?:/i, (r) => {
  errors.push('Unexpected network request')
  return r.abort()
})
await page.exposeFunction('localCall', async ([id, op, args]) => {
  if (op !== 'media.get') calls.push(op)
  if (op.startsWith('host.')) return { id, ok: true, result: true }
  return new Promise((done) => {
    tasks.set(id, done)
    pipe.stdin.write(JSON.stringify({ id, op, args }) + '\n')
  })
})
await page.addInitScript(() => {
  const listeners = []
  window.chrome = window.chrome || {}
  window.chrome.webview = {
    addEventListener: (event, fn) => listeners.push(fn),
    postMessage: (request) =>
      window.localCall(request).then((data) => listeners.forEach((fn) => fn({ data }))),
  }
})
const btn = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const click = (name, scope = page) => btn(name, scope).click()
const text = (value, scope = page) => scope.getByText(value, { exact: true })
const dialog = () => page.getByRole('dialog').last()
async function settle() {
  await page
    .locator('.pending-art:visible')
    .first()
    .waitFor({ state: 'hidden', timeout: 3000 })
    .catch(() => {})
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].filter((i) => i.src).map((i) => i.decode().catch(() => {})))
  })
}
async function capture(name) {
  if (!process.env.VEYL_CAPTURE || (process.env.VEYL_CAPTURE !== '1' && name < process.env.VEYL_CAPTURE))
    return
  await settle()
  const notice = page.locator('.messages .icon-button')
  if (await notice.isVisible()) await notice.waitFor({ state: 'hidden', timeout: 7800 })
  const dims = await page.evaluate(() => ({
    w: document.documentElement.scrollWidth,
    h: document.documentElement.scrollHeight,
  }))
  console.log('review', name, dims)
  await page.screenshot({ path: resolve(out, name + '.png'), animations: 'disabled' })
}
async function pick(name, file, scope = page) {
  const chooser = page.waitForEvent('filechooser')
  await click(name, scope)
  await (await chooser).setFiles(file)
}
async function solid(rgb, name) {
  return {
    name,
    mimeType: 'image/png',
    buffer: await sharp({ create: { width: 460, height: 760, channels: 3, background: rgb } })
      .png()
      .toBuffer(),
  }
}
try {
  await page.goto(pathToFileURL(resolve(root, 'build/studio/web/index.html')).href)
  await page.locator('.mirror-pair').waitFor()
  await click('建立我的形象')
  await text('直接使用全身照').waitFor()
  await click('试衣间', page.locator('.topbar'))
  await click('搭配台', page.locator('.topbar'))
  await page.locator('.pick-list').waitFor()
  await capture('01-board')
  if (process.env.VEYL_REVIEW) {
    assert.ok(await page.evaluate(() => document.fonts.check('650 24px "Veylfit Display"', '映衣间')))
    await page.setViewportSize({ width: 390, height: 720 })
    await capture('mobile')
    await click('展开本套清单')
    await click('换款', page.locator('.pick-panel'))
    await page.locator('.board.panel-shelf .shelf').waitFor()
    await capture('mobile-swap')
    await click('收起衣橱')
    await page.setViewportSize({ width: 1440, height: 900 })
    await click('换款', page.locator('.pick-panel'))
    assert.ok(await page.locator('.pick-panel').isVisible())
    await page.keyboard.press('Escape')
    await click('还原外套')
    await click('更多穿法与设置')
    await click('卷起')
    await click('并排查看穿法')
    await capture('02b-wear')
    await click('关闭', dialog())
    await click('还原衣袖')
    await click('收起穿法与设置')
    await click('酒红飞行夹克')
    await page.keyboard.press('Escape')
  }
  await click('橄榄绿工装外套')
  assert.equal(await page.locator('.pick-line').count(), 5)
  await text('其余 4 件未变').waitFor()
  if (process.env.VEYL_REVIEW) {
    await click('固定单品')
    await click('自然垂下')
    await click('还原搭配')
    await page.getByText(/请先解锁.*工装外套/).waitFor()
    assert.ok(await btn('解锁橄榄绿工装外套').isVisible())
    await settle()
    await page.screenshot({ path: resolve(out, '01b-locked.png'), animations: 'disabled' })
    await click('关闭提示')
    await click('撤销')
    await click('撤销')
  }
  await click('撤销')
  await click('对照原搭配')
  await capture('02-compare')
  await click('选 B 继续搭配')
  await click('另存为新搭配')
  await dialog().getByLabel('搭配名称').fill('午后漫步')
  await click('保存新搭配')
  await dialog().waitFor({ state: 'hidden' })
  await click('搭配册')
  await click('查看搭配 午后漫步')
  await click('记到日历')
  await click('保存记录')
  await page.locator('.calendar').waitFor()
  await capture('03-calendar')
  await click('示例搭配')
  await capture('04-collection')
  await click('衣橱')
  if (await btn('看示例单品').isVisible()) await click('看示例单品')
  await capture('05-closet')
  await click('查看酒红飞行夹克')
  await capture('06-detail')
  await click('一衣多搭')
  await capture('06b-options')
  await click('关闭', dialog())
  await click('导入单品')
  const piecePath = resolve(root, 'src/veylfit/studio_assets/pieces/counter-field.webp')
  await pick(
    '选择衣物照片',
    { name: '示例工装外套.webp', mimeType: 'image/webp', buffer: await readFile(piecePath) },
    dialog(),
  )
  await text('只存入衣橱').waitFor()
  await capture('07-import')
  await click('保存 1 件并搭配')
  await click('接着当前搭配')
  await capture('07b-assembly')
  await click('加入当前搭配')
  await dialog().waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.pick-line').count(), 5)
  await click('撤销')
  await click('人物')
  await capture('08-profile')
  await click('体型建档')
  await click('男性')
  await page.getByLabel('身高（cm）').fill('175')
  await page.getByLabel('体重（kg）').fill('75')
  await page.getByLabel('年龄（岁）').fill('30')
  await click('开始手绘选择')
  await page.locator('.shape-grid').waitFor()
  await capture('09-figure')
  await click('搭配台')
  await click('放弃改动')
  await click('准备试穿')
  await pick('选择照片', await solid('#dacec4', '流程样张.png'), dialog())
  const checks = dialog().getByRole('checkbox')
  await checks.first().check()
  await checks.last().check()
  await click('确认使用这张照片')
  await click('先在照片上比色')
  await click('换外套款式')
  await click('比色换为卡其短风衣')
  assert.equal(await page.locator('.photo-pair .photo-underlay').count(), 2)
  await capture('09b-swatch')
  await click('导出比色对照')
  await click('另存图片')
  await click('完成选择')
  await click('为这张照片记住位置')
  await click('换整套')
  await click('示例搭配', dialog())
  await click('比色试试午后咖啡')
  await click('撤销上次换款')
  await click('撤销上次换款')
  await click('完成选择')
  await click('准备正式试穿')
  await click('选择穿法与场景')
  await click('公园散步')
  await capture('10-scenes')
  await click('核对导出内容')
  await dialog().getByText('试穿要求', { exact: true }).waitFor()
  await dialog().locator('.preview-files button').first().waitFor()
  await dialog().getByRole('checkbox').last().check()
  await click('导出试穿包')
  await page.locator('.job').waitFor()
  await pick('导入试穿结果', await solid('#89a5ad', '合成结果.png'))
  await dialog().getByRole('checkbox').check()
  await click('导入并核对')
  await page.locator('.check-row').first().waitFor()
  await page
    .getByRole('group', { name: /01.*夹克/ })
    .getByText('有问题', { exact: true })
    .click()
  await click('保存档案与核对结果')
  await page.locator('.archive-hint').getByText('demo.veylfit-person').waitFor()
  await click('打开人物档案', page.locator('.job-rail'))
  await page.locator('.archive-hint').getByText('demo.veylfit-person', { exact: true }).waitFor()
  await page.locator('.review-state.issues').first().waitFor()
  await click('试衣间', page.locator('.topbar'))
  await page.locator('.mirror-pair.personal').waitFor()
  await settle()
  const refs = page.locator('.mirror-pair.personal .mirror-crop img')
  assert.equal(await refs.count(), 2)
  assert.ok(await refs.evaluateAll((images) => images.every((i) => i.naturalWidth > 0)))
  assert.notEqual(await refs.first().getAttribute('src'), await refs.last().getAttribute('src'))
  await click('交换左右款式')
  await click('查看虚拟示例')
  await page.locator('.mirror-pair.walk').waitFor()
  await click('回到我的试穿')
  await click('查看试穿记录')
  await page.locator('.review-state.issues').first().waitFor()
  await click('搭配册')
  await click('我的搭配')
  await click('查看搭配 午后漫步')
  await dialog().locator('.linked-job').first().click()
  await page.locator('.review-state.issues').first().waitFor()
  await click('再搭一次')
  if (await btn('取回并搭配').isVisible()) await click('取回并搭配')
  await page.locator('.board').waitFor()
  await page.setViewportSize({ width: 970, height: 620 })
  await capture('11-compact')
  await click('排版与导出')
  await click('导出平铺图', page.locator('.layout-choices'))
  await dialog().getByRole('button', { name: '保存 PNG' }).click()
  await dialog().waitFor({ state: 'hidden' })
  assert.ok(
    calls.includes('handoff.export') && calls.includes('result.review') && calls.includes('board.image'),
  )
  assert.deepEqual(errors, [])
  console.log('Passed: one manual outfit journey, local preview, save/reopen, no image generation.')
} catch (error) {
  console.error('Last steps', calls.slice(-13))
  console.error((await page.locator('body').innerText()).slice(-1050))
  await page.screenshot({ path: resolve(out, 'review-point.png') }).catch(() => {})
  throw error
} finally {
  await browser.close()
  pipe.stdin.end()
  lines.close()
}
