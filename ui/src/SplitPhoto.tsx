import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Plus, Trash2, RotateCcw, LoaderCircle } from 'lucide-react'
import { asset, call, loadImage, message, serial } from './bridge'
import { categoryNames, clamp } from './model'
import type { Box, Category, Point, Staged } from './types'
import { Hint, InlineIssue, InputField, Modal, SelectField, Segmented, Toggle, useTask } from './shared'

type Part = { box: Box; category: Category; name: string }
type Template = 'model' | 'pair' | 'stack'
function template(kind: Template): Part[] {
  if (kind === 'pair')
    return [
      { box: [0.025, 0.045, 0.48, 0.95], category: 'top', name: '' },
      { box: [0.52, 0.045, 0.975, 0.95], category: 'bottom', name: '' },
    ]
  if (kind === 'stack')
    return [
      { box: [0.04, 0.02, 0.96, 0.497], category: 'top', name: '' },
      { box: [0.04, 0.501, 0.96, 0.98], category: 'bottom', name: '' },
    ]
  return [
    { box: [0.16, 0.16, 0.84, 0.55], category: 'top', name: '' },
    { box: [0.24, 0.48, 0.76, 0.89], category: 'bottom', name: '' },
    { box: [0.19, 0.88, 0.81, 0.99], category: 'shoes', name: '' },
  ]
}
type Corner = 'move' | 'new' | 'tl' | 'tr' | 'bl' | 'br'
export function SplitPhoto({
  row,
  close,
  save,
}: {
  row: Staged
  close: () => void
  save: (items: Staged[]) => void
}) {
  const [image, loaded] = useState<HTMLImageElement | null>(null)
  const [parts, set] = useState(() => template('model'))
  const [active, choose] = useState(0)
  const [kind, select] = useState<Template>('model')
  const [removeBG, cut] = useState(false)
  const task = useTask()
  const dragging = useRef<{ start: Point; part: number; box: Box; mode: Corner } | null>(null)
  const current = parts[active],
    stage = useRef<HTMLDivElement>(null)
  const [status, progress] = useState('')
  const [issue, failed] = useState('')
  useEffect(() => {
    let live = true
    void asset('closet', row.piece.original, 2400)
      .then(loadImage)
      .then((im) => {
        if (!live) return
        loaded(im)
        if (im.width > im.height * 1.16) {
          select('pair')
          set(template('pair'))
        }
      })
      .catch((e) => {
        if (live) failed(message(e))
      })
    return () => {
      live = false
    }
  }, [row.piece.original])
  function patch(idx: number, delta: Partial<Part>) {
    set((old) => old.map((entry, i) => (i === idx ? { ...entry, ...delta } : entry)))
  }
  function xy(event: PointerEvent): Point {
    const r = stage.current!.getBoundingClientRect()
    return [clamp((event.clientX - r.x) / r.width, 0, 1), clamp((event.clientY - r.y) / r.height, 0, 1)]
  }
  function begin(e: PointerEvent, part: number, mode: Corner) {
    e.preventDefault()
    e.stopPropagation()
    if (!image || task.running) return
    stage.current!.setPointerCapture(e.pointerId)
    dragging.current = { start: xy(e), part, mode, box: parts[part].box }
    choose(part)
  }
  function move(e: PointerEvent) {
    const d = dragging.current
    if (!d) return
    const [x, y] = xy(e),
      [x0, y0, x1, y1] = d.box,
      [a, b] = d.start
    const minW = 32 / image!.naturalWidth,
      minH = 32 / image!.naturalHeight
    if (d.mode === 'move') {
      const dx = clamp(x - a, -x0, 1 - x1),
        dy = clamp(y - b, -y0, 1 - y1)
      patch(d.part, { box: [x0 + dx, y0 + dy, x1 + dx, y1 + dy] })
    } else if (d.mode === 'new') {
      if (Math.abs(a - x) < minW || Math.abs(b - y) < minH) return
      patch(d.part, { box: [Math.min(a, x), Math.min(b, y), Math.max(x, a), Math.max(y, b)] })
    } else {
      patch(d.part, {
        box: [
          d.mode.endsWith('l') ? Math.min(x, x1 - minW) : x0,
          d.mode.startsWith('t') ? Math.min(y, y1 - minH) : y0,
          d.mode.endsWith('r') ? Math.max(x, x0 + minW) : x1,
          d.mode.startsWith('b') ? Math.max(y, y0 + minH) : y1,
        ].map((v) => clamp(v, 0, 1)) as Box,
      })
    }
  }
  function editEdge(k: number, v: number) {
    const next = [...current.box] as Box
    next[k] = k < 2 ? clamp(v / 100, 0, next[k + 2] - 0.025) : clamp(v / 100, next[k - 2] + 0.025, 1)
    patch(active, { box: next })
  }
  async function split() {
    if (!image) return
    const prepared: Staged[] = []
    for (const [i, part] of parts.entries()) {
      progress('正在取出第 ' + (i + 1) + ' 件…')
      const [x0, y0, x1, y1] = part.box
      const w = Math.round((x1 - x0) * image.naturalWidth),
        h = Math.round((y1 - y0) * image.naturalHeight)
      if (w < 32 || h < 32) {
        choose(i)
        throw new Error('第 ' + (i + 1) + ' 个选区太小，请让宽高都达到 32 像素。')
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas
        .getContext('2d')!
        .drawImage(
          image,
          Math.round(x0 * image.naturalWidth),
          Math.round(y0 * image.naturalHeight),
          w,
          h,
          0,
          0,
          w,
          h,
        )
      const title = part.name.trim() || categoryNames[part.category] + ' ' + serial(i + 1)
      const item = await call<Staged>('closet.stage', {
        name: title + '.png',
        data: canvas.toDataURL('image/png'),
        cut: removeBG,
      })
      item.piece = {
        ...item.piece,
        name: title,
        category: part.category,
        original: row.piece.original,
        ownership: row.piece.ownership,
        sourceType: kind === 'model' ? 'person' : 'flat',
        seasons: row.piece.seasons,
        tags: row.piece.tags,
      }
      prepared.push({
        ...item,
        file: row.file,
        allowDuplicate: true,
        duplicate: null,
        notice: '从同一张参考中单独框选。请核对选区和品类。',
      })
    }
    save(prepared)
  }
  const changeTemplate = (t: Template) => {
    select(t)
    set(template(t))
    choose(0)
  }
  return (
    <Modal
      title="从一张照片拆出多件"
      subtitle="拖动框的位置和四角，或在空白处重画当前选区。每个框是一件单品。"
      layout="wide"
      className="split-photo"
      onClose={() => {
        if (!task.running) close()
      }}
      footer={
        <>
          <button
            className="button quiet left"
            onClick={() => changeTemplate(kind)}
            disabled={task.running}
          >
            <RotateCcw />
            重置选区
          </button>
          <button className="button" onClick={close} disabled={task.running}>
            取消
          </button>
          <button
            className="button primary"
            onClick={() => task.work(split)}
            disabled={task.running || !image || parts.length < 2}
          >
            {task.running ? (
              <>
                <LoaderCircle className="spin" />
                {status}
              </>
            ) : (
              <>
                <Check />
                拆为 {parts.length} 件
              </>
            )}
          </button>
        </>
      }
    >
      <div className="split-arrange">
        <div className="split-ground">
          {image ? (
            <div
              ref={stage}
              className="split-bounds"
              style={{
                aspectRatio: image.naturalWidth + '/' + image.naturalHeight,
                width: 'min(100cqw, ' + (100 * image.naturalWidth) / image.naturalHeight + 'cqh)',
              }}
              onPointerDown={(e) => begin(e, active, 'new')}
              onPointerMove={move}
              onPointerUp={() => {
                dragging.current = null
              }}
              onPointerCancel={() => {
                dragging.current = null
              }}
            >
              <img src={image.src} alt="需要拆分的衣物原图" draggable={false} />
              {parts.map(({ box: [l, t, r, b], category }, i) => (
                <div
                  key={i}
                  className={'split-region' + (i === active ? ' selected' : '')}
                  style={{
                    left: l * 100 + '%',
                    top: t * 100 + '%',
                    width: (r - l) * 100 + '%',
                    height: (b - t) * 100 + '%',
                  }}
                  onPointerDown={(e) => begin(e, i, 'move')}
                >
                  <span>
                    {serial(i + 1)} · {categoryNames[category]}
                  </span>
                  {i === active &&
                    (['tl', 'tr', 'bl', 'br'] as const).map((k) => (
                      <i key={k} className={'grip ' + k} onPointerDown={(e) => begin(e, i, k)} />
                    ))}
                </div>
              ))}
            </div>
          ) : (
            <span>准备原图…</span>
          )}
        </div>
        <div className="stack split-controls">
          <InlineIssue>{issue || task.error}</InlineIssue>
          <Segmented
            label="设置选区"
            items={{ model: '全身穿搭', pair: '左右分布', stack: '上下分布' }}
            value={kind}
            onChange={changeTemplate}
          />
          <div className="row wrap choose-region">
            {parts.map((part, i) => (
              <button
                key={i}
                className="button small"
                aria-pressed={active === i}
                onClick={() => choose(i)}
              >
                {serial(i + 1)} {categoryNames[part.category]}
              </button>
            ))}
            {parts.length < 8 && (
              <button
                className="button small"
                onClick={() => {
                  set([...parts, { box: [0.32, 0.32, 0.68, 0.68], category: 'extra', name: '' }])
                  choose(parts.length)
                }}
              >
                <Plus />
                加一件
              </button>
            )}
          </div>
          <div className="grid-two">
            <SelectField
              title="所选品类"
              items={categoryNames}
              value={current.category}
              onChange={(category) => patch(active, { category })}
            />
            <InputField
              label="单品名称"
              placeholder={categoryNames[current.category] + ' ' + serial(active + 1)}
              value={current.name}
              onChange={(name) => patch(active, { name })}
            />
          </div>
          <div className="region-edges">
            {['左', '上', '右', '下'].map((label, i) => (
              <label className="field" key={i}>
                <span>{label} %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={Math.round(current.box[i] * 100)}
                  onChange={(e) => editEdge(i, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          <div className="row wrap between">
            <Toggle value={removeBG} onChange={cut}>
              分别自动抠图
            </Toggle>
            <button
              className="text-action danger-text"
              disabled={parts.length <= 2}
              onClick={() => {
                set(parts.filter((_, i) => i !== active))
                choose(Math.max(0, active - 1))
              }}
            >
              <Trash2 size={15} />
              删掉这个框
            </button>
          </div>
          <Hint>
            拆分后逐件检查。请避免框入模特脸部和无关文字。原图副本保留在本机，导出试穿时使用当前选区。
          </Hint>
        </div>
      </div>
    </Modal>
  )
}
