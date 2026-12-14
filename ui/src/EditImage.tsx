import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Eraser,
  Crop,
  Brush,
  Undo2,
  RotateCcw,
  Scissors,
  Check,
  ZoomIn,
  ZoomOut,
  Eye,
  LoaderCircle,
} from 'lucide-react'
import { call, asset, loadImage } from './bridge'
import { clamp } from './model'
import { Hint, IconButton, InlineIssue, Modal, useTask } from './shared'
import type { Box } from './types'

type Kind = 'crop' | 'erase' | 'restore'
type Stroke = { kind: 'erase' | 'restore'; size: number; points: [number, number][] }
type Edited = { asset: string; color: string }
type CropProps = {
  source: string
  active?: string
  originalKey?: string
  caption?: string
  initial?: Box
  face?: boolean
  onClose: () => void
  onDone: (photo: string, rect: Box) => void | Promise<void>
  outline?: string
}
const full: Box = [0, 0, 1, 1]

export function CropTool({
  source,
  active,
  originalKey,
  caption = '裁切衣物',
  initial = full,
  face = false,
  onClose,
  onDone,
  outline,
}: CropProps) {
  const [base, setBase] = useState(active || source)
  const [tool, setTool] = useState<Kind>('crop')
  const [rect, setRect] = useState<Box>(initial)
  const [radius, setRadius] = useState(20)
  const [zoom, setZoom] = useState(1)
  const [info, setInfo] = useState(outline || '')
  const [loaded, setLoaded] = useState(false)
  const [, bump] = useState(0)
  const [dark, toggle] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const original = useRef<HTMLCanvasElement | null>(null)
  const background = useRef<HTMLImageElement | null>(null)
  const edits = useRef<Stroke[]>([])
  const drag = useRef<{ p: [number, number]; kind: 'box' | 'move' | 'stroke'; start: Box } | null>(null)
  const tip = useRef<HTMLDivElement>(null)
  const { error, setError, work, running } = useTask()
  function paint(stroke: Stroke, from = 0) {
    const ctx = canvasRef.current!.getContext('2d')!
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = stroke.size
    if (stroke.kind === 'erase') {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = '#000'
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = ctx.createPattern(original.current!, 'no-repeat')!
    }
    ctx.beginPath()
    const list = stroke.points
    ctx.moveTo(...list[from])
    if (list.length === 1) ctx.lineTo(list[0][0] + 0.01, list[0][1])
    else for (let i = from + 1; i < list.length; i++) ctx.lineTo(...list[i])
    ctx.stroke()
    ctx.restore()
  }
  function redraw() {
    const canvas = canvasRef.current
    if (!canvas || !background.current) return
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(background.current, 0, 0, canvas.width, canvas.height)
    for (const stroke of edits.current) paint(stroke)
    bump((v) => v + 1)
  }
  useEffect(() => {
    let current = true
    setLoaded(false)
    Promise.all([loadImage(source), loadImage(base)])
      .then(([raw, shown]) => {
        if (!current || !canvasRef.current) return
        const canvas = canvasRef.current
        const sc = Math.min(1, 2000 / Math.max(shown.naturalWidth, shown.naturalHeight))
        canvas.width = Math.round(shown.naturalWidth * sc)
        canvas.height = Math.round(shown.naturalHeight * sc)
        const backing = document.createElement('canvas')
        backing.width = canvas.width
        backing.height = canvas.height
        const compatible =
          Math.abs(raw.naturalWidth / raw.naturalHeight - shown.naturalWidth / shown.naturalHeight) < 0.002
        backing.getContext('2d')!.drawImage(compatible ? raw : shown, 0, 0, canvas.width, canvas.height)
        original.current = backing
        background.current = shown
        edits.current = []
        redraw()
        setLoaded(true)
      })
      .catch(() => {
        if (current) setError('暂时不能显示原图，请重新选择照片。')
      })
    return () => {
      current = false
    }
  }, [source, base])
  const point = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const b = e.currentTarget.getBoundingClientRect()
    return [clamp((e.clientX - b.left) / b.width, 0, 1), clamp((e.clientY - b.top) / b.height, 0, 1)]
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (!loaded || running || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = point(e)
    const inside =
      rect[0] < p[0] &&
      p[0] < rect[2] &&
      rect[1] < p[1] &&
      p[1] < rect[3] &&
      (rect[2] - rect[0] < 0.97 || rect[3] - rect[1] < 0.97)
    drag.current = { p, kind: tool === 'crop' ? (inside ? 'move' : 'box') : 'stroke', start: rect }
    if (tool !== 'crop') {
      const canvas = e.currentTarget
      const stroke: Stroke = {
        kind: tool,
        points: [[p[0] * canvas.width, p[1] * canvas.height]],
        size: (radius * canvas.width) / canvas.getBoundingClientRect().width,
      }
      edits.current.push(stroke)
      paint(stroke)
      bump((v) => v + 1)
    }
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget
    const [x, y] = point(e)
    const d = drag.current
    if (tip.current) {
      tip.current.style.display = tool === 'crop' ? 'none' : 'block'
      tip.current.style.left = x * 100 + '%'
      tip.current.style.top = y * 100 + '%'
    }
    if (!d) return
    if (d.kind === 'stroke') {
      const stroke = edits.current.at(-1)!
      stroke.points.push([x * canvas.width, y * canvas.height])
      paint(stroke, stroke.points.length - 2)
    } else if (d.kind === 'move') {
      const [x0, y0, x1, y1] = d.start
      const dx = clamp(x - d.p[0], -x0, 1 - x1),
        dy = clamp(y - d.p[1], -y0, 1 - y1)
      setRect([x0 + dx, y0 + dy, x1 + dx, y1 + dy])
    } else {
      setRect([Math.min(x, d.p[0]), Math.min(y, d.p[1]), Math.max(x, d.p[0]), Math.max(y, d.p[1])])
    }
  }
  const end = () => {
    drag.current = null
  }
  async function apply() {
    const canvas = canvasRef.current!
    const [l, t, r, b] = rect
    const w = Math.round((r - l) * canvas.width),
      h = Math.round((b - t) * canvas.height)
    if (w < 32 || h < 32) throw new Error('裁切范围太小，请保留至少 32 × 32 像素。')
    const selected = document.createElement('canvas')
    selected.width = w
    selected.height = h
    selected
      .getContext('2d')!
      .drawImage(canvas, Math.round(canvas.width * l), Math.round(canvas.height * t), w, h, 0, 0, w, h)
    await onDone(selected.toDataURL('image/png'), rect)
  }
  function edge(i: number, v: number) {
    const next = [...rect] as Box
    next[i] = i < 2 ? clamp(v / 100, 0, next[i + 2] - 0.02) : clamp(v / 100, next[i - 2] + 0.02, 1)
    setRect(next)
  }
  return (
    <Modal
      title={caption}
      layout="wide"
      className="photo-editor"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="button quiet left"
            onClick={() => {
              setBase(source)
              setTool('crop')
              setRect(full)
              edits.current = []
              redraw()
              setInfo('已恢复原始画面。')
            }}
          >
            <RotateCcw />
            恢复原图
          </button>
          <button className="button" onClick={onClose}>
            取消
          </button>
          <button className="button primary" disabled={running || !loaded} onClick={() => work(apply)}>
            <Check />
            {face ? '使用选区' : '应用到单品'}
          </button>
        </>
      }
    >
      <div className="cut-layout">
        <div className="cut-work">
          <div className={'cut-viewport scroll' + (dark ? ' charcoal' : '')}>
            <div className="cut-frame" style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }}>
              <div className="cut-inner">
                <canvas
                  ref={canvasRef}
                  className={'cut-canvas tool-' + tool}
                  onPointerDown={down}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                  onPointerLeave={() => {
                    if (tip.current) tip.current.style.display = 'none'
                  }}
                />
                {loaded && (
                  <div
                    className="crop-area"
                    style={{
                      left: rect[0] * 100 + '%',
                      top: rect[1] * 100 + '%',
                      width: (rect[2] - rect[0]) * 100 + '%',
                      height: (rect[3] - rect[1]) * 100 + '%',
                    }}
                  />
                )}
                <div ref={tip} className="brush-dot" style={{ width: radius, height: radius }} />
              </div>
            </div>
          </div>
          <div className="row between">
            <button className="text-action quiet" onClick={() => toggle(!dark)}>
              <Eye size={16} />
              {dark ? '切换浅底' : '切换深底'}
            </button>
            <div className="row tight">
              <IconButton label="缩小查看" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>
                <ZoomOut />
              </IconButton>
              <span className="small-text">{zoom * 100}%</span>
              <IconButton label="放大查看" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}>
                <ZoomIn />
              </IconButton>
            </div>
          </div>
        </div>
        <div className="stack retouch-controls">
          <div className="stack small-gap">
            <h3>{face ? '预览范围' : '修整轮廓'}</h3>
            {!face && originalKey && (
              <button
                className="button"
                disabled={running}
                onClick={() =>
                  void work(async () => {
                    const result = await call<{ asset: string; notice: string }>('closet.cutout', {
                      key: originalKey,
                    })
                    const url = await asset('closet', result.asset, 1600)
                    setBase(url)
                    setInfo(result.notice)
                    setRect(full)
                    setTool('erase')
                    edits.current = []
                    redraw()
                  })
                }
              >
                {running ? <LoaderCircle className="spin" /> : <Scissors />}从原图自动抠图
              </button>
            )}
            {!face && (
              <div className="row wrap small-gap">
                <button
                  className="button small"
                  aria-pressed={tool === 'crop'}
                  onClick={() => setTool('crop')}
                >
                  <Crop />
                  裁切
                </button>
                <button
                  className="button small"
                  aria-pressed={tool === 'erase'}
                  onClick={() => setTool('erase')}
                >
                  <Eraser />
                  擦除
                </button>
                <button
                  className="button small"
                  aria-pressed={tool === 'restore'}
                  onClick={() => setTool('restore')}
                >
                  <Brush />
                  补回
                </button>
              </div>
            )}
          </div>
          {tool === 'crop' ? (
            <>
              <p className="small-text muted">
                在图片上拖出选区，拖动框内可以移动。也可按原图百分比输入四边位置。
              </p>
              <div className="grid-two">
                {['左边', '上边', '右边', '下边'].map((title, i) => (
                  <label className="field" key={i}>
                    <span>{title} %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(rect[i] * 100)}
                      onChange={(e) => edge(i, Number(e.target.value))}
                    />
                  </label>
                ))}
              </div>
              <button className="text-action" onClick={() => setRect(full)}>
                重置裁切框
              </button>
            </>
          ) : (
            <>
              <label className="field">
                <span>画笔大小　{radius} px</span>
                <input
                  type="range"
                  min="4"
                  max="76"
                  value={radius}
                  onChange={(e) => setRadius(+e.target.value)}
                />
              </label>
              <button
                className="button"
                disabled={!edits.current.length}
                onClick={() => {
                  edits.current.pop()
                  redraw()
                }}
              >
                <Undo2 />
                撤销一笔
              </button>
              <p className="small-text muted">
                擦掉背景残留，或补回误删的细节。自动抠图后可以直接补回原图像素。
              </p>
            </>
          )}
          {info && <Hint>{info}</Hint>}
          <InlineIssue>{error}</InlineIssue>
        </div>
      </div>
    </Modal>
  )
}

export function PieceEditor({
  original,
  assetKey,
  onDone,
  close,
}: {
  original: string
  assetKey: string
  onDone: (v: Edited) => void
  close: () => void
}) {
  const [images, set] = useState<string[]>()
  const [err, setErr] = useState('')
  useEffect(() => {
    void Promise.all([asset('closet', original, 1600), asset('closet', assetKey, 1600)])
      .then(set)
      .catch(() => setErr('原图读取失败，请重新选择。'))
  }, [original, assetKey])
  if (!images)
    return (
      <Modal title="修整单品" onClose={close}>
        <p>{err || '正在准备衣物照片…'}</p>
      </Modal>
    )
  return <CropToolWithBase original={original} images={images} onDone={onDone} close={close} />
}

function CropToolWithBase({
  original,
  images,
  onDone,
  close,
}: {
  original: string
  images: string[]
  onDone: (v: Edited) => void
  close: () => void
}) {
  return (
    <CropTool
      originalKey={original}
      source={images[0]}
      active={images[1]}
      onClose={close}
      onDone={async (data) => {
        onDone(await call<Edited>('closet.brush', { data }))
        close()
      }}
    />
  )
}
