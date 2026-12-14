import type { Category, Draft, Look, Piece, Plan, Position, Saved, Slot, Theme, Wear, Worn } from './types'
import { dayString } from './bridge'

export const colorPapers: Record<Theme, string> = {
  oat: '#f8f3e9',
  white: '#fdfdfc',
  mist: '#e6ece6',
  rose: '#f5e9e7',
  ink: '#343735',
}
export const papers: Record<Theme, string> = {
  oat: '燕麦',
  white: '霜白',
  mist: '雾绿',
  rose: '藕粉',
  ink: '墨灰',
}
export const categoryNames: Record<Category, string> = {
  top: '上衣',
  outer: '外套',
  bottom: '下装',
  dress: '连身',
  shoes: '鞋履',
  bag: '包袋',
  extra: '配饰',
  set: '整套参考',
  other: '待分类',
}
export const slotNames: Record<Slot, string> = {
  outer: '外套',
  mid: '中间层',
  top: '上衣',
  bottom: '下装',
  dress: '连身',
  shoes: '鞋履',
  bag: '包袋',
  extra: '配饰',
  extra2: '第二件配饰',
  set: '整套参考',
}
export const slotOrder = Object.keys(slotNames) as Slot[]
export function slotName(slot: Slot, look: Look) {
  return slot === 'top' && look.items.some((i) => ['mid', 'outer'].includes(i.slot))
    ? '内搭'
    : slotNames[slot]
}
export const maxItems = 8
export const baseWear: Wear = { coat: 'original', tuck: 'original', sleeves: 'original' }
export const blank = (): Look => ({
  name: '',
  items: [],
  note: '',
  tags: [],
  favorite: false,
  paper: 'oat',
  wear: { ...baseWear },
})
export const plain = (look: Look): Look => ({
  name: look.name,
  note: look.note,
  items: look.items,
  tags: look.tags,
  favorite: look.favorite,
  paper: look.paper,
  wear: look.wear,
})
export const sortItems = (pieces: Worn[]) =>
  [...pieces].sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot))
