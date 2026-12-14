import { useEffect, useState } from 'react'
import { Download, LoaderCircle, ZoomIn } from 'lucide-react'
import { asset, call, loadImage, message, serial } from './bridge'
import { colorPapers, namedLike, slotName } from './model'
import { Hint, InlineIssue, Modal, Segmented, Toggle, useTask } from './shared'
import { useStudio } from './state'
import type { Look } from './types'
import logo from '../art/mark.svg'

type Layout = 'card' | 'square' | 'plain'
function fitText(ctx: CanvasRenderingContext2D, text: string, max: number) {
  let str = text
  if (ctx.measureText(text).width <= max) return text
  while (str.length > 0 && ctx.measureText(str + '…').width > max) str = str.slice(0, -1)
  return str + '…'
}
export async function drawCard(look: Look, layout: Layout, labels: boolean) {
  const width = 1800,
    height = layout === 'plain' ? 1456 : layout === 'card' ? 2250 : 1800
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')!
  const bg = colorPapers[look.paper],
    fg = look.paper === 'ink' ? '#fff7ea' : '#292323'
  const accent = look.paper === 'ink' ? '#f4cba6' : '#772738'
  const quiet = look.paper === 'ink' ? '#d6d4cf' : '#675f57'
  const rule = look.paper === 'ink' ? '#747974' : '#c6bba9'
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)
  const head = layout === 'plain' ? 0 : layout === 'card' ? 265 : 180
  const tail = layout === 'plain' ? 0 : layout === 'card' ? 464 : 154
  const area = height - head - tail
  const pad = layout === 'plain' ? 0 : 58
  const ink = async () => {
    const name = look.name || namedLike(look)
    ctx.fillStyle = fg
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 78px "Veylfit Display", SimSun, serif'
    ctx.fillText(fitText(ctx, name, 1070), 85, head * 0.51)
    ctx.fillStyle = accent
    ctx.font = 'italic 54px Georgia, serif'
    ctx.textAlign = 'right'
    ctx.fillText('Veylfit', width - 95, head * 0.48)
    ctx.drawImage(await loadImage(logo), width - 354, head * 0.48 - 42, 84, 84)
    ctx.fillStyle = rule
    ctx.fillRect(85, head - 14, width - 170, 1.6)
  }
  if (layout !== 'plain') await ink()
  const ww = Math.min(width - 2 * pad, (area * 770) / 623),
    hh = (ww * 623) / 770.0
  const left = (width - ww) / 2,
    top = head + (area - hh) / 2
  const imgs = await Promise.all(
    look.items.map(async (row) => loadImage(await asset('closet', row.piece.asset, 1600))),
  )
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, head, width, area)
  ctx.clip()
  const order = look.items.map((row, i) => ({ row, i })).sort((a, b) => a.row.layer - b.row.layer)
  for (const { row, i } of order) {
    const im = imgs[i],
      scale = Math.min((row.w * ww) / im.naturalWidth, (row.h * hh) / im.naturalHeight)
    const w = im.naturalWidth * scale,
      h = im.naturalHeight * scale
    ctx.save()
    ctx.translate(left + row.x * ww, top + row.y * hh)
    ctx.rotate((row.angle * Math.PI) / 180)
    ctx.shadowColor = 'rgba(49,32,24,.21)'
    ctx.shadowBlur = 15
    ctx.shadowOffsetY = 8
    ctx.drawImage(im, -w / 2, -h / 2, w, h)
    ctx.restore()
  }
  ctx.restore()
  if (tail) {
    const y = height - tail + 8
    ctx.fillStyle = rule
    ctx.fillRect(85, y, width - 170, 1.6)
    ctx.textAlign = 'left'
    if (labels && layout === 'card') {
      look.items.forEach((row, i) => {
        const x = i % 2 === 0 ? 86 : 917,
          ty = y + 60 + Math.floor(i / 2) * 74
        ctx.fillStyle = row.piece.color
        ctx.beginPath()
        ctx.arc(x + 18, ty, 17, 0, 2 * Math.PI)
        ctx.fill()
        ctx.strokeStyle = rule
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = quiet
        ctx.font = '32px Georgia, "Microsoft YaHei UI", sans-serif'
        ctx.fillText(serial(i + 1) + '　' + slotName(row.slot, look), x + 58, ty)
        ctx.font = 'bold 33px "Microsoft YaHei UI", sans-serif'
        ctx.fillStyle = fg
        ctx.fillText(fitText(ctx, row.piece.name, 520), x + 264, ty)
      })
    } else {
      const lineY = y + (layout === 'card' ? 172 : 69)
      const amount = look.items.length
      for (const [i, row] of look.items.entries()) {
        const ww = (width - 170 - (amount - 1) * 10) / amount
        ctx.fillStyle = row.piece.color
        ctx.fillRect(85 + i * (ww + 10), lineY - 26, ww, 52)
      }
    }
    if (layout === 'card') {
      ctx.textAlign = 'left'
      ctx.fillStyle = accent
      ctx.font = 'bold 34px "Veylfit Display", SimSun, serif'
      ctx.fillText('映 衣 间', 85, height - 68)
      ctx.fillStyle = quiet
      ctx.textAlign = 'right'
      ctx.font = '28px "Microsoft YaHei UI", sans-serif'
      ctx.fillText('平铺搭配   /   ' + look.items.length + ' 件单品', width - 85, height - 68)
    }
  }
  return out.toDataURL('image/png')
}
export function ExportCard({ look }: { look: Look }) {
  const s = useStudio()
  const [layout, select] = useState<Layout>('card')
  const [labels, display] = useState(true)
  const [ready, set] = useState('')
  const [enlarge, zoom] = useState(false)
  const { work, error, running, setError } = useTask()
  useEffect(() => {
    let active = true
    set('')
    setError('')
    void drawCard(look, layout, labels)
      .then((data) => {
        if (active) set(data)
      })
      .catch((err) => {
        if (active) setError(message(err))
      })
    return () => {
      active = false
    }
  }, [look, layout, labels])
  const save = async () => {
    if (await call('board.image', { data: ready }, (look.name || namedLike(look)) + '-平铺搭配')) {
      s.show(null)
      s.announce('平铺图已保存为 PNG。')
    }
  }
  return (
    <Modal
      title="导出平铺图"
      subtitle="用本机衣物和当前排版直接制作图片，不需要生图。"
      layout="wide"
      onClose={() => s.show(null)}
      footer={
        <>
          <button className="button" onClick={() => s.show(null)}>
            取消
          </button>
          <button className="button primary" disabled={!ready || running} onClick={() => work(save)}>
            <Download />
            保存 PNG
          </button>
        </>
      }
    >
      <div className="export-layout">
        <button className="card-preview" disabled={!ready} onClick={() => zoom(true)}>
          {ready ? (
            <>
              <img alt="搭配图预览" src={ready} />
              <ZoomIn size={18} />
            </>
          ) : (
            <LoaderCircle className="spin" />
          )}
        </button>
        <div className="stack">
          <InlineIssue>{error}</InlineIssue>
          <h3 className="clip">{look.name || namedLike(look)}</h3>
          <Segmented
            label="图卡版式"
            items={{ card: '穿搭卡', square: '方图', plain: '仅画布' }}
            value={layout}
            onChange={select}
          />
          <p className="muted small-text">
            1800 × {layout === 'card' ? 2250 : layout === 'square' ? 1800 : 1456} 像素 · PNG
          </p>
          {layout === 'card' && (
            <Toggle value={labels} onChange={display}>
              附上单品名称和穿着位置
            </Toggle>
          )}
          <Hint>不加入人物档案、身体数据或私人笔记。请检查单品照片和标题是否适合分享。</Hint>
        </div>
      </div>
      {enlarge && (
        <Modal title="搭配图预览" layout="lightbox" className="solo-image" onClose={() => zoom(false)}>
          <img src={ready} alt="平铺搭配图" />
        </Modal>
      )}
    </Modal>
  )
}

