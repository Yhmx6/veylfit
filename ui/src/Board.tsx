import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Check,
  Layers,
  ChevronDown,
  SplitSquareHorizontal,
  Bookmark,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  ArrowRight,
  ArrowLeftRight,
  RotateCcw,
  Undo2,
  Redo2,
  LayoutGrid,
  Pin,
  LockKeyhole,
  LockKeyholeOpen,
  MoreHorizontal,
  X,
  UserRound,
  Grid2X2,
  FileImage,
  SlidersHorizontal,
  Upload,
  Shirt,
  Shuffle,
  PanelsTopLeft,
  ArrowUpRight,
  CirclePlus,
  Download,
  PanelLeftOpen,
} from 'lucide-react'
import { useStudio } from './state'
import { Art, Empty, IconButton, SearchBox, Segmented, SelectField } from './shared'
import type { Category, Look, Piece, Slot, Wear } from './types'
import {
  changedWear,
  revertChoices,
  wearTitles,
  activeSlots,
  allowedSlots,
  arrange,
  categoryNames,
  checkDifference,
  colorPapers,
  includesPiece,
  isDemo,
  papers,
  sampleOnly,
  slotName,
  slotNames,
  textOn,
} from './model'
import { serial } from './bridge'
import { ItemTools, Paper } from './Paper'