export const isDemo = (p: Piece) => p.ownership === 'sample'
export const sampleOnly = (l: Look) => l.items.length > 0 && l.items.every((i) => isDemo(i.piece))
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const hasLayer = (l: Look, k: Slot) => l.items.some((i) => i.slot === k)
export const minmax = (n: number) => clamp(n, 0.06, 0.94)
export const textOn = (hex: string) => {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.195 ? '#271f1c' : '#fff'
}
export const aspect = 770 / 623
type Rect = [number, number, number, number, number?]
const box = ([x, y, w, h, angle = 0]: Rect, layer: number): Position => ({ x, y, w, h, angle, layer })
type SlotPiece = Pick<Worn, 'piece' | 'slot' | 'locked'>
const outerSet: Partial<Record<Slot, Rect>> = {
  outer: [0.299, 0.3, 0.48, 0.54, -6],
  top: [0.733, 0.185, 0.301, 0.34, 7],
  bottom: [0.733, 0.66, 0.303, 0.634, 6],
  shoes: [0.438, 0.777, 0.22, 0.316, 16],
  bag: [0.19, 0.758, 0.257, 0.318, -9],
}
const gridCells: Record<number, Rect[]> = {
  1: [[0.5, 0.5, 0.77, 0.85]],
  2: [
    [0.283, 0.417, 0.476, 0.637, -5],
    [0.724, 0.561, 0.408, 0.796, 5],
  ],
  3: [
    [0.312, 0.343, 0.51, 0.53, -5],
    [0.737, 0.526, 0.38, 0.856, 5],
    [0.307, 0.774, 0.391, 0.301, 5],
  ],
  4: [
    [0.295, 0.324, 0.469, 0.551, -4],
    [0.735, 0.273, 0.36, 0.46, 5],
    [0.29, 0.769, 0.413, 0.344, 7],
    [0.725, 0.739, 0.409, 0.39, -7],
  ],
  5: [
    [0.292, 0.3, 0.47, 0.52, -4],
    [0.726, 0.27, 0.382, 0.428, 6],
    [0.162, 0.728, 0.24, 0.344, -5],
    [0.42, 0.738, 0.246, 0.371, 9],
    [0.74, 0.723, 0.341, 0.41, 5],
  ],
  6: [
    [0.183, 0.259, 0.291, 0.424, -4],
    [0.5, 0.25, 0.29, 0.41, 5],
    [0.81, 0.27, 0.28, 0.432, 1],
    [0.196, 0.739, 0.288, 0.417, 4],
    [0.513, 0.74, 0.277, 0.421, -3],
    [0.826, 0.74, 0.275, 0.382, 5],
  ],
}
function cells(pieces: SlotPiece[], mode: 'auto' | 'grid' | 'stack'): Map<Slot, Rect> {
  const map = new Map<Slot, Rect>()
  const slots = pieces.map((i) => i.slot)
  const n = slots.length
  const has = (s: Slot) => slots.includes(s)
  const set = (s: Slot, r: Rect) => {
    if (has(s)) map.set(s, r)
  }
  if (
    mode === 'stack' &&
    slots.some((s) => ['top', 'outer', 'bottom', 'mid', 'dress', 'set'].includes(s))
  ) {
    set('top', [0.486, 0.266, 0.373, 0.394, 0])
    set('outer', [0.486, 0.262, 0.481, 0.468, 0])
    set('mid', [0.486, 0.26, 0.438, 0.432, 0])
    set('bottom', [0.486, 0.627, 0.337, 0.5, 0])
    set('dress', [0.486, 0.44, 0.51, 0.755, 0])
    set('set', [0.468, 0.47, 0.63, 0.839, 0])
    set('shoes', [0.487, 0.917, 0.277, 0.138, 0])
    set('bag', [0.822, 0.582, 0.244, 0.32, -8])
    set('extra', [0.171, 0.239, 0.209, 0.211, -8])
    set('extra2', [0.838, 0.226, 0.205, 0.2, 8])
    return map
  }
  if (mode === 'auto' && n > 1) {
    const upper = has('outer') ? 'outer' : has('mid') ? 'mid' : has('top') ? 'top' : null
    const rest = slots.filter((k) => ['shoes', 'bag', 'extra', 'extra2'].includes(k))
    const clothes = slots.filter((k) => !rest.includes(k))
    if (n === 5 && slots.every((s) => outerSet[s])) {
      slots.forEach((s) => set(s, outerSet[s]!))
      return map
    }
    if (upper && has('top') && upper !== 'top' && has('bottom') && clothes.length === 3) {
      set('top', [0.739, 0.197, 0.33, 0.35, 6])
      set('bottom', [0.727, 0.671, 0.35, 0.6, 5])
      set(upper, rest.length ? [0.29, 0.307, 0.478, 0.546, -5] : [0.29, 0.441, 0.49, 0.72, -5])
      if (rest.length)
        rest.forEach((s, i) =>
          set(s, [
            0.052 + (0.48 / rest.length) * (i + 0.5),
            0.765,
            0.47 / rest.length,
            0.33,
            i % 2 ? 8 : -8,
          ]),
        )
      return map
    }
    if (clothes.length === 2 && (has('bottom') || has('dress')) && upper) {
      const right = has('bottom') ? 'bottom' : 'dress'
      set(upper, rest.length ? [0.316, 0.346, 0.49, 0.553, -6] : [0.31, 0.43, 0.497, 0.66, -6])
      set(right, [0.718, 0.519, 0.398, 0.857, 6])
      if (rest.length)
        rest.forEach((s, i) =>
          set(s, [
            0.048 + (0.484 / rest.length) * (i + 0.5),
            0.784,
            0.46 / rest.length,
            0.303,
            i % 2 ? 10 : -7,
          ]),
        )
      return map
    }
    if (clothes.length === 1 && rest.length <= 4) {
      set(clothes[0], [0.339, 0.49, 0.531, 0.834, -3])
      rest.forEach((s, i) =>
        set(s, [
          0.768,
          0.08 + (0.84 / rest.length) * (i + 0.5),
          0.329,
          Math.min(0.56, 0.79 / rest.length),
          i % 2 ? 9 : -7,
        ]),
      )
      return map
    }
    if (clothes.length === 2 && rest.length <= 3) {
      set(clothes[0], [0.263, rest.length ? 0.34 : 0.442, 0.438, rest.length ? 0.535 : 0.725, -5])
      set(clothes[1], [0.727, rest.length ? 0.34 : 0.551, 0.426, rest.length ? 0.553 : 0.737, 6])
      rest.forEach((s, i) =>
        set(s, [
          0.09 + (0.81 / rest.length) * (i + 0.5),
          0.788,
          Math.min(0.352, 0.75 / rest.length),
          0.304,
          i % 2 ? 5 : -6,
        ]),
      )
      return map
    }
  }
  if (mode === 'auto' && gridCells[n]) {
    slots.forEach((s, i) => set(s, gridCells[n][i]))
    return map
  }
  const cols = n === 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4
  const rows = Math.ceil(n / cols)
  slots.forEach((s, i) => {
    const j = Math.floor(i / cols),
      m = Math.min(n - j * cols, cols)
    set(s, [0.5 + ((i % cols) - (m - 1) / 2) / cols, (j + 0.5) / rows, 0.85 / cols, 0.8 / rows])
  })
  return map
}

