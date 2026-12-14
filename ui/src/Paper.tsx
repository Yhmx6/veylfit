import {
  useEffect,
  useState,
  useRef,
  type CSSProperties,
  type PointerEvent,
  type KeyboardEvent,
} from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  ArrowUpToLine,
  ArrowDownToLine,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  RotateCw,
  Minus,
  Plus,
  Trash2,
  Check,
  SlidersHorizontal,
  EyeOff,
} from 'lucide-react'
import { Art, IconButton } from './shared'
import type { Look, Slot, Worn, Position, Size } from './types'
import { aspect, clamp, colorPapers, slotName } from './model'
import { serial } from './bridge'

interface Edit {
  active: Slot | null
  pick: (slot: Slot | null) => void
  commit: (next: Look) => void
  remove: (slot: Slot) => void
  toggle: (slot: Slot) => void
  help: (message: string) => void
  onPhoto?: boolean
}
const rotation = (a: number) => ((a + 540) % 360) - 180
export function adjust(row: Worn, patch: Partial<Position>): Worn {
  const next = { ...row, ...patch }
  next.angle = rotation(next.angle)
  next.w = clamp(next.w, 0.065, 1.16)
  next.h = clamp(next.h, 0.065, 1.16)
  const padX = Math.min(next.w * 0.25, 0.22),
    padY = Math.min(next.h * 0.25, 0.22)
  next.x = clamp(next.x, padX, 1 - padX)
  next.y = clamp(next.y, padY, 1 - padY)
  return next
}

