import { arrange, blank, conflicts } from './model'
import type { Look, Piece, Slot, Worn } from './types'

// Deterministic, bounded suggestions drawn only from visible inventory.
// No inference from a person's measurements or hidden colour preference.
const neutral = new Set(['白色', '黑色', '灰色', '米色', '棕色'])
function order(value: string, seed: number) {
  let h = (seed + 1) * 2654435761
  for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193)
  return (h >>> 0) / 4294967296
}
function code(p: Piece) {
  return [p.name, p.brand, ...p.tags].join(' ')
}
function match(p: Piece, occasion: string) {
  if (code(p).includes(occasion)) return true
  if (occasion === '通勤') return /西装|棉衬|乐福|通勤|手提|直筒|亚麻|简约|正式/.test(code(p))
  if (occasion === '约会') return /连衣|半裙|开衫|针织|轻柔|约会|宴会|优雅/.test(code(p))
  if (['户外', '旅行'].includes(occasion))
    return /夹克|风衣|休闲|运动|靴|轻便|帽|背包|防风|冲锋衣|球鞋/.test(code(p))
  return /休闲|日常|基础款|简约|短袖|牛仔/.test(code(p))
}
export function suggest(
  original: Look,
  source: Piece[],
  pins: string[],
  occasion: string,
  season: string,
  wish: boolean,
  seed: number,
) {
  const available = source.filter(
    (p) =>
      !p.archived &&
      p.category !== 'other' &&
      p.category !== 'set' &&
      (wish || p.ownership !== 'wish') &&
      (season === '不限' || p.seasons.length === 0 || p.seasons.includes(season)),
  )
  const held = original.items
    .filter((r) => pins.includes(r.piece.id))
    .map((row) => ({ ...row, locked: true }))
  const signatures = new Set([
    original.items
      .map((i) => i.piece.id)
      .sort()
      .join('|'),
  ])
  const results: { look: Look; why: string }[] = []
  const permitted = new Map<string, Piece[]>()
  for (const p of available) {
    const old = permitted.get(p.category) ?? []
    old.push(p)
    permitted.set(p.category, old)
  }
  for (let attempt = 0; attempt < 18 && results.length < 3; attempt++) {
    const selected = [...held]
    const dress =
      permitted.has('dress') &&
      (!permitted.has('bottom') || attempt % 3 === (occasion === '约会' ? 0 : 1)) &&
      !selected.some((r) => conflicts(r.slot, 'dress'))
    const takeOuter = season !== '夏' && (attempt % 4 !== 3 || season === '冬')
    const slots: Slot[] = [
      ...(dress ? (['dress'] as Slot[]) : (['top', 'bottom'] as Slot[])),
      ...(takeOuter ? (['outer'] as Slot[]) : []),
      'shoes',
      'bag',
    ]
    if (attempt % 2 === 0) slots.push('extra')
    for (const role of slots) {
      if (selected.length >= 8 || selected.some((x) => conflicts(x.slot, role))) continue
      const list = permitted.get(role) || []
      let pick: Piece | undefined,
        best = -1e8
      for (const p of list) {
        if (selected.some((r) => r.piece.id === p.id)) continue
        const stable = neutral.has(p.tone) || selected.some((x) => x.piece.tone === p.tone)
        const score =
          (match(p, occasion) ? 2.2 : 0) +
          (stable ? 1.1 : 0) +
          (p.favorite ? 0.4 : 0) +
          (p.seasons.includes(season) ? 1 : 0) -
          (original.items.some((i) => i.piece.id === p.id) ? 0.8 : 0) +
          order(p.id, seed * 37 + attempt) * 3
        if (score > best) {
          best = score
          pick = p
        }
      }
      if (pick) selected.push({ piece: pick, slot: role, locked: false } as Worn)
    }
    const signature = selected
      .map((r) => r.piece.id)
      .sort()
      .join('|')
    if (!selected.length || signatures.has(signature) || selected.length === held.length) continue
    signatures.add(signature)
    const items = arrange(selected)
    const reason = [
      held.length
        ? '保留了 ' +
          held
            .map((x) => x.piece.name)
            .slice(0, 2)
            .join('、') +
          (held.length > 2 ? ' 等 ' + held.length + ' 件' : '')
        : '从现有衣物里挑选',
    ]
    const matched = items.find((r) => !r.locked && match(r.piece, occasion))
    const foundation = items.find((r) => !r.locked && neutral.has(r.piece.tone))
    if (matched) reason.push(matched.piece.name + ' 符合' + occasion + '关键词')
    if (foundation) reason.push('用' + foundation.piece.tone + '衔接其他颜色')
    if (season !== '不限') reason.push('已排除标注为其他季节的候选')
    const defined = items.map((i) => i.slot)
    if (
      !defined.some((s) => ['set', 'dress'].includes(s)) &&
      (!defined.includes('top') || !defined.includes('bottom'))
    )
      reason.push('可再补一件' + (!defined.includes('top') ? '上衣' : '下装'))
    results.push({
      look: {
        ...blank(),
        items,
        name: occasion + '搭配 ' + (results.length + 1),
        tags: [occasion],
        paper: original.paper,
        wear: { ...original.wear },
      },
      why: reason.join('，') + '。',
    })
  }
  return results
}