const boardCats = [
  ['all', '全部'],
  ['top', '上衣'],
  ['outer', '外套'],
  ['bottom', '下装'],
  ['shoes', '鞋履'],
  ['bag', '包袋'],
  ['extra', '配饰'],
  ['dress', '连身'],
  ['set', '整套'],
  ['other', '待分类'],
] as const
function Shelf({ close }: { close: () => void }) {
  const s = useStudio()
  const [favorites, setFavorites] = useState(false)
  const [old, setOld] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [ownership, setOwnership] = useState('all')
  const [ordering, setOrdering] = useState('recent')
  const categories = useRef<HTMLDivElement>(null)
  const source = s.personalBoard ? s.pieces.filter((p) => !p.archived) : s.samples
  const items = source.filter(
    (p) =>
      (s.filter === 'all' || p.category === s.filter) &&
      includesPiece(p, s.boardQuery) &&
      (!favorites || isDemo(p) || p.favorite) &&
      (ownership === 'all' || isDemo(p) || p.ownership === ownership),
  )
  if (ordering === 'name') items.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  if (ordering === 'color') items.sort((a, b) => a.tone.localeCompare(b.tone, 'zh-CN'))
  if (old) items.reverse()
  useEffect(() => {
    const current = categories.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (current) current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [s.filter])
  const reset = () => {
    setFavorites(false)
    setOwnership('all')
    s.setBoardQuery('')
    s.setFilter('all')
  }
  const press = async (p: Piece) => {
    if (await s.choose(p)) close()
  }
  return (
    <aside aria-label="搭配衣橱" className="shelf">
      <div className="rail-top">
        <div className="row between">
          <h2>衣橱</h2>
          <div className="row tight">
            <button className="text-action import-link" onClick={() => s.show({ kind: 'import' })}>
              <Plus size={17} />
              导入单品
            </button>
            <IconButton label="收起衣橱" className="small-shelf-only" onClick={close}>
              <X />
            </IconButton>
          </div>
        </div>
        <div className="sources">
          <button
            aria-pressed={s.personalBoard}
            onClick={() => {
              s.switchSource(true)
              reset()
            }}
          >
            我的衣橱 <span>{s.pieces.filter((p) => !p.archived).length}</span>
          </button>
          <button
            aria-pressed={!s.personalBoard}
            onClick={() => {
              s.switchSource(false)
              reset()
            }}
          >
            示例单品 <span>{s.samples.length}</span>
          </button>
        </div>
        <div className="find-row">
          <SearchBox value={s.boardQuery} onChange={s.setBoardQuery} />
          <IconButton
            label="筛选与排序"
            aria-pressed={showFilters || favorites || ownership !== 'all'}
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal />
          </IconButton>
        </div>
        {showFilters && (
          <div className="rail-filters stack small-gap">
            {s.personalBoard && (
              <Segmented
                label="归属"
                items={{ all: '全部', owned: '已拥有', wish: '想买' }}
                value={ownership}
                onChange={setOwnership}
              />
            )}
            <div className="row between">
              <SelectField
                hiddenTitle
                title="单品排序"
                items={{ recent: '最近添加', name: '按名称', color: '按颜色' }}
                value={ordering}
                onChange={setOrdering}
              />
              {s.personalBoard ? (
                <button
                  className="button small"
                  aria-pressed={favorites}
                  onClick={() => setFavorites(!favorites)}
                >
                  只看收藏
                </button>
              ) : (
                <button className="button small" onClick={() => setShowFilters(false)}>
                  完成
                </button>
              )}
            </div>
          </div>
        )}
        <div className="rail-cats">
          <div className="category-line" ref={categories}>
            {boardCats
              .filter(
                ([key]) => key === 'all' || key === s.filter || source.some((p) => p.category === key),
              )
              .map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={s.filter === key}
                  onClick={() => {
                    s.setFilter(key)
                    s.setTarget(null)
                  }}
                >
                  {label}
                </button>
              ))}
          </div>
          <label className="more-cat">
            <ChevronDown size={15} />
            <select
              value={s.filter}
              aria-label="选择衣橱类别"
              onChange={(e) => {
                s.setFilter(e.target.value as Category)
                s.setTarget(null)
              }}
            >
              {boardCats.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {s.target && (
          <div className="replace-note">
            <ArrowLeftRight size={15} />
            <span>正在换选{slotName(s.target, s.look)}</span>
            <button
              className="text-action"
              onClick={() => {
                s.setTarget(null)
                s.setFilter('all')
              }}
            >
              取消
            </button>
          </div>
        )}
      </div>
      <div key={s.filter + String(s.personalBoard)} className="scroll rail-scroll">
        {items.length ? (
          <div className="rack">
            {items.map((p) => {
              const isSelected = s.look.items.some((i) => i.piece.id === p.id)
              const was = s.draft.base && !isSelected && s.draft.base.items.some((i) => i.piece.id === p.id)
              return (
                <div className={'rack-cell' + (isSelected ? ' selected' : '')} key={p.id}>
                  <button
                    className="rack-card"
                    aria-pressed={isSelected}
                    aria-label={p.name}
                    onClick={() => press(p)}
                    title={p.name}
                    draggable={!isSelected}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-veylfit-item', p.id)
                      e.dataTransfer.effectAllowed = 'copy'
                    }}
                  >
                    <div className="tile-art">
                      <Art idKey={p.asset} alt="" scaleLazy />
                      {isSelected ? (
                        <span className="check-mark">
                          <Check size={14} strokeWidth={2.5} />
                        </span>
                      ) : was ? (
                        <span className="mini-note">原搭配</span>
                      ) : p.ownership === 'wish' ? (
                        <span className="mini-note">想买</span>
                      ) : null}
                    </div>
                    <span className="rack-name clip">{p.name}</span>
                  </button>
                  <IconButton
                    className="rack-inspect"
                    label={'查看' + p.name}
                    onClick={() => s.show({ kind: 'piece', piece: p })}
                  >
                    <MoreHorizontal size={16} />
                  </IconButton>
                </div>
              )
            })}
          </div>
        ) : source.length ? (
          <Empty title="没有匹配的衣物" note="换个关键词，或试试其他品类。">
            <button className="button" onClick={reset}>
              清除筛选
            </button>
          </Empty>
        ) : (
          <Empty icon={Shirt} title="放入第一件衣服" note="可以一次选择多张，也可以直接拖入照片。">
            <button className="button primary" onClick={() => s.show({ kind: 'import' })}>
              <Upload />
              选择衣物
            </button>
            <button className="button quiet" onClick={() => s.switchSource(false)}>
              浏览示例
            </button>
          </Empty>
        )}
      </div>
      <footer className="shelf-foot">
        <span>
          {items.length} 件
          {s.filter === 'all' ? (s.personalBoard ? '单品' : '示例') : categoryNames[s.filter]}
        </span>
        <button className="quiet text-action" onClick={() => setOld(!old)}>
          {ordering === 'recent'
            ? old
              ? '最早添加'
              : '最近添加'
            : ordering === 'name'
              ? '按名称'
              : '按颜色'}
          <ArrowLeftRight size={14} />
        </button>
      </footer>
    </aside>
  )
}

