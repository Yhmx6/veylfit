// The installer uses the same owned linework, ticket and swatches as the editor.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { crc32 } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import sharp from 'sharp'
const here = dirname(fileURLToPath(import.meta.url))
const dest = resolve(here, '../../build/branding')
await mkdir(dest, { recursive: true })
const src = resolve(here, '../../src/veylfit/studio_assets/pieces')
async function illustration(image, file, origin) {
  const png = await image.png().toBuffer()
  // PNG tEXt uses Latin-1. Keep the source readable without the build tools.
  const record = Buffer.from('tEXtimpeccable:prompt\0Origin: ' + origin, 'latin1')
  const size = Buffer.alloc(4)
  size.writeUInt32BE(record.length - 4)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(record))
  await writeFile(
    resolve(dest, file),
    Buffer.concat([png.subarray(0, -12), size, record, checksum, png.subarray(-12)]),
  )
}
const badge = await readFile(resolve(here, 'mark.svg'))
await illustration(
  sharp(badge, { density: 200 }).resize(220, 220),
  'badge.png',
  'Veylfit original mark, ui/art/mark.svg.',
)
const panels = [
  ['counter-jacket', 436, 383, 24, 261, -8],
  ['counter-pants', 248, 466, 354, 625, 6],
  ['counter-bag', 215, 215, 61, 683, -8],
  ['counter-loafers', 171, 174, 143, 931, 14],
]
const items = []
for (const [name, w, h, x, y, r] of panels) {
  const data = await sharp(resolve(src, name + '.webp'))
    .png()
    .toBuffer()
  items.push(
    '<image xlink:href="data:image/png;base64,' +
      data.toString('base64') +
      '" width="' +
      w +
      '" height="' +
      h +
      '" x="' +
      x +
      '" y="' +
      y +
      '" transform="rotate(' +
      r +
      ' ' +
      (x + w / 2) +
      ' ' +
      (y + h / 2) +
      ')"/>',
  )
}
const smallLogo = (await sharp(badge, { density: 200 }).resize(190, 190).png().toBuffer()).toString(
  'base64',
)
const vector =
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="656" height="1256">' +
  '<rect width="656" height="1256" fill="#f6efe3"/>' +
  '<image x="49" y="58" width="124" height="124" xlink:href="data:image/png;base64,' +
  smallLogo +
  '"/>' +
  '<text x="202" y="143" fill="#772738" font-family="Georgia" font-size="83" font-style="italic">Veylfit</text>' +
  '<path d="M65 223H590M65 1145H590" stroke="#b59c89" stroke-width="2"/>' +
  items.join('') +
  '<path d="M0 1231h190v25H0z" fill="#772738"/><path d="M190 1231h128v25H190z" fill="#c7a482"/>' +
  '<path d="M318 1231h220v25H318z" fill="#34465b"/><path d="M538 1231h118v25H538z" fill="#76482a"/></svg>'
await illustration(
  sharp(Buffer.from(vector)),
  'wardrobe.png',
  'Veylfit original wardrobe illustration, ui/art/installer.mjs and ui/art/counter.svg.',
)
