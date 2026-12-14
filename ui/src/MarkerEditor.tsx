import { useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, ArrowLeft, ArrowUp, ArrowDown, RotateCcw, Check, LoaderCircle } from 'lucide-react'
import { Art, Hint, IconButton, InlineIssue, Modal, Segmented, SelectField, useTask } from './shared'
import { clamp } from './model'
import type { Markers, MarkerView, Point, Photos, RegionName, Role, Mark } from './types'

const names: Record<Mark, string> = {
  crown: '头顶',
  ground: '脚底',
  abdomen: '腹部',
  hips: '臀部',
  thigh: '单侧大腿',
}
const hues: Record<Mark, string> = {
  crown: '#ffcd4a',
  ground: '#ffcd4a',
  abdomen: '#f76d43',
  hips: '#36b3ff',
  thigh: '#3ad492',
}
const regions: RegionName[] = ['abdomen', 'hips', 'thigh']
type End = { name: Mark; index: 'a' | 'b' }
const reference = (view: MarkerView, e: End) => {
  if (e.name === 'crown' || e.name === 'ground') return view[e.name]
  return view.rows[e.name][e.index]
}
function Points({
  view,
  role,
  selected,
  pick,
  update,
}: {
  view: MarkerView
  role: Role
  selected: End | null
  pick: (w: End) => void
  update: (p: Point, e: End) => void
}) {
  const [w, h] = view.size_px
  const moving = useRef<End | null>(null)
  function position(e: PointerEvent<SVGSVGElement>) {
    const screen = e.currentTarget.getScreenCTM()
    if (!screen || !moving.current) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(screen.inverse())
    update([p.x, p.y], moving.current)
  }
  const sw = Math.max(w, h) / 245
  const dot = (name: Mark, index: 'a' | 'b' = 'a') => {
    const coord = reference(view, { name, index })
    const selectedDot = selected?.name === name && selected.index === index
    return (
      <circle
        key={name + index}
        cx={coord[0]}
        cy={coord[1]}
        r={sw * (selectedDot ? 5.3 : 4.3)}
        fill={hues[name]}
        stroke={selectedDot ? '#fff' : '#33251f'}
        strokeWidth={selectedDot ? sw * 1.5 : sw}
        onPointerDown={(e) => {
          moving.current = { name, index }
          pick({ name, index })
          e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId)
        }}
      />
    )
  }
  return (
    <svg
      viewBox={'0 0 ' + w + ' ' + h}
      className="adjust-marks"
      aria-label={role === 'front' ? '正面标记' : '侧面标记'}
      role="img"
      onPointerMove={position}
      onPointerUp={() => {
        moving.current = null
      }}
      onPointerCancel={() => {
        moving.current = null
      }}
    >
      {(['crown', 'ground'] as const).map((name) => (
        <g key={name}>
          <line x1="0" y1={view[name][1]} x2={w} y2={view[name][1]} stroke={hues[name]} strokeWidth={sw} />
          {dot(name)}
        </g>
      ))}
      {regions.map((name) => {
        const row = view.rows[name]
        return (
          <g key={name}>
            <line
              x1={row.a[0]}
              y1={row.a[1]}
              x2={row.b[0]}
              y2={row.b[1]}
              stroke={hues[name]}
              strokeWidth={sw * 1.35}
              strokeDasharray={row.mode === 'skip' ? sw * 2 + ' ' + sw * 2 : undefined}
            />
            {dot(name)}
            {dot(name, 'b')}
          </g>
        )
      })}
    </svg>
  )
}