export function WearingOptions({
  look,
  set,
  full = false,
}: {
  look: Look
  set: (wear: Wear) => void
  full?: boolean
}) {
  const { choices } = useStudio(),
    latest = activeSlots(look)
  const fields: { k: keyof Wear; label: string }[] = [
    { k: 'coat', label: '外套' },
    { k: 'tuck', label: '下摆' },
    { k: 'sleeves', label: '衣袖' },
  ]
  const list = fields.filter((f) => latest.has(f.k) && (full || f.k !== 'sleeves'))
  if (!list.length) return null
  return (
    <section className="wear-controls">
      <h3>穿法</h3>
      {list.map(({ k, label }) => (
        <div className="wear-line" key={k}>
          <span>{label}</span>
          <Segmented
            label={label + '穿法'}
            value={look.wear[k]}
            items={choices.wear[k] as Record<string, string>}
            onChange={(v) => set({ ...look.wear, [k]: v })}
          />
        </div>
      ))}
    </section>
  )
}

function PickList({ close, candidates }: { close: () => void; candidates: () => void }) {
  const s = useStudio(),
    look = s.look
  const [expanded, setExpanded] = useState<Slot | null>(null)
  const [more, setMore] = useState(false)
  const replace = (slot: Slot) => {
    s.selectSlot(slot, true)
    setExpanded(null)
    candidates()
  }
  return (
    <aside className="pick-panel" aria-label="本套清单">
      <div className="row between pick-title">
        <h2>
          本套清单 <small>{look.items.length} 件</small>
        </h2>
        <IconButton label="收起清单" onClick={close}>
          <PanelRightClose />
        </IconButton>
      </div>
      <div className="scroll picks-scroll">
        {!look.items.length ? (
          <div className="no-picks">
            <Layers size={31} />
            <h3>还没选衣服</h3>
            <p>从衣橱挑一件，看看它跟哪些衣服搭得来。</p>
          </div>
        ) : (
          <ul className="pick-list">
            {look.items.map((row, i) => {
              const p = row.piece,
                active =
                  s.focus === row.slot ||
                  (!s.focus &&
                    s.draft.base &&
                    s.draft.base.items.find((r) => r.slot === row.slot)?.piece.id !== p.id)
              const old = s.pieces.find((x) => x.id === p.id)
              const changed = !!old && old.revision !== p.revision
              const opts = allowedSlots(p)
              return (
                <li className={active ? 'active' : ''} key={row.slot}>
                  <div className="pick-line">
                    <button
                      className="line-label"
                      onClick={() => s.selectSlot(row.slot)}
                      aria-pressed={!!active}
                      title={p.name}
                    >
                      <span className="chip-sample" style={{ background: p.color, color: textOn(p.color) }}>
                        <span>{serial(i + 1)}</span>
                      </span>
                      <span className="line-text">
                        <small>
                          {slotName(row.slot, look)}
                          {p.ownership === 'wish' ? ' · 想买' : ''}
                          {changed ? ' · 有新版' : old?.archived ? ' · 已归档' : ''}
                        </small>
                        <strong className="clip">{p.name}</strong>
                      </span>
                    </button>
                    {row.locked ? (
                      <IconButton
                        label={'解锁' + p.name}
                        className="pin-active"
                        onClick={() => s.pin(row.slot)}
                      >
                        <LockKeyhole size={16} />
                      </IconButton>
                    ) : active ? (
                      <button type="button" className="swap text-action" onClick={() => replace(row.slot)}>
                        <ArrowLeftRight size={15} />
                        换款
                      </button>
                    ) : null}
                    <IconButton
                      label={p.name + '的更多操作'}
                      aria-expanded={expanded === row.slot}
                      onClick={() => setExpanded(expanded === row.slot ? null : row.slot)}
                    >
                      <MoreHorizontal />
                    </IconButton>
                  </div>
                  {expanded === row.slot && (
                    <div className="line-options">
                      <div className="row wrap">
                        <button
                          className="button small"
                          onClick={() => replace(row.slot)}
                          disabled={row.locked}
                        >
                          <ArrowLeftRight />
                          换款
                        </button>
                        <button className="button small" onClick={() => s.pin(row.slot)}>
                          {row.locked ? <LockKeyholeOpen /> : <LockKeyhole />}
                          {row.locked ? '解锁' : '固定'}
                        </button>
                        <button
                          className="button small"
                          disabled={row.locked}
                          onClick={() => s.remove(row.slot)}
                        >
                          <X />
                          移除
                        </button>
                      </div>
                      {opts.length > 1 && (
                        <SelectField
                          title="穿着位置"
                          value={row.slot}
                          disabled={row.locked}
                          items={
                            Object.fromEntries(opts.map((k) => [k, slotNames[k]])) as Record<Slot, string>
                          }
                          onChange={(next) => void s.choose(p, next, true)}
                        />
                      )}
                      <div className="row between">
                        <button className="text-action" onClick={() => s.show({ kind: 'piece', piece: p })}>
                          查看单品
                          <ArrowUpRight size={14} />
                        </button>
                        {changed && (
                          <button
                            className="text-action"
                            disabled={row.locked}
                            onClick={() =>
                              s.choose(old, old.category === p.category ? row.slot : undefined, true)
                            }
                          >
                            换为新版
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <WearingOptions look={look} set={(wear) => s.patch({ wear })} full={more} />
        {look.items.length > 0 && (
          <div className="more-row row between wrap">
            <button className="text-action quiet" onClick={() => setMore(!more)} aria-expanded={more}>
              {more ? '收起穿法与设置' : '更多穿法与设置'}
              <ChevronDown size={15} />
            </button>
            <button className="text-action" onClick={() => s.show({ kind: 'suggest' })}>
              <Shuffle size={15} />
              换一组
            </button>
          </div>
        )}
        {more && (
          <div className="personalize">
            <div className="row between">
              <strong>画布底色</strong>
              <div className="row swatches">
                {(Object.keys(papers) as (keyof typeof papers)[]).map((key) => (
                  <button
                    className="swatch"
                    key={key}
                    title={papers[key]}
                    aria-label={papers[key]}
                    aria-pressed={look.paper === key}
                    style={{ background: colorPapers[key], color: textOn(colorPapers[key]) }}
                    onClick={() => s.patch({ paper: key })}
                  >
                    {look.paper === key && <Check size={14} />}
                  </button>
                ))}
              </div>
            </div>
            <button className="text-action" onClick={() => s.show({ kind: 'photoBoard' })}>
              <UserRound size={16} />
              在本人照片上比色
            </button>
            <button className="text-action" onClick={() => s.show({ kind: 'export', look })}>
              <FileImage size={16} />
              导出平铺图
            </button>
          </div>
        )}
      </div>
      <div className="rail-actions">
        <div className="save-actions">
          <button
            className="button full large save-look"
            disabled={!look.items.length}
            onClick={() => s.show({ kind: 'save' })}
          >
            <Bookmark />
            {s.draft.base ? '另存为新搭配' : '保存搭配'}
          </button>
          <IconButton
            className="direct-photo"
            label="照片比色 · 不用生图"
            disabled={!look.items.length}
            onClick={() => s.show({ kind: 'photoBoard' })}
          >
            <UserRound />
          </IconButton>
        </div>
        <button
          className="button primary full large"
          disabled={!look.items.length}
          onClick={() => s.prepare()}
        >
          准备试穿
          <ArrowRight />
        </button>
      </div>
    </aside>
  )
}

function ChangeBar({ restoreOriginal }: { restoreOriginal: (base: Look) => void }) {
  const s = useStudio(),
    l = s.look,
    base = s.draft.base
  const changes = base ? checkDifference(base, l) : []
  const row = changes[0]
  const wear = base ? changedWear(base, l) : []
  if (!base || (!row && !wear.length)) {
    return (
      <div className="change-bar rest">
        <button className="text-action" onClick={() => s.show({ kind: 'suggest' })}>
          <Shuffle size={17} />
          换一组搭配
        </button>
        {l.items.length > 0 && (
          <button className="text-action quiet" onClick={() => s.show({ kind: 'photoBoard' })}>
            <UserRound size={17} />
            照片比色
          </button>
        )}
        {l.items.length > 0 ? (
          <button className="text-action quiet" onClick={() => s.show({ kind: 'export', look: l })}>
            <Download size={17} />
            导出平铺图
          </button>
        ) : (
          <button className="text-action" onClick={s.showExample}>
            试用示例
          </button>
        )}
      </div>
    )
  }
  const unchanged = l.items.filter((x) =>
    base.items.some(
      (y) => x.slot === y.slot && x.piece.id === y.piece.id && x.piece.revision === y.piece.revision,
    ),
  ).length
  if (!row) {
    const k = wear[0]
    return (
      <div className="change-bar">
        <button
          className="diff-pair"
          type="button"
          onClick={() => s.show({ kind: 'compare' })}
          aria-label="并排查看穿法"
        >
          {wear.length === 1 ? (
            <>
              <span className="pair-part">
                <span>
                  <small>原{wearTitles[k]}</small>
                  <b>{(s.choices.wear[k] as Record<string, string>)[base.wear[k]]}</b>
                </span>
              </span>
              <ArrowRight size={17} />
              <span className="pair-part">
                <span>
                  <small>当前{wearTitles[k]}</small>
                  <b>{(s.choices.wear[k] as Record<string, string>)[l.wear[k]]}</b>
                </span>
              </span>
            </>
          ) : (
            <span className="row">
              <SplitSquareHorizontal size={17} />
              改了 {wear.length} 项穿法
            </span>
          )}
        </button>
        <span className="unchanged">
          <Check size={15} />
          单品未变
        </span>
        <button type="button" className="text-action restore" onClick={() => restoreOriginal(base)}>
          <RotateCcw size={16} />
          还原{wear.length === 1 ? wearTitles[k] : '穿法'}
        </button>
      </div>
    )
  }
  const changed = changes.length === 1 && !wear.length
  return (
    <div className="change-bar">
      <button
        className="diff-pair"
        type="button"
        onClick={() => s.show({ kind: 'compare' })}
        aria-label="并排查看变化"
      >
        {changed && row.before && (
          <span className="pair-part">
            <Art idKey={row.before.asset} alt="" size={128} />
            <span>
              <small>原搭配</small>
              <b className="clip">{row.before.name}</b>
            </span>
          </span>
        )}
        {changed && row.before && row.after && <ArrowRight size={17} />}
        {changed && row.after && (
          <span className="pair-part">
            <Art idKey={row.after.asset} alt="" size={128} />
            <span>
              <small>
                {row.before ? '当前' : '新增'}
                {slotNames[row.slot]}
              </small>
              <b className="clip">{row.after.name}</b>
            </span>
          </span>
        )}
        {!changed && (
          <span className="row">
            <SplitSquareHorizontal size={19} />
            改了 {changes.length} 个位置{wear.length ? '和 ' + wear.length + ' 项穿法' : ''}
          </span>
        )}
      </button>
      {unchanged > 0 && (
        <span className="unchanged">
          <Check size={16} />
          其余 {unchanged} 件未变
        </span>
      )}
      <button type="button" className="text-action restore" onClick={() => restoreOriginal(base)}>
        <RotateCcw size={16} />
        {changed ? '还原' + slotNames[row.slot] : '还原搭配'}
      </button>
    </div>
  )
}

export function Board() {
  const s = useStudio()
  const [panel, setPanel] = useState<'shelf' | 'list' | 'none'>('none')
  const [collapsed, setCollapsed] = useState(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [layouts, setLayouts] = useState(false)
  const [drop, setDrop] = useState(false)
  const layoutBox = useRef<HTMLDivElement>(null)
  const titleCancelled = useRef(false)
  useEffect(() => {
    const leave = (e: PointerEvent) => {
      if (!layoutBox.current?.contains(e.target as Node)) setLayouts(false)
    }
    window.addEventListener('pointerdown', leave)
    return () => window.removeEventListener('pointerdown', leave)
  }, [])
  const close = () => setPanel('none')
  const [dragPiece, setDragPiece] = useState(false)
  const startTitle = () => {
    titleCancelled.current = false
    setNewTitle(s.look.name)
    setEditingTitle(true)
  }
  const finishTitle = () => {
    setEditingTitle(false)
    if (!titleCancelled.current && newTitle.trim() !== s.look.name) s.patch({ name: newTitle.trim() })
  }
  const select = (slot: Slot | null) => {
    s.selectSlot(slot)
  }
  const restoreOriginal = (base: Look) => {
    try {
      s.update(revertChoices(base, s.look))
      s.selectSlot(null)
    } catch (error) {
      s.announce(error instanceof Error ? error.message : '请先检查已固定的单品。', 'info')
    }
  }
  const edit = {
    active: s.focus,
    pick: select,
    commit: s.update,
    remove: s.remove,
    toggle: s.pin,
    help: (t: string) => s.announce(t, 'info'),
  }
  const item = s.look.items.find((i) => i.slot === s.focus)
  const differences = s.draft.base ? checkDifference(s.draft.base, s.look) : []
  const firstChanged = differences[0]?.slot
  const starter = sampleOnly(s.look)
  const number = s.editing
    ? s.looks.findIndex((l) => l.id === s.draft.editing) + 1
    : starter
      ? s.sampleSets.findIndex((l) => l.name === s.look.name) + 1
      : 0
  const arrangeAll = (mode: 'auto' | 'stack' | 'grid') => {
    setLayouts(false)
    s.patch({ items: arrange(s.look.items, mode) })
    s.selectSlot(null)
  }
  return (
    <div
      className={'board ' + (collapsed ? 'collapsed ' : '') + 'panel-' + panel}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault()
          setDrop(false)
          s.show({ kind: 'import', files: Array.from(e.dataTransfer.files) })
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDrop(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(false)
      }}
    >
      {panel !== 'none' && <button className="rail-scrim" aria-label="回到画布" onClick={close} />}
      <Shelf close={close} />
      <main className="stage" id="view">
        <div className="stage-head">
          <IconButton className="small-shelf-only" label="挑选衣物" onClick={() => setPanel('shelf')}>
            <PanelLeftOpen />
          </IconButton>
          <div className="look-title">
            {number > 0 && (
              <span className="ticket" aria-label={(starter ? '示例搭配' : '搭配') + serial(number)}>
                <em>№</em>
                {serial(number)}
              </span>
            )}
            {editingTitle ? (
              <input
                className="name-entry"
                value={newTitle}
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
                maxLength={60}
                aria-label="搭配标题"
                onChange={(e) => setNewTitle(e.target.value)}
                onBlur={finishTitle}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') {
                    titleCancelled.current = true
                    e.currentTarget.blur()
                  }
                }}
              />
            ) : (
              <button className="title-edit" title="修改搭配名" onClick={startTitle}>
                <h1 className="clip">{s.look.name || '新搭配'}</h1>
                <Pencil size={15} />
              </button>
            )}
          </div>
          <div className="stage-toolbar">
            <IconButton label="新建搭配" onClick={s.startBlank}>
              <CirclePlus />
            </IconButton>
            <IconButton label="撤销" disabled={!s.canUndo} onClick={() => s.undo()}>
              <Undo2 />
            </IconButton>
            <IconButton label="重做" disabled={!s.canRedo} onClick={() => s.undo(true)}>
              <Redo2 />
            </IconButton>
            <div className="layout-choices" ref={layoutBox}>
              <IconButton label="排版与导出" aria-expanded={layouts} onClick={() => setLayouts(!layouts)}>
                <LayoutGrid />
              </IconButton>
              {layouts && (
                <div className="dropdown">
                  <button onClick={() => arrangeAll('auto')}>
                    <PanelsTopLeft />
                    自动平铺
                  </button>
                  <button onClick={() => arrangeAll('stack')}>
                    <Shirt />
                    按穿着顺序叠放
                  </button>
                  <button onClick={() => arrangeAll('grid')}>
                    <Grid2X2 />
                    整齐排列
                  </button>
                  <button
                    disabled={!s.look.items.length}
                    onClick={() => {
                      s.markBase()
                      setLayouts(false)
                    }}
                  >
                    <Pin />
                    改为对照当前版本
                  </button>
                  <hr />
                  <button
                    onClick={() => {
                      s.show({ kind: 'suggest' })
                      setLayouts(false)
                    }}
                  >
                    <Shuffle />
                    换一组搭配
                  </button>
                  <button
                    onClick={() => {
                      s.show({ kind: 'photoBoard' })
                      setLayouts(false)
                    }}
                    disabled={!s.look.items.length}
                  >
                    <UserRound />
                    照片比色
                  </button>
                  <button
                    onClick={() => {
                      s.show({ kind: 'export', look: s.look })
                      setLayouts(false)
                    }}
                    disabled={!s.look.items.length}
                  >
                    <Download />
                    导出平铺图
                  </button>
                </div>
              )}
            </div>
            <span className="divider-v" />
            {s.draft.base ? (
              <button
                className="button compare-action"
                title="对照原搭配"
                onClick={() => s.show({ kind: 'compare' })}
              >
                <SplitSquareHorizontal />
                <span>对照原搭配</span>
              </button>
            ) : (
              <button
                className="button compare-action"
                title="留作对照"
                disabled={!s.look.items.length}
                onClick={s.markBase}
              >
                <Pin />
                <span>留作对照</span>
              </button>
            )}
            <IconButton
              className={'list-toggle ' + (collapsed ? 'visible' : '')}
              label="展开本套清单"
              onClick={() => {
                setCollapsed(false)
                setPanel('list')
              }}
            >
              <PanelRightOpen />
            </IconButton>
          </div>
        </div>
        <div
          className={'stage-art' + (dragPiece ? ' drag-target' : '')}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-veylfit-item')) {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
              setDragPiece(true)
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragPiece(false)
          }}
          onDrop={(e) => {
            const key = e.dataTransfer.getData('application/x-veylfit-item')
            if (!key) return
            setDragPiece(false)
            e.preventDefault()
            e.stopPropagation()
            const piece = (s.personalBoard ? s.pieces : s.samples).find((p) => p.id === key && !p.archived)
            if (!piece) return
            const bounds = e.currentTarget.querySelector('.sheet')?.getBoundingClientRect()
            const point = bounds
              ? {
                  x: Math.min(0.91, Math.max(0.09, (e.clientX - bounds.left) / bounds.width)),
                  y: Math.min(0.91, Math.max(0.09, (e.clientY - bounds.top) / bounds.height)),
                }
              : undefined
            void s.choose(piece, undefined, false, point)
          }}
        >
          {s.look.items.length ? (
            <Paper look={s.look} edit={edit} size={960} labels highlight={firstChanged} />
          ) : (
            <Empty
              icon={Shirt}
              title="从一件想穿的衣服开始"
              note="点击衣橱里的单品加入搭配，也可以把衣物照片拖到这里。"
            >
              <button className="button primary" onClick={() => s.show({ kind: 'import' })}>
                <Plus />
                导入单品
              </button>
              <button className="button" onClick={s.showExample}>
                试试示例搭配
              </button>
            </Empty>
          )}
          {item && <ItemTools look={s.look} item={item} edit={edit} />}
        </div>
        <ChangeBar restoreOriginal={restoreOriginal} />
        <div className="compact-actions">
          <button className="button small-shelf-only" onClick={() => setPanel('shelf')}>
            <Shirt />
            挑衣
          </button>
          <button className="button" onClick={() => setPanel('list')}>
            <Layers />
            清单 · {s.look.items.length}
          </button>
          <button
            className="button"
            disabled={!s.look.items.length}
            onClick={() => s.show({ kind: 'save' })}
          >
            <Bookmark />
            保存
          </button>
          <button className="button primary" disabled={!s.look.items.length} onClick={() => s.prepare()}>
            准备试穿
            <ArrowRight />
          </button>
        </div>
      </main>
      <PickList
        close={() => {
          if (window.innerWidth >= 1140) setCollapsed(true)
          close()
        }}
        candidates={() => setPanel(window.innerWidth < 880 ? 'shelf' : 'none')}
      />
      {drop && (
        <div className="drop-glass">
          <FileImage size={44} />
          <strong>放开鼠标，添加到衣橱</strong>
        </div>
      )}
    </div>
  )
}
