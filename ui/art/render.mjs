// Only rasterizes the in-house vector collection. Never reads a photo folder.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
const here = dirname(fileURLToPath(import.meta.url))
const dest = resolve(here, '../../src/veylfit/studio_assets')
const read = (file) => readFile(resolve(here, file), 'utf8')
await mkdir(resolve(dest, 'pieces'), { recursive: true })
const catalogue = JSON.parse(await read('items.json'))
const index = []
for (const [series, symbol, name, category, color, seasons, tags, note] of catalogue) {
  const sheet = await read(series + '.svg')
  const token = '<symbol id="' + symbol + '" viewBox="0 0 '
  const [w, h] = sheet.split(token)[1].split('"')[0].split(' ').map(Number)
  const factor = 900 / Math.max(w, h)
  const document =
    sheet
      .split('</svg>')[0]
      .replace(
        '<svg ',
        '<svg width="' +
          Math.round(w * factor) +
          '" height="' +
          Math.round(h * factor) +
          '" viewBox="0 0 ' +
          w +
          ' ' +
          h +
          '" ',
      ) +
    '<use xlink:href="#' +
    symbol +
    '" color="' +
    color +
    '" width="' +
    w +
    '" height="' +
    h +
    '"/></svg>'
  const id = series + '-' + symbol
  await sharp(Buffer.from(document))
    .trim({ threshold: 2 })
    .webp({ lossless: true, effort: 4 })
    .toFile(resolve(dest, 'pieces', id + '.webp'))
  // WebP provenance lives in a deterministic companion file, never a local path.
  const source = {
    prompt:
      '来源为映衣间原创矢量插画 ui/art/' +
      series +
      '.svg#' +
      symbol +
      '，由 ui/art/render.mjs 绘制。配色见 ui/art/items.json。',
  }
  await writeFile(resolve(dest, 'pieces', id + '.webp.json'), JSON.stringify(source, null, 2) + '\n')
  index.push({
    id: 'example-' + id,
    name,
    category,
    color,
    seasons: [...seasons],
    tags: tags.split(','),
    note,
  })
}
await writeFile(resolve(dest, 'examples.json'), JSON.stringify(index, null, 2) + '\n')
// ICO supports embedded PNG frames, including 256 × 256 for Windows Explorer.
const mark = Buffer.from(await read('mark.svg'))
const sizes = [16, 24, 32, 48, 64, 96, 128, 256]
const ico = Buffer.alloc(6 + sizes.length * 16)
ico.writeUInt16LE(1, 2)
ico.writeUInt16LE(sizes.length, 4)
let offset = ico.length
const frames = [ico]
for (const [i, n] of sizes.entries()) {
  const png = await sharp(mark, { density: 256 }).resize(n, n).png().toBuffer()
  const start = 6 + 16 * i
  ico[start] = ico[start + 1] = n % 256
  ico.writeUInt16LE(1, start + 4)
  ico.writeUInt16LE(32, start + 6)
  ico.writeUInt32LE(png.length, start + 8)
  ico.writeUInt32LE(offset, start + 12)
  frames.push(png)
  offset += png.length
}
await writeFile(resolve(dest, 'Veylfit.ico'), Buffer.concat(frames))
console.log('已绘制 ' + index.length + ' 款示例衣物和多分辨率 Windows 图标。')