export function shortLabel(i: number) {
  return serial(i + 1)
}
type Gesture = {
  left: number
  top: number
  width: number
  height: number
  start: Worn
  row: Worn
  active: boolean
}
export function Paper({
  look,
  edit,
  labels = false,
  marker,
  className = '',
  size = 320,
  shadow = true,
  lazy = false,
  highlight,
  underlay,
  ratio = aspect,
  fade = 1,
}: {
  look: Look
  edit?: Edit
  labels?: boolean
  marker?: { slot: Slot; number: string }
  className?: string
  size?: Size
  shadow?: boolean
  lazy?: boolean
  highlight?: Slot | null
  underlay?: string
  ratio?: number
  fade?: number
}) {
  const [moving, move] = useState<Worn | null>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  function apply(row: Worn) {
    edit?.commit({ ...look, items: look.items.map((item) => (item.slot === row.slot ? row : item)) })
  }
  function start(event: PointerEvent<HTMLButtonElement>, item: Worn) {
    if (event.button !== 0 || !edit) return
    if (item.locked) return
    const area = sheet.current!.getBoundingClientRect()
    gesture.current = {
      left: event.clientX,
      top: event.clientY,
      width: area.width,
      height: area.height,
      start: item,
      row: item,
      active: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function shift(event: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current
    if (!g || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const dx = event.clientX - g.left,
      dy = event.clientY - g.top
    if (!g.active && Math.hypot(dx, dy) < 5) return
    if (!g.active) edit?.pick(g.start.slot)
    g.active = true
    const start = g.start
    g.row = adjust(start, { x: start.x + dx / g.width, y: start.y + dy / g.height })
    move(g.row)
  }
  function end(event: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    if (g.active) apply(g.row)
    move(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
  }
  function key(event: KeyboardEvent<HTMLButtonElement>, item: Worn) {
    const delta = event.shiftKey ? 0.045 : 0.009
    const cmd: Record<string, Partial<Position>> = {
      ArrowLeft: { x: item.x - delta },
      ArrowRight: { x: item.x + delta },
      ArrowUp: { y: item.y - delta },
      ArrowDown: { y: item.y + delta },
      '+': { w: item.w * 1.06, h: item.h * 1.06 },
      '=': { w: item.w * 1.06, h: item.h * 1.06 },
      '-': { w: item.w * 0.94, h: item.h * 0.94 },
      '[': { angle: item.angle - 4 },
      ']': { angle: item.angle + 4 },
    }
    if (event.key === 'Delete') {
      event.preventDefault()
      if (item.locked) edit?.help('已固定，请先解锁。')
      else edit?.remove(item.slot)
      return
    }
    if (!cmd[event.key]) return
    event.preventDefault()
    if (item.locked) {
      edit?.help('这件已固定，请先解锁。')
      return
    }
    edit?.pick(item.slot)
    apply(adjust(item, cmd[event.key]))
  }
  const bg = colorPapers[look.paper]
  return (
    <div className={'paper-box ' + className} style={{ '--paper': bg } as CSSProperties}>
      <div
        className={
          'sheet' +
          (edit ? ' editable' : '') +
          (look.paper === 'ink' ? ' inverse' : '') +
          (shadow ? ' cast' : '')
        }
        ref={sheet}
        style={
          underlay
            ? {
                width: 'min(100cqw, ' + ratio * 100 + 'cqh)',
                height: 'min(100cqh, ' + 100 / ratio + 'cqw)',
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) edit?.pick(null)
        }}
      >
        {underlay && <img alt="个人参考照" src={underlay} className="photo-underlay" draggable={false} />}
        {look.items.map((raw, index) => {
          const item = moving?.slot === raw.slot ? moving : raw
          const active = (edit?.active ?? highlight) === item.slot
          const label = shortLabel(index) + ' ' + slotName(raw.slot, look) + ' · ' + item.piece.name
          const style: CSSProperties = {
            left: item.x * 100 + '%',
            top: item.y * 100 + '%',
            width: item.w * 100 + '%',
            height: item.h * 100 + '%',
            transform: 'translate(-50%,-50%) rotate(' + item.angle + 'deg)',
            opacity: fade,
            zIndex: moving?.slot === raw.slot ? 110 : item.layer + 1,
          }
          const art = (
            <Art
              key={item.piece.asset}
              idKey={item.piece.asset}
              alt={edit ? '' : label}
              size={size}
              scaleLazy={lazy}
            />
          )
          return edit ? (
            <button
              type="button"
              key={item.slot}
              className={
                'paper-piece' +
                (edit.active === item.slot ? ' chosen' : '') +
                (item.locked ? ' locked' : '') +
                (moving?.slot === raw.slot ? ' in-motion' : '')
              }
              style={style}
              aria-label={label + (item.locked ? '，已固定' : '')}
              aria-pressed={active}
              onPointerDown={(e) => start(e, item)}
              onPointerMove={shift}
              onPointerUp={end}
              onPointerCancel={() => {
                gesture.current = null
                move(null)
              }}
              onClick={() => edit.pick(item.slot)}
              onKeyDown={(e) => key(e, item)}
            >
              {art}
            </button>
          ) : (
            <div className={'paper-piece' + (active ? ' chosen' : '')} style={style} key={item.slot}>
              {art}
            </div>
          )
        })}
        {(labels || marker) &&
          look.items.map((row, i) => {
            if (marker && row.slot !== marker.slot) return null
            const item = moving?.slot === row.slot ? moving : row
            const left = item.x < 0.52
            const above = item.y > 0.55 && item.x > 0.32 && item.x < 0.62
            const x = clamp(
              above ? item.x - item.w * 0.28 : item.x + (left ? -1 : 1) * (item.w * 0.48 + 0.03),
              0.043,
              0.957,
            )
            const y = clamp(above ? item.y - item.h * 0.62 : item.y - item.h * 0.224, 0.04, 0.96)
            const chosen = (edit?.active ?? marker?.slot ?? highlight) === item.slot
            const style: CSSProperties = { left: x * 100 + '%', top: y * 100 + '%' }
            const cls =
              'piece-number ' +
              (above ? 'up' : left ? 'from-left' : 'from-right') +
              (chosen ? ' marked' : '')
            return edit ? (
              <button
                key={item.slot}
                type="button"
                className={cls}
                style={style}
                onClick={() => edit.pick(item.slot)}
                aria-label={'选择 ' + item.piece.name}
              >
                {shortLabel(i)}
              </button>
            ) : (
              <span key={item.slot} className={cls} style={style}>
                {marker?.number ?? shortLabel(i)}
              </span>
            )
          })}
      </div>
    </div>
  )
}

export function ItemTools({ look, item, edit }: { look: Look; item: Worn; edit: Edit }) {
  const [positioning, setPositioning] = useState(false)
  useEffect(() => setPositioning(false), [item.slot])
  const change = (delta: Partial<Position>) => {
    if (item.locked) return
    edit.commit({ ...look, items: look.items.map((r) => (r.slot === item.slot ? adjust(r, delta) : r)) })
  }
  const reorder = (front: boolean) => {
    const rest = look.items.filter((r) => r.slot !== item.slot).sort((a, b) => a.layer - b.layer)
    const all = front ? [...rest, item] : [item, ...rest]
    edit.commit({ ...look, items: look.items.map((r) => ({ ...r, layer: all.indexOf(r) })) })
  }
  const canZoomIn = Math.max(item.w, item.h) < 1.09,
    canZoomOut = Math.min(item.w, item.h) > 0.077
  return (
    <div className="art-tools" role="group" aria-label="编辑画布单品">
      <strong className="clip">{item.piece.name}</strong>
      {item.locked ? (
        <span className="muted">已固定</span>
      ) : (
        <>
          {positioning ? (
            <div className="row tight">
              <IconButton label="左移" onClick={() => change({ x: item.x - 0.02 })}>
                <ArrowLeft />
              </IconButton>
              <IconButton label="右移" onClick={() => change({ x: item.x + 0.02 })}>
                <ArrowRight />
              </IconButton>
              <IconButton label="上移" onClick={() => change({ y: item.y - 0.02 })}>
                <ArrowUp />
              </IconButton>
              <IconButton label="下移" onClick={() => change({ y: item.y + 0.02 })}>
                <ArrowDown />
              </IconButton>
              <IconButton label="置于顶层" onClick={() => reorder(true)}>
                <ArrowUpToLine />
              </IconButton>
              <IconButton label="置于底层" onClick={() => reorder(false)}>
                <ArrowDownToLine />
              </IconButton>
            </div>
          ) : (
            <div className="row tight">
              <IconButton
                label="缩小"
                disabled={!canZoomOut}
                onClick={() => change({ w: item.w * 0.93, h: item.h * 0.93 })}
              >
                <Minus />
              </IconButton>
              <IconButton
                label="放大"
                disabled={!canZoomIn}
                onClick={() => change({ w: item.w * 1.07, h: item.h * 1.07 })}
              >
                <Plus />
              </IconButton>
              <IconButton label="逆时针旋转" onClick={() => change({ angle: item.angle - 5 })}>
                <RotateCcw />
              </IconButton>
              <IconButton label="顺时针旋转" onClick={() => change({ angle: item.angle + 5 })}>
                <RotateCw />
              </IconButton>
            </div>
          )}
          <IconButton
            label={positioning ? '返回大小与旋转' : '位置与图层'}
            aria-pressed={positioning}
            onClick={() => setPositioning(!positioning)}
          >
            <SlidersHorizontal />
          </IconButton>
        </>
      )}
      <span className="divider-v" />
      <IconButton
        label={(item.locked ? '解锁' : '固定') + (edit.onPhoto ? '比色位置' : '单品')}
        onClick={() => edit.toggle(item.slot)}
      >
        {item.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
      </IconButton>
      <IconButton
        label={edit.onPhoto ? '暂时隐藏此图层' : '从本套移除'}
        disabled={item.locked}
        onClick={() => edit.remove(item.slot)}
      >
        {edit.onPhoto ? <EyeOff /> : <Trash2 />}
      </IconButton>
      <IconButton label="完成调整" onClick={() => edit.pick(null)}>
        <Check />
      </IconButton>
    </div>
  )
}