export function arrange(raw: SlotPiece[], mode: 'auto' | 'grid' | 'stack' = 'auto'): Worn[] {
  const order: Slot[] = ['bottom', 'set', 'dress', 'top', 'mid', 'outer', 'shoes', 'bag', 'extra', 'extra2']
  const items = [...raw].sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot))
  const layout = cells(items, mode)
  return items.map((item, i) => ({
    ...item,
    ...box(layout.get(item.slot)!, mode === 'stack' ? order.indexOf(item.slot) : i),
  }))
}

export function allowedSlots(p: Piece): Slot[] {
  if (p.category === 'top') return ['top', 'mid', 'outer']
  if (p.category === 'outer') return ['outer', 'mid', 'top']
  if (p.category === 'extra') return ['extra', 'extra2']
  if (p.category === 'other') return slotOrder
  return [p.category]
}
export function proposedSlot(l: Look, p: Piece, target: Slot | null): Slot {
  if (target && allowedSlots(p).includes(target)) return target
  if (p.category === 'extra' && hasLayer(l, 'extra') && !hasLayer(l, 'extra2')) return 'extra2'
  return p.category === 'other' ? 'top' : p.category
}
export function conflicts(a: Slot, b: Slot) {
  if (a === b) return true
  if (a === 'set' || b === 'set')
    return [a, b].every((x) => ['top', 'bottom', 'mid', 'outer', 'set', 'dress'].includes(x))
  return (
    (a === 'dress' && ['top', 'bottom'].includes(b)) || (b === 'dress' && ['top', 'bottom'].includes(a))
  )
}

