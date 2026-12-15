import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeftRight, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, ArrowUpRight } from 'lucide-react'
import { Art, IconButton } from './shared'
import walk from '../../src/veylfit/studio_assets/portraits/walk.webp'
import cafe from '../../src/veylfit/studio_assets/portraits/cafe.webp'
import books from '../../src/veylfit/studio_assets/portraits/books.webp'
import studio from '../../src/veylfit/studio_assets/portraits/studio.webp'
import products from '../../src/veylfit/studio_assets/portraits/pieces.webp'
import './fitting.css'

export const scenes = [
  {
    img: walk,
    label: '走在街头',
    short: '走路',
    layout: 'walk',
    fit: '大码身形',
    items: ['米白圆领短袖', '橄榄绿工装外套', '藏蓝休闲西装'],
    note: '迈步时，看看衣摆落在哪里，腰腹两侧的面料怎么垂。',
  },
  {
    img: cafe,
    label: '坐下喝咖啡',
    short: '落座',
    layout: 'cafe',
    fit: '大码坐姿',
    items: ['奶油色短袖', '莓红针织开衫', '水洗牛仔夹克'],
    note: '坐下后，比较两件衣服在腰腹处的褶皱和下摆的位置。',
  },
  {
    img: books,
    label: '伸手取书',
    short: '抬手',
    layout: 'books',
    fit: '圆肩前倾',
    items: ['灰褐棉质短袖', '赤陶色灯芯绒衬衫', '松绿羊毛衫'],
    note: '抬手去够高处的书，看看后背的弧度，衣摆跟着提起多少。',
  },
  {
    img: studio,
    label: '正面站立',
    short: '站立',
    layout: 'studio',
    fit: '自然肩线',
    items: ['象牙白短袖', '酒红飞行夹克', '卡其短风衣'],
    note: '双肩自然放松，看看肩缝落在哪里，上衣和裤装的比例如何。',
  },
] as const

export async function readyPortraits() {
  await Promise.allSettled(
    [walk, cafe, books, studio, products].map(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
    }),
  )
}

type Side = 0 | 1
type Pair = [number, number]
type Zoom = 'full' | 'upper' | 'waist'
export type PersonalChoice = { name: string; photo: string; job?: string; result?: string }
interface Props {
  children: ReactNode
  personal?: PersonalChoice[]
  onRecord?: (entry: PersonalChoice) => void
}

function Textile({ item, scene }: { item: number; scene: number }) {
  return (
    <span
      className="garment-swatch"
      style={{
        backgroundImage: 'url(' + products + ')',
        backgroundPosition: item * 50 + '% ' + (scene * 100) / 3 + '%',
      }}
    />
  )
}

function Frame({ scene, item }: { scene: number; item: number }) {
  return (
    <span
      className="fitting-shot"
      style={{ backgroundImage: 'url(' + scenes[scene].img + ')', backgroundPosition: item * 50 + '% 50%' }}
    />
  )
}

