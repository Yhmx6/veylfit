import { useState } from 'react'
import { ArrowRight, ArrowLeftRight, Check, LockKeyhole, RefreshCw } from 'lucide-react'
import { Art, Empty, Hint, InlineIssue, Modal, Segmented, SelectField, Toggle, useTask } from './shared'
import {
  allowedSlots,
  arrange,
  blank,
  categoryNames,
  conflicts,
  isDemo,
  maxItems,
  plain,
  sampleOnly,
  slotNames,
  sortItems,
} from './model'
import { Paper } from './Paper'
import { useStudio } from './state'
import { call } from './bridge'
import type { Look, Piece, Slot } from './types'

type Target = 'current' | 'new'
type Choice = Slot | 'later' | 'classify'
type Assignment = Record<string, Choice>
function proposals(pieces: Piece[], base: Look) {
  const slots: Slot[] = []
  const plan: Assignment = {}
  for (const p of pieces) {
    if (p.category === 'other') {
      plan[p.id] = 'classify'
      continue
    }
    const current = base.items.find((i) => i.piece.id === p.id)
    const prefer: Slot[] =
      p.category === 'top' ? ['top', 'mid'] : p.category === 'outer' ? ['outer', 'mid'] : allowedSlots(p)
    if (current && allowedSlots(p).includes(current.slot)) prefer.unshift(current.slot)
    const slot = prefer.find(
      (k) =>
        !slots.some((used) => conflicts(used, k)) &&
        !base.items.some((i) => i.locked && i.piece.id !== p.id && conflicts(i.slot, k)),
    )
    if (!slot || slots.length >= maxItems) {
      plan[p.id] = 'later'
      continue
    }
    slots.push(slot)
    plan[p.id] = slot
  }
  return plan
}

function compose(base: Look, pieces: Piece[], picks: Assignment) {
  const blocked: string[] = []
  const pending: string[] = []
  const layers: { piece: Piece; slot: Slot; locked: boolean }[] = []
  for (const p of pieces) {
    const slot = picks[p.id]
    if (slot === 'later') continue
    if (slot === 'classify') {
      pending.push(p.id)
      continue
    }
    const match = base.items.find((i) => i.piece.id === p.id)
    const locked = base.items.find((i) => i.locked && conflicts(i.slot, slot) && i.piece.id !== p.id)
    if (locked) {
      blocked.push(locked.piece.name + ' 已固定，请换个位置或另建一套。')
      continue
    }
    if (match?.locked && (match.slot !== slot || match.piece.revision !== p.revision)) {
      blocked.push(match.piece.name + ' 已固定，请先回到搭配台解锁。')
      continue
    }
    if (layers.some((i) => conflicts(i.slot, slot))) {
      blocked.push('同一位置有多件衣服，先选一件。')
      continue
    }
    layers.push({ piece: p, slot, locked: match?.locked ?? false })
  }
  const stays = base.items.filter(
    (i) => !layers.some((r) => r.piece.id === i.piece.id || conflicts(r.slot, i.slot)),
  )
  const removed = base.items.filter(
    (i) => !stays.includes(i) && !layers.some((r) => r.piece.id === i.piece.id),
  )
  const count = stays.length + layers.length
  if (count > maxItems)
    blocked.push('合起来有 ' + count + ' 件。一套最多 ' + maxItems + ' 件，请把部分单品留在衣橱。')
  const replaceOnly =
    count === base.items.length && layers.every((r) => base.items.some((i) => i.slot === r.slot))
  const items = replaceOnly
    ? sortItems([...stays, ...layers.map((r) => ({ ...base.items.find((i) => i.slot === r.slot)!, ...r }))])
    : arrange([...stays, ...layers])
  return { blocked, pending, layers, removed, look: { ...base, items }, kept: stays.length }
}

