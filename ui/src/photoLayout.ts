import { asset, loadImage } from './bridge'
import { clamp } from './model'
import type { Look, Point, Position, Slot, Worn } from './types'

export type Anchors = Record<string, Point>
export function defaultPositions(dots: Anchors | null, ratio: number) {
  const avg = (k: string, f: Point): Point => {
    const l = dots?.['left_' + k],
      r = dots?.['right_' + k]
    return l && r ? [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2] : f
  }
  const [cx, shoulder] = avg('shoulder', [0.5, 0.216])
  const [hx, hip] = avg('hip', [0.5, 0.5])
  const [ax, ankle] = avg('ankle', [0.5, 0.9])
  const height = clamp((dots?.ground?.[1] ?? 0.95) - (dots?.crown?.[1] ?? 0.064), 0.32, 1)
  const length = clamp(hip - shoulder, 0.17 * height, 0.43 * height)
  const leg = clamp(ankle - hip, 0.22 * height, 0.62 * height)
  const span =
    dots?.left_shoulder && dots.right_shoulder
      ? Math.abs(dots.left_shoulder[0] - dots.right_shoulder[0])
      : (0.26 * height) / ratio
  const body = clamp(Math.max(span * 1.75, (0.345 * height) / ratio), 0.15, 0.85)
  const middle = (cx + hx) / 2
  const layout: Record<Slot, number[]> = {
    outer: [middle, shoulder + length * 0.46, body * 1.19, length * 1.36, 6],
    mid: [middle, shoulder + length * 0.46, body * 1.07, length * 1.3, 5],
    top: [middle, shoulder + length * 0.45, body, length * 1.24, 4],
    bottom: [(hx + ax) / 2, hip + leg * 0.427, body * 0.887, leg * 1.19, 2],
    dress: [middle, shoulder + (ankle - shoulder) * 0.398, body * 1.13, (ankle - shoulder) * 0.93, 4],
    shoes: [ax, ankle + 0.029 * height, body * 0.81, 0.1 * height, 3],
    bag: [hx + 0.526 * body, hip - 0.011, body * 0.47, 0.223 * height, 7],
    extra: [cx, shoulder - 0.155 * height, body * 0.535, 0.116 * height, 8],
    extra2: [cx + 0.5 * body, shoulder + length * 0.85, (0.146 * height) / ratio, 0.127 * height, 9],
    set: [middle, shoulder + (ankle - shoulder) * 0.45, body * 1.43, 0.92 * height, 4],
  }
  return Object.fromEntries(
    Object.entries(layout).map(([slot, [x, y, w, h, layer]]) => [
      slot,
      {
        x: clamp(x, 0.05, 0.95),
        y: clamp(y, 0.03, 0.967),
        w: clamp(w, 0.05, 0.985),
        h: clamp(h, 0.05, 1),
        angle: 0,
        layer,
      },
    ]),
  ) as Record<Slot, Position>
}

export type Placement = Record<Slot, Position & { locked?: boolean }>

export function onPhoto(look: Look, positions: Placement, hide: Slot[]): Look {
  return {
    ...look,
    items: look.items
      .filter((i) => !hide.includes(i.slot))
      .map((row) => {
        const at = positions[row.slot]
        return { ...row, ...at, locked: !!at.locked }
      }),
  }
}

export function dimensions({ x, y, w, h, angle, layer }: Worn): Position {
  return { x, y, w, h, angle, layer }
}

// Paint only the current preview. No form data, disk paths or original photo
// metadata are transferred to the exported PNG.
export async function renderOverlay(src: string, parts: Look[], opacity: number) {
  const bg = await loadImage(src)
  const multiple = parts.length > 1
  const frame = document.createElement('canvas')
  const max = multiple ? 1280 : 1600
  const scale = Math.min(1, max / Math.max(bg.naturalWidth, bg.naturalHeight))
  const width = Math.round(bg.naturalWidth * scale),
    height = Math.round(bg.naturalHeight * scale)
  const gap = multiple ? Math.ceil(width * 0.017) : 0
  frame.width = width * parts.length + gap
  frame.height = height
  const g = frame.getContext('2d')!
  g.fillStyle = '#fbf8f2'
  g.fillRect(0, 0, frame.width, height)
  for (const [i, visible] of parts.entries()) {
    g.save()
    g.translate(i * (width + gap), 0)
    g.beginPath()
    g.rect(0, 0, width, height)
    g.clip()
    g.drawImage(bg, 0, 0, width, height)
    for (const item of [...visible.items].sort((a, b) => a.layer - b.layer)) {
      const im = await loadImage(await asset('closet', item.piece.asset, 960))
      const z = Math.min((item.w * width) / im.naturalWidth, (item.h * height) / im.naturalHeight)
      const w = im.naturalWidth * z,
        h = im.naturalHeight * z
      g.save()
      g.globalAlpha = opacity / 100
      g.translate(item.x * width, item.y * height)
      g.rotate((item.angle * Math.PI) / 180)
      g.drawImage(im, -w / 2, -h / 2, w, h)
      g.restore()
    }
    const size = Math.max(9, Math.round(Math.min(width, height) * 0.027))
    g.font = size + 'px "Microsoft YaHei UI", sans-serif'
    g.textBaseline = 'middle'
    const title =
      (multiple ? (i ? 'B   ' : 'A   ') : '') +
      '映衣间 · ' +
      (visible.items.length ? '平面比色示意' : '人物原照')
    g.fillStyle = 'rgba(38,28,24,.81)'
    g.fillRect(
      0,
      height - 2.08 * size,
      Math.min(width, g.measureText(title).width + size * 1.6),
      size * 2.08,
    )
    g.fillStyle = '#fff'
    g.fillText(title, size * 0.8, height - size, width - size * 1.6)
    g.restore()
  }
  return frame.toDataURL('image/png')
}