export function putPiece(look: Look, p: Piece, slot: Slot, move = false) {
  const prior = look.items.find((r) => r.piece.id === p.id)
  const conflictsList = look.items.filter((r) => conflicts(r.slot, slot) && r.piece.id !== p.id)
  if (prior && !move) return { look, focus: prior.slot, conflicts: [], unchanged: true }
  if (prior?.locked || conflictsList.some((i) => i.locked))
    throw new Error('这件衣服已固定。先在清单中解锁，再换款。')
  const others = look.items.filter((r) => !conflicts(r.slot, slot) && r.piece.id !== p.id)
  if (others.length >= maxItems) throw new Error('一套最多 8 件，请先换下一件。')
  const same = conflictsList.find((i) => i.slot === slot)
  if (move && prior && same && allowedSlots(same.piece).includes(prior.slot)) {
    const next = sortItems([...others, { ...prior, piece: same.piece }, { ...same, piece: p }])
    return { look: { ...look, items: next }, focus: slot, conflicts: [], unchanged: false }
  }
  const item = { piece: p, slot, locked: false }
  let next = arrange([...others, item])
  if (same && !move) next = sortItems([...others, { ...same, piece: p }])
  else if (prior && move && prior.slot === slot) next = sortItems([...others, { ...prior, piece: p }])
  else if (look.items.some((r) => r.locked)) {
    next = next.map((r) => others.find((k) => k.slot === r.slot && k.locked) ?? r)
  }
  return {
    look: { ...look, items: next },
    focus: slot,
    conflicts: conflictsList.filter((r) => move || slot !== r.slot),
    unchanged: false,
  }
}
export function checkDifference(a: Look, b: Look) {
  return slotOrder.flatMap((slot) => {
    const before = a.items.find((t) => t.slot === slot)?.piece
    const after = b.items.find((t) => t.slot === slot)?.piece
    return before?.id === after?.id && before?.revision === after?.revision ? [] : [{ slot, before, after }]
  })
}
export function namedLike(look: Look) {
  const names = look.items.slice(0, 2).map((i) => i.piece.name)
  return names.length ? names.join('与').slice(0, 44) : '新搭配'
}
export function sampleLooks(samples: Piece[]): Saved[] {
  const catalog = [
    [
      '秋日漫步',
      '通勤 周末',
      'oat',
      'counter-trench counter-tee counter-pants counter-loafers counter-bag',
      '用浅针织衫衔接外套和深色裤子。',
    ],
    [
      '林间小路',
      '休闲 户外',
      'mist',
      'lookbook-field lookbook-shirt lookbook-jeans lookbook-pair lookbook-cap',
      '用米白衬衫和浅球鞋呼应。',
    ],
    [
      '午后咖啡',
      '约会 休闲',
      'oat',
      'daily-cardi daily-tank daily-jeans daily-shoes daily-bag',
      '把暖色针织和水洗蓝放在一起。',
    ],
    [
      '海边的风',
      '轻松 旅行',
      'white',
      'daily-striped daily-pants daily-sneaker lookbook-cap',
      '条纹衫搭浅色阔腿裤。',
    ],
    [
      '花园小聚',
      '约会 周末',
      'rose',
      'counter-cardigan daily-dress daily-shoes daily-bag',
      '退掉外层，也能单穿连衣裙。',
    ],
    [
      '周一早晨',
      '通勤 正式',
      'white',
      'counter-blazer daily-shirt daily-pants counter-loafers',
      '藏蓝西装搭棉麻材质。',
    ],
  ] as const
  return catalog.map(([name, tags, paper, list, note], i) => {
    const set = list.split(' ').map((key) => {
      const piece = samples.find((p) => p.id === 'example-' + key)!
      return {
        slot: piece.category as Slot,
        piece,
        locked: i === 0 && ['bottom', 'shoes'].includes(piece.category),
      }
    })
    return {
      ...blank(),
      items: arrange(set),
      name,
      tags: tags.split(' '),
      paper,
      note,
      wear: { ...baseWear, coat: 'open', tuck: i === 0 ? 'tucked' : 'original' },
      id: 'sample-look-' + i,
      revision: 1,
      created: 'example',
      modified: 'example',
    }
  })
}
export function starter(samples: Piece[]): Draft {
  const base = plain(sampleLooks(samples)[0])
  const p = samples.find((x) => x.id === 'example-counter-jacket')!
  return { look: putPiece(base, p, 'outer').look, base, editing: null }
}
export function includesPiece(p: Piece, q: string) {
  return [p.name, p.brand, categoryNames[p.category], p.tone, p.note, p.labelSize, ...p.tags, ...p.seasons]
    .join(' ')
    .toLocaleLowerCase()
    .includes(q.trim().toLocaleLowerCase())
}
export function includesLook(l: Look, q: string) {
  return (
    [l.name, l.note, ...l.tags].join(' ').toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()) ||
    l.items.some((i) => includesPiece(i.piece, q))
  )
}
export function wearDays(plans: Plan[], piece: string) {
  return new Set(
    plans
      .filter((x) => x.kind === 'worn' && x.look.items.some((t) => t.piece.id === piece))
      .map((x) => x.day),
  ).size
}
export function monthLabel(date: string) {
  return date.slice(0, 7)
}
export function addDays(day: string, n: number) {
  const raw = new Date(day + 'T12:00:00')
  raw.setDate(raw.getDate() + n)
  return dayString(raw)
}
export function activeSlots(l: Look): Set<keyof Wear> {
  const set = new Set<keyof Wear>()
  if (hasLayer(l, 'outer')) set.add('coat')
  if (hasLayer(l, 'top') && hasLayer(l, 'bottom')) set.add('tuck')
  if (l.items.some((t) => ['top', 'mid', 'outer', 'dress'].includes(t.slot))) set.add('sleeves')
  return set
}

export const wearTitles: Record<keyof Wear, string> = {
  coat: '外套开合',
  tuck: '上衣下摆',
  sleeves: '衣袖',
}
export function changedWear(a: Look, b: Look) {
  const first = activeSlots(a),
    second = activeSlots(b)
  return [...first].filter((key) => second.has(key) && a.wear[key] !== b.wear[key])
}

export function revertChoices(base: Look, current: Look): Look {
  const changes = checkDifference(base, current)
  const options = changedWear(base, current)
  const locked = current.items.filter((row) => row.locked && changes.some((c) => c.slot === row.slot))
  if (locked.length)
    throw new Error(
      '请先解锁' + locked.map((row) => '「' + row.piece.name + '」').join('、') + '，再还原搭配。',
    )
  // Switching back to an earlier garment does not reset any later placement,
  // rotation or lock on pieces that are still in the same slots.
  const items = base.items.map((old) => {
    const row = current.items.find((i) => i.slot === old.slot)
    if (!row) return old
    return changes.some((c) => c.slot === row.slot) ? { ...row, piece: old.piece } : row
  })
  const wear = options.reduce((value, k) => ({ ...value, [k]: base.wear[k] }), current.wear)
  return { ...current, items, wear }
}