export function Assemble({ pieces }: { pieces: Piece[] }) {
  const s = useStudio(),
    task = useTask()
  const [mode, destination] = useState<Target>(
    s.look.items.length && !sampleOnly(s.look) ? 'current' : 'new',
  )
  const [plans, change] = useState(() => ({
    current: proposals(pieces, s.look),
    new: proposals(pieces, blank()),
  }))
  const [remember, enable] = useState(true)
  const base = mode === 'current' ? s.look : blank()
  const picks = plans[mode]
  const { blocked, pending, layers, removed, look, kept } = compose(base, pieces, picks)
  const left = pieces.filter((p) => picks[p.id] === 'later')
  const unknown = layers.filter((i) => i.piece.category === 'other' && !isDemo(i.piece))
  const choose = (id: string, slot: Choice) => {
    const next: Assignment = { ...picks }
    if (slot !== 'later' && slot !== 'classify') {
      for (const [other, was] of Object.entries(picks)) {
        if (id !== other && was !== 'classify' && was !== 'later' && conflicts(slot, was))
          next[other] = 'later'
      }
    }
    next[id] = slot
    change({ ...plans, [mode]: next })
  }
  async function apply() {
    if (blocked.length || pending.length || !layers.length) return
    const revised =
      unknown.length && remember
        ? await call<Piece[]>('closet.save', {
            pieces: unknown.map((row) => ({
              ...row.piece,
              category: row.slot === 'mid' ? 'top' : row.slot === 'extra2' ? 'extra' : row.slot,
            })),
          })
        : []
    if (revised.length) await s.refresh()
    const items = look.items.map((r) => ({
      ...r,
      piece: revised.find((p) => p.id === r.piece.id) ?? r.piece,
    }))
    const current = mode === 'current'
    s.change({
      look: { ...look, items },
      base: current ? plain(s.look) : null,
      editing: current ? s.draft.editing : null,
    })
    s.setConfig(null)
    s.selectSlot(null)
    s.switchSource(!sampleOnly(look))
    s.show(null)
    await s.go('board')
    s.announce(
      '这套共 ' +
        items.length +
        ' 件。' +
        (left.length ? left.length + ' 件仍在衣橱。' : '') +
        '撤销可回到上一套。',
    )
  }
  const label = mode === 'current' ? '加入当前搭配' : '开始新搭配'
  return (
    <Modal
      title="安排这几件衣服"
      subtitle="单品已在衣橱。给每件选一个穿着位置，同一位置只留最后选的那件。"
      layout="wide"
      className="assemble"
      onClose={() => {
        if (!task.running) s.show(null)
      }}
      footer={
        <>
          <button className="button quiet left" disabled={task.running} onClick={() => s.show(null)}>
            只留在衣橱
          </button>
          <button className="button" onClick={() => change({ ...plans, [mode]: proposals(pieces, base) })}>
            <RefreshCw />
            重新安排
          </button>
          <button
            className="button primary"
            disabled={task.running || !!blocked.length || !!pending.length || !layers.length}
            onClick={() => task.work(apply)}
          >
            {label}
            <ArrowRight />
          </button>
        </>
      }
    >
      <InlineIssue>{task.error}</InlineIssue>
      <div className="assembly-grid">
        <div className="stack assembly-preview">
          {s.look.items.length > 0 && (
            <Segmented
              label="放到哪里"
              items={{ new: '新建一套', current: '接着当前搭配' }}
              value={mode}
              onChange={destination}
            />
          )}
          {look.items.length ? (
            <Paper look={look} size={640} labels />
          ) : (
            <Empty title="先安排一件" note="选择右边的穿着位置，预览就会出现在这里。" />
          )}
          <div className="row between">
            <h3>
              本套 {look.items.length} / {maxItems} 件
            </h3>
            <small className="muted">
              {kept ? '保留 ' + kept + ' 件 · ' : ''}本次选择 {layers.length} 件
            </small>
          </div>
          {blocked.length ? (
            <Hint kind="warn">{blocked[0]}</Hint>
          ) : pending.length ? (
            <Hint kind="warn">还需给 {pending.length} 件指定位置。暂时用不到的可以选择“留在衣橱”。</Hint>
          ) : removed.length ? (
            <Hint>
              只在这套里换下{removed.map((r) => r.piece.name).join('、')}。可在搭配台和上一套对照。
            </Hint>
          ) : (
            <small className="muted">
              {left.length
                ? left.length + ' 件将留在衣橱，不加入本套。'
                : mode === 'current'
                  ? '当前搭配会保留为对照。'
                  : '平铺位置可以稍后拖动调整。'}
            </small>
          )}
        </div>
        <section className="stack small-gap">
          <div className="row between">
            <h3>这次选的 {pieces.length} 件</h3>
            <button
              className="text-action quiet"
              onClick={() =>
                change({ ...plans, [mode]: Object.fromEntries(pieces.map((p) => [p.id, 'later'])) })
              }
            >
              全部暂不加入
            </button>
          </div>
          <div className="assembly-rows">
            {pieces.map((p) => {
              const pos = picks[p.id]
              const active = pos !== 'later' && pos !== 'classify'
              const old = active && base.items.find((i) => conflicts(pos, i.slot) && i.piece.id !== p.id)
              const options: Partial<Record<Choice, string>> = {}
              if (p.category === 'other') options.classify = '请选择位置'
              for (const k of allowedSlots(p)) options[k] = k === 'top' ? '上衣 / 内搭' : slotNames[k]
              options.later = '留在衣橱'
              return (
                <div key={p.id} className={'assembly-row' + (active ? ' chosen' : '')}>
                  <Art idKey={p.asset} size={128} scaleLazy alt="" />
                  <div className="grow">
                    <strong className="clip" title={p.name}>
                      {p.name}
                    </strong>
                    {old ? (
                      <div className="row tight">
                        <ArrowLeftRight size={14} />
                        <small className="clip">换下{old.piece.name}</small>
                      </div>
                    ) : (
                      <small>
                        {categoryNames[p.category]}
                        {p.ownership === 'wish' ? ' · 想买' : ''}
                      </small>
                    )}
                  </div>
                  {active ? (
                    base.items.some((i) => i.piece.id === p.id && i.locked) ? (
                      <LockKeyhole size={16} />
                    ) : (
                      <Check size={16} />
                    )
                  ) : (
                    <span />
                  )}
                  <SelectField
                    title={p.name + '的穿着位置'}
                    hiddenTitle
                    value={pos}
                    items={options as Record<Choice, string>}
                    onChange={(v) => choose(p.id, v)}
                  />
                </div>
              )
            })}
          </div>
          {unknown.length > 0 && (
            <Toggle value={remember} onChange={enable}>
              也为这 {unknown.length} 件待分类单品补上品类
            </Toggle>
          )}
        </section>
      </div>
    </Modal>
  )
}