/** Side-by-side contact sheet. Only the clothes already visible in the comparison. */
export async function comparisonImage(a: Look, b: Look) {
  const surface = document.createElement('canvas')
  surface.width = 2500
  surface.height = 1530
  const c = surface.getContext('2d')!
  const ink = '#2b2421',
    accent = '#772738'
  c.fillStyle = '#fffdfa'
  c.fillRect(0, 0, 2500, 1530)
  const [left, right, brand] = await Promise.all([
    drawCard(a, 'plain', false).then(loadImage),
    drawCard(b, 'plain', false).then(loadImage),
    loadImage(logo),
  ])
  c.textBaseline = 'middle'
  c.drawImage(brand, 69, 30, 82, 82)
  c.font = 'bold 43px "Veylfit Display", SimSun,serif'
  c.fillStyle = accent
  c.fillText('映 衣 间', 166, 70)
  c.font = 'italic 41px Georgia'
  c.fillText('Veylfit', 380, 70)
  c.textAlign = 'right'
  c.font = '33px "Microsoft YaHei UI",sans-serif'
  c.fillStyle = '#66574d'
  c.fillText('平铺对照     /     A  &  B', 2422, 70)
  c.fillStyle = '#d6c9ba'
  c.fillRect(80, 142, 2340, 2)
  for (const [i, item] of [a, b].entries()) {
    const x = 80 + i * 1190
    c.textAlign = 'left'
    c.fillStyle = accent
    c.font = 'italic 71px Georgia'
    c.fillText(i ? 'B' : 'A', x, 222)
    c.fillStyle = ink
    c.font = 'bold 56px "Veylfit Display", SimSun, serif'
    c.fillText(fitText(c, item.name || namedLike(item), 960), x + 86, 226)
    c.fillStyle = '#74685e'
    c.textAlign = 'right'
    c.font = '30px "Microsoft YaHei UI",sans-serif'
    c.fillText(item.items.length + ' 件', x + 1150, 225)
    c.drawImage(i ? right : left, x, 291, 1150, 930)
    if (item.items.length) {
      const segment = (1150 - (item.items.length - 1) * 9) / item.items.length
      item.items.forEach((piece, n) => {
        c.fillStyle = piece.piece.color
        c.fillRect(x + n * (segment + 9), 1248, segment, 27)
      })
    }
    const other = i ? a : b
    const different = item.items.filter(
      (p) => !other.items.some((q) => q.slot === p.slot && q.piece.asset === p.piece.asset),
    )
    const keep = item.items.length - different.length
    c.textAlign = 'left'
    c.fillStyle = accent
    c.font = 'bold 34px "Microsoft YaHei UI",sans-serif'
    c.fillText(
      fitText(c, different.length ? different.map((p) => p.piece.name).join('、') : '单品相同', 1140),
      x,
      1345,
    )
    c.fillStyle = '#645a52'
    c.font = '30px "Microsoft YaHei UI",sans-serif'
    const info = [keep + ' 件相同']
    if (item.wear.coat !== 'original' && item.items.some((x) => x.slot === 'outer'))
      info.push(item.wear.coat === 'open' ? '外套敞开' : '外套合上')
    if (
      item.wear.tuck !== 'original' &&
      item.items.some((x) => x.slot === 'top') &&
      item.items.some((x) => x.slot === 'bottom')
    )
      info.push(item.wear.tuck === 'loose' ? '下摆自然垂下' : '下摆塞进裤腰')
    if (
      item.wear.sleeves !== 'original' &&
      item.items.some((x) => ['top', 'mid', 'outer', 'dress'].includes(x.slot))
    )
      info.push(item.wear.sleeves === 'rolled' ? '衣袖卷起' : '衣袖放下')
    c.fillText(info.join('   ·   '), x, 1421, 1100)
  }
  return surface.toDataURL('image/png')
}
