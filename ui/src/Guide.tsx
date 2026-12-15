import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Layers,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  PanelLeftOpen,
  Pin,
  Redo2,
  Shirt,
  Shuffle,
  Trash2,
  Undo2,
  X,
  MonitorDown,
  ArrowUpRight,
} from 'lucide-react'
import { Art, IconButton, Modal, Segmented, Empty } from './shared'
import { Paper, ItemTools } from './Paper'
import { provideExamples, serial, message } from './bridge'
import {
  arrange,
  blank,
  categoryNames,
  checkDifference,
  plain,
  proposedSlot,
  putPiece,
  sampleLooks,
  slotName,
  starter,
  textOn,
} from './model'
import { comparisonImage, drawCard } from './ExportCard'
import type { Category, Look, Piece, Slot } from './types'
import logo from '../art/mark.svg'
import './styles.css'
import './guide.css'
import { Fitting, scenes } from './Fitting'

const content = JSON.parse(document.getElementById('guide-data')!.textContent!) as {
  samples: Piece[]
  sources: Record<string, string>
  notices: string
  version: string
  showcase: boolean
}
const { samples, version } = content
provideExamples(content.sources)
const looks = sampleLooks(samples)
const original = starter(samples)
const release = 'https://github.com/Yhmx6/veylfit/releases/tag/v' + version
const chapters = [
  {
    title: '看上身',
    intro: '用自己舒服的姿势试衣。大码、圆肩、左右肩高不同，都值得好好看一看。',
    steps: [
      ['先选一个动作', '选走路、落座、抬手或站立。每组都是同一个虚拟人物在同一视角下的三套穿着。'],
      [
        '留下喜欢的一边',
        '选左侧 A 或右侧 B，点下方的衣服。也可以在对应的图片上左右滑动。点两张图之间的箭头可交换左右。',
      ],
      ['看肩线和衣摆', '点「肩背」或「腰腹」，两边会一起放大。点「全身」回到原来的画面。'],
      [
        '换成自己的照片',
        '网页和离线版仅提供预制示例。使用 Windows 版时，点「建立我的形象」选择全身照或精细建档。自行生图后导回，可以与同一张参考照对照。',
      ],
    ],
  },
  {
    title: '挑衣服',
    intro: '看到想买的衣服，可以从商品截图开始。',
    steps: [
      [
        '把衣服放进来',
        '在 Windows 版的“衣橱”中点“导入单品”，也可拖入照片或粘贴截图。背面和领口等补充图从单件详情进入。',
      ],
      [
        '把一张图拆成几件',
        '网购穿搭图里有上衣、裤子和鞋时，选择“同图拆件”。移动框的四角，逐一指定品类，确认后再保存。',
      ],
      ['不要丢掉细节', '自动抠图可能误切鞋带、提手或条纹。用“裁切与抠图”中的补回画笔修正，也能恢复原图。'],
      [
        '查找与复用',
        '按颜色、季节或自定义标签找衣服。打开详情能看到用过它的搭配，点“一衣多搭”试其他组合。',
      ],
    ],
  },
  {
    title: '换一件',
    intro: '想知道一件新外套是否值得买，可以先让裤子和鞋保持不变。',
    steps: [
      [
        '衣物和细节分开',
        '外套和牛仔裤各用一张主图。一套可放 8 件，单件可另配 3 张细节。保存并搭配时，可选择接着当前搭配或新建一套，再安排穿着位置。',
      ],
      [
        '固定与换款',
        '点清单上的更多操作，固定不想换的那件。再点另一件的“换款”，挑同类试试。单击加入、拖动调位置，按方向键也能微调。',
      ],
      [
        '留下两个版本',
        '用“对照原搭配”把两版放在一起看。想两个都留，就另存为新搭配。画布和并排对照都可以保存为 PNG。',
      ],
      [
        '放到照片上看看',
        '直接换单件或整套，原款和选中的衣物并排显示。可调整位置和透明度，点“采用这套”再带回搭配台。平面比色无法判断实际贴合。',
      ],
    ],
  },
  {
    title: '试一套',
    intro: '人物和衣物都由本人确认。软件不会把你的照片发给外部服务。',
    steps: [
      [
        '先选人物',
        '有已确认的档案就直接打开，也可确认一张本人着装全身照。精细建档包含手绘选项、可选尺寸、正侧照片和逐步校准。人物菜单可固定一份常用档案。',
      ],
      [
        '说清楚这次怎么穿',
        '真实衣物保留原色与版型。搭配推荐可按目标调整服装，改色另选。换场景后可指定动作、表情和道具，保留真实人体。',
      ],
      [
        '核对导出内容',
        '照片、衣物与文字要求会逐项列出。有相同任务时可先回看。使用文件夹模式可一起选中图片，文字要求能直接复制。',
      ],
      [
        '自己选择工具',
        '将必要图片和文字手动交给你信任的生图工具，再将单张结果导回原任务。外部服务可能收费，并有自己的数据政策。',
      ],
    ],
  },
  {
    title: '再穿一次',
    intro: '一套搭配、一次试穿和一次实际穿着分别记录。',
    steps: [
      [
        '检查试穿结果',
        '按人物、体型、四肢、场景和每件衣服复核。使用“对照原图”或“比较两版”，同步放大看细节。单品与搭配详情能找到当前档案里相应的试穿记录。',
      ],
      [
        '有问题时',
        '记下具体偏差，选择按问题重试。重新导出的要求使用原任务的人物和衣物，避免在上次结果上继续改人。',
      ],
      [
        '安排穿着',
        '在搭配册点“记到日历”。计划不会算作穿着。准备旅行时可从日期范围生成衣物清单，同一件只列一次。',
      ],
      [
        '分开备份',
        '衣橱存到本机，可手动备份为 .veylfit-closet。人物与试穿记录另存为 .veylfit-person。两种文件都请妥善保管，别把它们当成试穿包。',
      ],
    ],
  },
]
function Manual({ close }: { close: () => void }) {
  const [step, pick] = useState(0)
  const chapter = chapters[step]
  return (
    <Modal
      title="映衣间使用指引"
      subtitle="试试同角度对照，或了解如何在 Windows 版使用自己的照片和衣物。"
      onClose={close}
      className="manual-modal"
      layout="wide"
      footer={
        <>
          <button className="button quiet left" onClick={close}>
            返回
          </button>
          {step > 0 && (
            <button className="button" onClick={() => pick(step - 1)}>
              <ChevronLeft />
              上一节
            </button>
          )}
          {step < chapters.length - 1 ? (
            <button className="button primary" onClick={() => pick(step + 1)}>
              下一节
              <ChevronRight />
            </button>
          ) : (
            <a className="button primary" href={release} target="_blank" rel="noreferrer">
              获取 Windows 版<ArrowUpRight size={17} />
            </a>
          )}
        </>
      }
    >
      <div className="manual-grid">
        <aside>
          {step === 0 ? (
            <div
              className="guide-fitting-example"
              style={{ backgroundImage: 'url(' + scenes[0].img + ')' }}
              role="img"
              aria-label="走路时对照短袖和工装外套"
            />
          ) : (
            <Paper look={looks[step - 1]} size={640} />
          )}
          <h3>{chapter.title}</h3>
          <p>{chapter.intro}</p>
        </aside>
        <div className="stack">
          <div className="page-tabs">
            {chapters.map((c, i) => (
              <button aria-pressed={i === step} key={i} onClick={() => pick(i)}>
                {c.title}
              </button>
            ))}
          </div>
          {chapter.steps.map(([title, body]) => (
            <div key={title} className="manual-section">
              <h4>{title}</h4>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}
function Guide() {
  const [showcase, showFitting] = useState(true)
  const [look, set] = useState<Look>(original.look)
  const [ref, keep] = useState<Look>(original.base!)
  const [filter, select] = useState<Category>('outer')
  const [focus, choose] = useState<Slot | null>(null)
  const [rail, openRail] = useState(false)
  const [history, stack] = useState<Look[]>([])
  const [future, redo] = useState<Look[]>([])
  const [mode, tab] = useState<'mix' | 'compare'>('mix')
  const [notice, notify] = useState('')
  const [modal, open] = useState<'manual' | 'license' | 'list' | null>(null)
  const [pending, confirm] = useState<Look | null>(null)
  const [loading, busy] = useState(false)
  const [favorites, bookmark] = useState<Look[]>([])
  const filtered = samples.filter((p) => p.category === filter)
  const categories = Array.from(new Set(samples.map((p) => p.category)))
  const focused = look.items.find((p) => p.slot === focus)
  const changes = checkDifference(ref, look)
  const favorite = favorites.some((l) => JSON.stringify(l) === JSON.stringify(look))
  useEffect(() => {
    if (!notice) return
    const handler = window.setTimeout(() => notify(''), 3000)
    return () => window.clearTimeout(handler)
  }, [notice])
  function update(next: Look) {
    stack((list) => [...list.slice(-30), look])
    redo([])
    set(next)
  }
  function replace(piece: Piece) {
    try {
      const next = putPiece(look, piece, proposedSlot(look, piece, null))
      if (next.unchanged) {
        choose(next.focus)
        return
      }
      if (next.conflicts.length) {
        confirm(next.look)
        return
      }
      update(next.look)
      choose(null)
      openRail(false)
    } catch (e) {
      notify(message(e))
    }
  }
  function undo(forward = false) {
    const next = (forward ? future : history).at(-1)
    if (!next) return
    if (forward) {
      stack((old) => [...old, look])
      redo((old) => old.slice(0, -1))
    } else {
      redo((old) => [...old, look])
      stack((old) => old.slice(0, -1))
    }
    set(next)
    choose(null)
  }
  function toggle(slot: Slot) {
    update({ ...look, items: look.items.map((i) => (i.slot === slot ? { ...i, locked: !i.locked } : i)) })
  }
  function remove(slot: Slot) {
    if (look.items.some((i) => i.slot === slot && i.locked)) {
      notify('请先解锁这件。')
      return
    }
    update({ ...look, items: look.items.filter((i) => i.slot !== slot) })
    choose(null)
  }
  function chooseLook(value: Look) {
    const l = plain(value)
    update(l)
    keep(l)
    choose(null)
    open(null)
    tab('mix')
    select(l.items[0]?.piece.category || 'outer')
  }
  function nextStyle() {
    const next = look.items.map((i) => {
      if (i.locked) return i
      const candidates = samples.filter(
        (p) => p.category === i.piece.category && !look.items.some((x) => x.piece.id === p.id),
      )
      return candidates.length
        ? { ...i, piece: candidates[Math.floor(Math.random() * candidates.length)] }
        : i
    })
    if (!next.some((v, i) => v.piece.id !== look.items[i].piece.id)) {
      notify('当前没有可替换的款式。请解锁一件或试试另一套。')
      return
    }
    update({ ...look, items: next })
    choose(null)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (modal || pending || showcase) return
      if (e.key === 'Escape') {
        openRail(false)
        choose(null)
      }
      if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        undo(e.shiftKey || e.key.toLowerCase() === 'y')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  async function save() {
    busy(true)
    try {
      const link = document.createElement('a')
      link.href = mode === 'compare' ? await comparisonImage(ref, look) : await drawCard(look, 'card', true)
      link.download = mode === 'compare' ? '映衣间-两套对照.png' : '映衣间-' + look.name + '.png'
      document.body.append(link)
      link.click()
      link.remove()
      notify('图片已准备，请查看浏览器下载。')
    } catch (e) {
      notify(message(e))
    } finally {
      busy(false)
    }
  }
  const edit = { active: focus, pick: choose, commit: update, remove, toggle, help: notify }
  if (showcase)
    return (
      <div className="fitting-site">
        <header className="show-header">
          <div className="brand">
            <img src={logo} alt="" />
            <span className="brand-name">
              <strong>映衣间</strong>
              <small>VEYLFIT</small>
            </span>
          </div>
          <span className="show-version">
            {content.showcase ? '试穿体验' : '离线手册'}　/　{version}
          </span>
          <div className="row show-top-tools">
            <a
              className="text-action quiet repo"
              href="https://github.com/Yhmx6/veylfit"
              target="_blank"
              rel="noreferrer"
            >
              GitHub <ArrowUpRight size={15} />
            </a>
            <button className="text-action" onClick={() => open('manual')}>
              <BookOpen size={17} />
              使用指引
            </button>
            <a className="button primary" href={release} target="_blank" rel="noreferrer">
              <MonitorDown size={18} />
              Windows 版
            </a>
          </div>
        </header>
        <Fitting>
          <button className="button primary" onClick={() => showFitting(false)}>
            <Layers />
            体验搭配台
            <ArrowRight />
          </button>
          <button className="button" onClick={() => open('license')}>
            关于示例
          </button>
        </Fitting>
        {modal === 'manual' && <Manual close={() => open(null)} />}
        {modal === 'license' && (
          <Modal title="关于这些试穿图" className="text-modal" onClose={() => open(null)}>
            <p>
              四组着装人物和对应服装是为映衣间制作的 AI
              虚拟示例，均为虚构成年人。可以切换左右两款、交换位置，或同步放大看肩背和腰腹。这些预制图只演示如何比较穿搭，无法证明真实身材还原度和尺码是否合适。
            </p>
            <p>
              网页和离线手册不读取私人照片、不接受 API 密钥。本人建模与导回试穿图请使用 Windows
              版。正式试穿继续由用户手动交接生图素材。
            </p>
            <pre>{content.notices}</pre>
          </Modal>
        )}
      </div>
    )
  return (
    <div className="showroom">
      <header className="show-header">
        <div className="brand">
          <img src={logo} alt="" />
          <span className="brand-name">
            <strong>映衣间</strong>
            <small>VEYLFIT</small>
          </span>
        </div>
        <button className="text-action" onClick={() => showFitting(true)}>
          <ChevronLeft size={16} />
          试衣间
        </button>
        <div className="row show-top-tools">
          <button className="text-action" onClick={() => open('manual')}>
            <BookOpen size={17} />
            使用指引
          </button>
          <a className="button primary" href={release} target="_blank" rel="noreferrer">
            <MonitorDown size={18} />
            Windows 版<ArrowUpRight size={15} />
          </a>
        </div>
      </header>
      <div className={'show-layout' + (rail ? ' rail-open' : '')}>
        <aside className="show-catalog">
          <div className="row between">
            <h2>
              示例衣橱 <small>{samples.length} 件</small>
            </h2>
            <IconButton label="关闭衣橱" className="show-compact" onClick={() => openRail(false)}>
              <X />
            </IconButton>
            <IconButton
              label="清空当前搭配"
              onClick={() => {
                update(blank())
                choose(null)
              }}
            >
              <Trash2 />
            </IconButton>
          </div>
          <div className="choose-category">
            {categories.map((c) => (
              <button key={c} onClick={() => select(c)} aria-pressed={filter === c}>
                {categoryNames[c]}
              </button>
            ))}
          </div>
          <div className="scroll grow">
            <div className="rack">
              {filtered.map((p) => {
                const used = look.items.some((i) => i.piece.id === p.id)
                return (
                  <div className={'rack-cell' + (used ? ' selected' : '')} key={p.id}>
                    <button className="rack-card" aria-pressed={used} onClick={() => replace(p)}>
                      <div className="tile-art">
                        <Art idKey={p.asset} alt="" />
                        {used && (
                          <span className="check-mark">
                            <Check size={14} />
                          </span>
                        )}
                      </div>
                      <span className="rack-name clip">{p.name}</span>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
          <button className="button full" onClick={() => open('list')}>
            <Layers />
            挑选整套示例
          </button>
        </aside>
        {rail && <button className="show-shade" onClick={() => openRail(false)} aria-label="回到搭配" />}
        <main className="show-stage">
          <div className="show-stage-head">
            <h1 className="clip">{look.name || '新搭配'}</h1>
            <div className="row tight stage-edits">
              <IconButton label="撤销" disabled={!history.length} onClick={() => undo()}>
                <Undo2 />
              </IconButton>
              <IconButton label="重做" disabled={!future.length} onClick={() => undo(true)}>
                <Redo2 />
              </IconButton>
              <IconButton label="重新排版" onClick={() => update({ ...look, items: arrange(look.items) })}>
                <RotateCcw />
              </IconButton>
            </div>
            <Segmented
              label="切换对照"
              items={{ mix: '平铺', compare: '对照' }}
              value={mode}
              onChange={tab}
            />
          </div>
          {mode === 'mix' ? (
            <div className="show-board">
              {look.items.length ? (
                <Paper look={look} size={960} edit={edit} labels highlight={changes[0]?.slot} />
              ) : (
                <Empty title="从一件单品开始" note="选择一件衣服，或试试我们准备的搭配。" icon={Shirt}>
                  <button className="button" onClick={() => open('list')}>
                    看看示例
                  </button>
                </Empty>
              )}
              {focused && <ItemTools edit={edit} look={look} item={focused} />}
            </div>
          ) : (
            <div className="show-compare">
              <div>
                <span>A · 参照</span>
                <Paper look={ref} size={640} />
              </div>
              <div>
                <span>B · 当前</span>
                <Paper look={look} size={640} />
              </div>
            </div>
          )}
          <div className="show-summary">
            <div className="row grow">
              {changes.length === 1 && changes[0].before && changes[0].after ? (
                <>
                  <Art idKey={changes[0].before.asset} alt="" size={128} />
                  <span className="clip">{changes[0].before.name}</span>
                  <ArrowRight size={17} />
                  <Art idKey={changes[0].after.asset} alt="" size={128} />
                  <span className="clip">{changes[0].after.name}</span>
                </>
              ) : (
                <span>
                  {changes.length
                    ? '有 ' + changes.length + ' 个位置改变'
                    : '点击一件其他衣服，和这套比较。'}
                </span>
              )}
            </div>
            <button
              className="text-action"
              disabled={!changes.length}
              onClick={() => {
                update(ref)
                choose(null)
              }}
            >
              <RotateCcw size={15} />
              还原
            </button>
          </div>
        </main>
        <aside className="show-info">
          <div className="row between">
            <h2>
              本套清单 <small>{look.items.length} 件</small>
            </h2>
            <IconButton
              className={favorite ? 'wine' : ''}
              label="本次暂存"
              aria-pressed={favorite}
              disabled={!look.items.length}
              onClick={() => {
                if (favorite)
                  bookmark((old) => old.filter((l) => JSON.stringify(l) !== JSON.stringify(look)))
                else {
                  bookmark((old) => [look, ...old])
                  notify('已暂存到本次搭配册，关闭前记得导出。')
                }
              }}
            >
              <Heart fill={favorite ? 'currentColor' : 'none'} />
            </IconButton>
          </div>
          <div className="show-lines scroll grow">
            {look.items.map((row, i) => (
              <div
                className={'row tight guide-item' + (row.slot === focus ? ' active' : '')}
                key={row.slot}
              >
                <button
                  className="line-label"
                  onClick={() => {
                    choose(row.slot)
                    select(row.piece.category)
                    if (window.innerWidth <= 860) openRail(true)
                  }}
                >
                  <span
                    className="chip-sample"
                    style={{ background: row.piece.color, color: textOn(row.piece.color) }}
                  >
                    <span>{serial(i + 1)}</span>
                  </span>
                  <span className="line-text">
                    <small>{slotName(row.slot, look)}</small>
                    <strong className="clip">{row.piece.name}</strong>
                  </span>
                </button>
                <IconButton
                  label={(row.locked ? '解锁' : '固定') + row.piece.name}
                  className={row.locked ? 'green' : ''}
                  onClick={() => toggle(row.slot)}
                >
                  {row.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
                </IconButton>
                <IconButton
                  label={'移除' + row.piece.name}
                  disabled={row.locked}
                  onClick={() => remove(row.slot)}
                >
                  <X />
                </IconButton>
              </div>
            ))}
            <p className="show-note">点选不同款式，或直接拖动画布上的衣物。小锁可以固定喜欢的单品。</p>
            <button className="text-action" onClick={() => open('list')}>
              本次暂存 · {favorites.length} 套<ArrowRight size={15} />
            </button>
          </div>
          <div className="show-actions">
            <button className="button" disabled={!look.items.length} onClick={nextStyle}>
              <Shuffle />
              换一组
            </button>
            <button
              className="button"
              disabled={!look.items.length}
              onClick={() => {
                keep(look)
                notify('当前搭配留在 A 栏。')
              }}
            >
              <Pin />
              留作对照
            </button>
            <button
              className="button primary"
              disabled={loading || !look.items.length}
              onClick={() => void save()}
            >
              <Download />
              {mode === 'compare' ? '保存对照图' : '保存穿搭卡'}
            </button>
          </div>
        </aside>
      </div>
      <div className="guide-actions">
        <button className="button" onClick={() => openRail(true)}>
          <PanelLeftOpen />
          挑单品
        </button>
        <button className="button" onClick={() => open('list')}>
          <Layers />
          选整套
        </button>
        <button className="button" disabled={!look.items.length} onClick={nextStyle}>
          <Shuffle />
          换一组
        </button>
        <button
          className="button primary"
          disabled={loading || !look.items.length}
          onClick={() => void save()}
        >
          <Download />
          保存图
        </button>
      </div>
      <footer className="show-footer">
        <span>仅使用示例衣物，关闭后不保留改动。个人照片与试穿请用 Windows 版。</span>
        <button onClick={() => open('license')}>许可与来源</button>
      </footer>
      {notice && (
        <div className="guide-toast" role="status">
          {notice}
        </div>
      )}
      {modal === 'manual' && <Manual close={() => open(null)} />}
      {modal === 'license' && (
        <Modal title="许可与来源" className="text-modal" onClose={() => open(null)}>
          <p>
            映衣间原创示例衣物随项目分发。此页不读取你的照片，不上传搭配。
            {content.showcase
              ? '本页托管于 GitHub Pages。打开页面后，试搭操作都在浏览器内完成。'
              : '点击 Windows 版链接才会访问 GitHub。'}
          </p>
          <pre>{content.notices}</pre>
        </Modal>
      )}
      {modal === 'list' && (
        <Modal
          title="示例搭配与本次暂存"
          layout="wide"
          onClose={() => open(null)}
          subtitle="挑一套作为起点。暂存仅保留在当前页面里，需要留存请下载穿搭卡。"
        >
          <div className="guide-looks">
            {[...favorites, ...looks].map((l, i) => (
              <button key={i} onClick={() => chooseLook(l)}>
                <Paper size={320} look={l} />
                <span>
                  {i < favorites.length ? '暂存 · ' : ''}
                  {l.name || '我的搭配'}
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {pending && (
        <Modal
          title="确认调整穿着位置"
          onClose={() => confirm(null)}
          footer={
            <>
              <button className="button" onClick={() => confirm(null)}>
                取消
              </button>
              <button
                className="button primary"
                onClick={() => {
                  update(pending)
                  confirm(null)
                  openRail(false)
                  choose(null)
                }}
              >
                确认换款
              </button>
            </>
          }
        >
          <p>
            这件衣服和当前的{' '}
            {look.items
              .filter((i) => !pending.items.some((j) => j.piece.id === i.piece.id))
              .map((i) => i.piece.name)
              .join('、')}{' '}
            占用同一穿着位置。换下后仍可撤销。
          </p>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Guide />)