export function Fitting({ children, personal, onRecord }: Props) {
  const [scene, show] = useState(0)
  const [sample, setSample] = useState(!personal?.length)
  const demo = sample || !personal || personal.length < 2
  const [pair, compare] = useState<Pair>([0, 1])
  const [selected, choose] = useState<Side>(1)
  const [zoom, crop] = useState<Zoom>('full')
  const refs = useRef<{ id: number; x: number; y: number; side: Side } | null>(null)
  const dragged = useRef(false)
  const hero = scenes[scene]
  const shots = demo ? [] : personal!
  const names = demo ? hero.items : shots.map((f) => f.name)
  const active: Pair = [pair[0] < names.length ? pair[0] : 0, pair[1] < names.length ? pair[1] : 1]
  const pick = (index: number, side = selected) => {
    const next: Pair = [...active]
    if (next[side] !== index) {
      if (next[1 - side] === index) next[1 - side] = next[side]
      next[side] = index
      compare(next)
    }
    choose(side)
  }
  const swap = () => compare([active[1], active[0]])
  const changeScene = (index: number) => {
    show(index)
    crop('full')
    choose(1)
    if (!demo) compare([0, 1])
    setSample(true)
  }
  function switchMode() {
    setSample(!demo)
    compare([0, 1])
    crop('full')
    choose(1)
  }
  const title = demo ? '试穿对照' : '我的试穿'
  const switcher = (
    <div className="compare-levels" role="group" aria-label="两边同步查看">
      {(
        [
          ['full', '全身'],
          ['upper', '肩背'],
          ['waist', '腰腹'],
        ] as const
      ).map(([key, label]) => (
        <button key={key} aria-pressed={key === zoom} onClick={() => crop(key)}>
          {label}
        </button>
      ))}
    </div>
  )
  const previous = (iteration: number) => {
    changeScene((scene + scenes.length + iteration) % scenes.length)
  }
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        document.querySelector('dialog[open]')
      )
        return
      if (event.target instanceof HTMLElement && event.target.matches('input,textarea,select')) return
      if (event.key === 'Escape') crop('full')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])
  return (
    <main id="view" className="fitting-room scroll" aria-label="同角度试穿对照">
      <div className="fitting-layout">
        <section className="mirror-stage">
          <header className="mirror-head">
            <div className="mirror-place">
              <h2>{demo ? hero.label : '同角度对照'}</h2>
              {demo ? <span>{hero.fit} · AI 虚拟示例</span> : <span>已导回的图片</span>}
            </div>
            {switcher}
          </header>
          <div className="mirror-pair-box">
            <div className={'mirror-pair ' + (demo ? hero.layout : 'personal') + ' zoom-' + zoom}>
              {active.map((n, i) => {
                const side = i as Side,
                  letter = i ? 'B' : 'A'
                return (
                  <figure className="mirror-view" key={i} data-active={side === selected}>
                    <button
                      className="mirror-photo"
                      type="button"
                      aria-label={letter + ' 侧 ' + names[n] + '，' + (zoom === 'full' ? '放大' : '看全身')}
                      onPointerDown={(e) => {
                        if (!e.isPrimary) return
                        dragged.current = false
                        refs.current = { x: e.clientX, y: e.clientY, id: e.pointerId, side }
                        e.currentTarget.setPointerCapture(e.pointerId)
                      }}
                      onPointerCancel={() => {
                        refs.current = null
                      }}
                      onPointerUp={(e) => {
                        const p = refs.current
                        refs.current = null
                        if (!p || p.id !== e.pointerId) return
                        const dx = e.clientX - p.x,
                          dy = e.clientY - p.y
                        if (Math.abs(dx) > 38 && Math.abs(dx) > 1.25 * Math.abs(dy)) {
                          dragged.current = true
                          pick((n + names.length + (dx < 0 ? 1 : -1)) % names.length, p.side)
                        }
                      }}
                      onClick={(e) => {
                        if (dragged.current && e.detail > 0) {
                          dragged.current = false
                          return
                        }
                        crop(zoom === 'full' ? 'upper' : 'full')
                      }}
                    >
                      <span className="mirror-crop" key={scene + '-' + n}>
                        {demo ? (
                          <Frame item={n} scene={scene} />
                        ) : (
                          <Art space="person" idKey={shots[n].photo} alt="" size={1600} />
                        )}
                      </span>
                      <span className="mirror-letter">{letter}</span>
                      <span className="zoom-mark">{zoom === 'full' ? <ZoomIn /> : <ZoomOut />}</span>
                    </button>
                    <figcaption>
                      <button
                        onClick={() => choose(side)}
                        aria-pressed={selected === side}
                        title={'替换 ' + letter + ' 侧的款式'}
                      >
                        <span className="mirror-code">{letter}</span>
                        <span className="clip" aria-live="polite">
                          {names[n]}
                        </span>
                      </button>
                    </figcaption>
                  </figure>
                )
              })}
              <IconButton label="交换左右款式" className="mirror-swap" onClick={swap}>
                <ArrowLeftRight />
              </IconButton>
            </div>
          </div>
        </section>
        <aside className="mirror-console">
          <header className="mirror-intro">
            <h1>{title}</h1>
            <p>
              {demo
                ? '大码身形、圆肩、左右肩高不同，都可以按自己平时的样子试衣。'
                : '选一张作参照，再换另一边，看看同一张参考照下不同款式的效果。'}
            </p>
          </header>
          {demo && (
            <section className="mirror-scenes">
              <div className="mirror-line">
                <h3>人物与动作</h3>
                <div className="step-scenes">
                  <IconButton label="上一组人物" onClick={() => previous(-1)}>
                    <ChevronLeft />
                  </IconButton>
                  <IconButton label="下一组人物" onClick={() => previous(1)}>
                    <ChevronRight />
                  </IconButton>
                </div>
              </div>
              <div className="scene-row">
                {scenes.map((item, n) => (
                  <button
                    type="button"
                    key={item.layout}
                    aria-label={item.label}
                    aria-pressed={scene === n}
                    onClick={() => changeScene(n)}
                  >
                    <span className={'scene-still ' + item.layout}>
                      <Frame item={1} scene={n} />
                    </span>
                    <span>{item.short}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section className="garment-section">
            <div className="mirror-line">
              <div className="garment-hint">
                <h3>{demo ? '换一件' : '选择对照图'}</h3>
                <small>{demo ? '可左右滑动图片换款' : '可左右滑动切换'}</small>
              </div>
              <div className="select-side" role="group" aria-label="要换哪边">
                <button aria-pressed={selected === 0} onClick={() => choose(0)}>
                  左侧 A
                </button>
                <button aria-pressed={selected === 1} onClick={() => choose(1)}>
                  右侧 B
                </button>
              </div>
            </div>
            <div className={'mirror-garments' + (demo ? '' : ' scroll')}>
              {names.map((name, n) => {
                const chosen = active.indexOf(n)
                return (
                  <button
                    type="button"
                    key={n}
                    aria-label={'选用' + name}
                    title={name}
                    className={chosen >= 0 ? 'in-pair' : ''}
                    aria-pressed={chosen === selected}
                    onClick={() => pick(n)}
                  >
                    <span className="product-tile">
                      {demo ? (
                        <Textile item={n} scene={scene} />
                      ) : (
                        <Art space="person" idKey={shots[n].photo} size={320} scaleLazy alt="" />
                      )}
                      {chosen >= 0 && <b>{chosen ? 'B' : 'A'}</b>}
                    </span>
                    <span className="clip">{name}</span>
                  </button>
                )
              })}
            </div>
          </section>
          <p className="mirror-note" aria-live="polite">
            {demo ? hero.note : '如果肩背、腰腹或衣物细节有偏差，可以回到试穿记录逐项核对。'}
          </p>
          <div className="mirror-cta">
            {!demo && (
              <button
                className="button primary"
                onClick={() =>
                  onRecord?.(
                    shots[active[selected]]?.job ? shots[active[selected]] : shots[active[1 - selected]],
                  )
                }
              >
                查看试穿记录
                <ArrowUpRight />
              </button>
            )}
            {demo && children}
            {personal && personal.length > 1 ? (
              <button className="text-action quiet mode-selector" onClick={switchMode}>
                {demo ? '回到我的试穿' : '查看虚拟示例'}
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </main>
  )
}