export function MarkerEditor({
  initial,
  photos,
  onSave,
  onClose,
}: {
  initial: Markers
  photos: Photos
  onSave: (v: Markers | null) => Promise<void>
  onClose: () => void
}) {
  const [markers, set] = useState(() => structuredClone(initial))
  const [role, choose] = useState<Role>('front')
  const [point, pick] = useState<End>({ name: 'crown', index: 'a' })
  const task = useTask()
  const view = markers.views[role]
  const selected = reference(view, point)
  const change = (key: Role, cb: (v: MarkerView) => void) => {
    set((prev) => {
      const next = structuredClone(prev)
      next.reviewed = false
      cb(next.views[key])
      return next
    })
  }
  function update(r: Role, xy: Point, e: End) {
    change(r, (v) => {
      const [w, h] = v.size_px
      const p = reference(v, e)
      p[0] = clamp(Math.round(xy[0] * 10) / 10, 0, w - 1)
      p[1] = clamp(Math.round(xy[1] * 10) / 10, 0, h - 1)
    })
  }
  const nudge = (x: number, y: number) => update(role, [selected[0] + x, selected[1] + y], point)
  const count = Object.values(markers.views)
    .flatMap((v) => Object.values(v.rows))
    .filter((row) => row.mode !== 'skip').length
  return (
    <Modal
      layout="lightbox"
      className="marker-dialog"
      title="检查照片标记"
      onClose={() => {
        if (!task.running) onClose()
      }}
      subtitle="把标尺放到头顶和脚底。只画身体两侧的可见轮廓，不把手臂算进去。"
      footer={
        <>
          <button
            className="button quiet left"
            disabled={task.running}
            onClick={() => set(structuredClone(initial))}
          >
            <RotateCcw />
            重置修改
          </button>
          <button className="button" disabled={task.running} onClick={onClose}>
            取消
          </button>
          {initial.reviewed && (
            <button
              className="button"
              disabled={task.running}
              onClick={() => task.work(() => onSave(null))}
            >
              停用照片校正
            </button>
          )}
          <button
            className="button primary"
            disabled={!count || task.running}
            onClick={() => task.work(() => onSave({ ...markers, reviewed: true, reviewer: 'user' }))}
          >
            {task.running ? <LoaderCircle className="spin" /> : <Check />}按 {count} 条标记重新计算
          </button>
        </>
      }
    >
      <div className="markers-body">
        <div className="marker-photos">
          {(['front', 'side'] as Role[]).map((r) => (
            <div className={'marker-view ' + (r === role ? 'chosen' : '')} key={r}>
              <button className="marker-choice" onClick={() => choose(r)}>
                {r === 'front' ? '正面' : '侧面'}
              </button>
              <div className="marks-area">
                <Art
                  space="person"
                  idKey={photos[r]}
                  alt={r === 'front' ? '正面全身照' : '侧面全身照'}
                  size={1600}
                />
                <Points
                  view={markers.views[r]}
                  role={r}
                  selected={r === role ? point : null}
                  pick={(e) => {
                    choose(r)
                    pick(e)
                  }}
                  update={(p, e) => update(r, p, e)}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="marker-tools scroll stack">
          <InlineIssue>{task.error}</InlineIssue>
          <Segmented
            label="当前调整角度"
            items={{ front: '正面', side: '侧面' }}
            value={role}
            onChange={choose}
          />
          <div className="stack small-gap">
            <h3>轮廓清晰度</h3>
            {regions.map((key) => (
              <div key={key} className="row between">
                <button className="marker-key" onClick={() => pick({ name: key, index: 'a' })}>
                  <i style={{ background: hues[key] }} />
                  {names[key]}
                </button>
                <SelectField
                  title={names[key]}
                  hiddenTitle
                  items={{ skip: '遮挡，不采用', loose: '宽松衣物上限', clear: '轮廓清楚' }}
                  value={view.rows[key].mode}
                  onChange={(mode) =>
                    change(role, (v) => {
                      v.rows[key].mode = mode
                    })
                  }
                />
              </div>
            ))}
          </div>
          <Hint>虚线默认跳过。只有本人检查并选择的范围才会生效，宽松衣物只用于限制上限。</Hint>
          <SelectField
            title="调节位置"
            value={point.name}
            items={names}
            onChange={(name) => pick({ name, index: 'a' })}
          />
          {point.name !== 'crown' && point.name !== 'ground' && (
            <Segmented
              label="端点"
              items={{ a: '左端', b: '右端' }}
              value={point.index}
              onChange={(index) => pick({ ...point, index })}
            />
          )}
          <div className="row center tight">
            <IconButton label="向左微调" onClick={() => nudge(-1, 0)}>
              <ArrowLeft />
            </IconButton>
            <IconButton label="向上微调" onClick={() => nudge(0, -1)}>
              <ArrowUp />
            </IconButton>
            <IconButton label="向下微调" onClick={() => nudge(0, 1)}>
              <ArrowDown />
            </IconButton>
            <IconButton label="向右微调" onClick={() => nudge(1, 0)}>
              <ArrowRight />
            </IconButton>
          </div>
          <label className="field">
            <span>倾斜角 {view.roll_degrees.toFixed(1)}°</span>
            <input
              type="range"
              min="-10"
              max="10"
              step=".1"
              value={view.roll_degrees}
              onChange={(e) => {
                const value = Number(e.target.value)
                change(role, (v) => {
                  v.roll_degrees = value
                })
              }}
            />
          </label>
          <small className="muted">仅校正画面内的倾斜，无法消除俯拍或仰拍的透视误差。</small>
        </div>
      </div>
    </Modal>
  )
}
