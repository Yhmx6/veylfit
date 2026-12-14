import { useState } from 'react'
import {
  ArrowRight,
  ArchiveRestore,
  Check,
  ListChecks,
  Plus,
  Grid2X2,
  Grid3X3,
  ArrowUpRight,
  SlidersHorizontal,
  ScanSearch,
  FolderOpen,
  Undo2,
} from 'lucide-react'
import { useStudio } from './state'
import { Art, Empty, Favorite, IconButton, SearchBox, SelectField } from './shared'
import type { Category, CategoryFilter, Material, Piece } from './types'
import { categoryNames, includesPiece, isDemo, wearDays } from './model'
import { call } from './bridge'

const sections = {
  all: '全部',
  owned: '已拥有',
  wish: '想买',
  fav: '收藏',
  unused: '未搭过',
  archived: '已归档',
} as const
type Section = keyof typeof sections
const orderings = {
  recent: '最近添加',
  early: '最早添加',
  popular: '常穿优先',
  name: '按名称',
  color: '按颜色',
}
const seasonsList = { 全部季节: '所有季节', 春: '春季', 夏: '夏季', 秋: '秋季', 冬: '冬季' }
export function Closet() {
  const s = useStudio()
  const sample = s.showSamples
  const [section, setSection] = useState<Section>('all')
  const [current, select] = useState<CategoryFilter>('all')
  const [tone, setTone] = useState('all')
  const [season, setSeason] = useState('全部季节')
  const [tag, setTag] = useState('')
  const [more, setMore] = useState(false)
  const [sorting, sort] = useState<keyof typeof orderings>('recent')
  const [batch, setBatch] = useState(false)
  const [marked, mark] = useState<string[]>([])
  const [drag, setDrag] = useState(false)
  const source = sample ? s.samples : s.pieces
  const used = new Map<string, number>()
  const wear = new Map<string, number>()
  const tags = new Set<string>()
  const tones = new Map<string, string>()
  for (const look of sample ? [...s.sampleSets, ...s.looks] : s.looks)
    for (const row of look.items) used.set(row.piece.id, (used.get(row.piece.id) ?? 0) + 1)
  for (const p of source) {
    if (!sample) wear.set(p.id, wearDays(s.plans, p.id))
    p.tags.forEach((t) => tags.add(t))
    if (!tones.has(p.tone)) tones.set(p.tone, p.color)
  }
  const unarchived = source.filter((p) => !p.archived)
  const filtered = source.filter((p) => {
    if (p.archived !== (section === 'archived')) return false
    if (section === 'fav' && !p.favorite) return false
    if (section === 'unused' && used.has(p.id)) return false
    if (['owned', 'wish'].includes(section) && section !== p.ownership) return false
    if (tone !== 'all' && tone !== p.tone) return false
    if (season !== '全部季节' && !p.seasons.includes(season)) return false
    if (tag && !p.tags.includes(tag)) return false
    return includesPiece(p, s.wardrobeQuery)
  })
  const list = filtered.filter((p) => current === 'all' || current === p.category)
  if (sorting === 'popular') list.sort((a, b) => (wear.get(b.id) ?? 0) - (wear.get(a.id) ?? 0))
  else if (sorting === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  else if (sorting === 'color') list.sort((a, b) => a.tone.localeCompare(b.tone, 'zh-CN'))
  else if (sorting === 'early') list.reverse()
  const chosen = marked.map((key) => source.find((p) => p.id === key)).filter((p): p is Piece => !!p)
  function reset() {
    select('all')
    setSection('all')
    setTag('')
    setTone('all')
    setSeason('全部季节')
    s.filterBy('')
    mark([])
    setBatch(false)
  }
  function choose(id: string) {
    mark((keys) => (keys.includes(id) ? keys.filter((k) => k !== id) : [...keys, id]))
  }
  const change = async (ids: string[], values: Partial<Piece>, silent = false) => {
    await s.run(async () => {
      s.patchData(await call<Material>('closet.change', { ids, changes: values }))
      if (!silent) {
        s.announce('已更新 ' + ids.length + ' 件单品。')
        mark([])
        setBatch(false)
      }
    })
  }
  const actionText = section === 'archived' ? '移回衣橱' : '归档'
  const filtersOn = tone !== 'all' || season !== '全部季节' || !!tag
  return (
    <main
      id="view"
      className="page closet-page"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDrag(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (e.dataTransfer.files.length) s.show({ kind: 'import', files: Array.from(e.dataTransfer.files) })
      }}
    >
      <div className="page-heading">
        <div className="page-intro">
          <h1>
            {sample ? '示例衣橱' : '我的衣橱'} <small>{unarchived.length} 件</small>
          </h1>
          <button
            className="text-action"
            onClick={() => {
              s.setShowSamples(!sample)
              reset()
            }}
          >
            {sample ? '回到我的衣橱' : '看示例单品'}
            <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="page-tools">
          <SearchBox
            placeholder="搜索单品、品牌、颜色或标签"
            value={s.wardrobeQuery}
            onChange={s.filterBy}
          />
          {!sample && (
            <button
              type="button"
              className="button"
              aria-pressed={batch}
              onClick={() => {
                setBatch(!batch)
                mark([])
              }}
            >
              <ListChecks />
              {batch ? '结束整理' : '批量整理'}
            </button>
          )}
          <button type="button" className="button primary" onClick={() => s.show({ kind: 'import' })}>
            <Plus />
            导入单品
          </button>
        </div>
      </div>
      <div className="closet-layout">
        <aside className="filter-rail scroll">
          {!sample && (
            <>
              <h3>衣橱</h3>
              <div className="rail-sections">
                {(Object.keys(sections) as Section[]).map((k) => (
                  <button
                    key={k}
                    aria-pressed={section === k}
                    onClick={() => {
                      setSection(k)
                      select('all')
                      mark([])
                    }}
                  >
                    {sections[k]}
                    <span>
                      {k === 'all'
                        ? unarchived.length
                        : source.filter((p) =>
                            k === 'archived'
                              ? p.archived
                              : !p.archived &&
                                (k === 'unused'
                                  ? !used.has(p.id)
                                  : k === 'fav'
                                    ? p.favorite
                                    : p.ownership === k),
                          ).length}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {!!tones.size && (
            <div className="tone-list">
              <h3>颜色</h3>
              <div className="row wrap">
                {Array.from(tones).map(([name, c]) => (
                  <button
                    key={name}
                    className="tone-item"
                    title={name}
                    aria-pressed={tone === name}
                    onClick={() => setTone(tone === name ? 'all' : name)}
                  >
                    <i className="color-dot" style={{ background: c }} />
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <SelectField title="季节" value={season} items={seasonsList} onChange={setSeason} />
          {!!tags.size && (
            <div className="stack small-gap">
              <h3>常用标签</h3>
              <div className="row wrap labels">
                {[...tags].slice(0, 18).map((t) => (
                  <button key={t} onClick={() => setTag(tag === t ? '' : t)} aria-pressed={tag === t}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          {filtersOn && (
            <button type="button" className="text-action" onClick={reset}>
              <Undo2 size={16} />
              清除筛选
            </button>
          )}
        </aside>
        <div className="closet-body">
          <div className="gallery-tools">
            <nav className="page-tabs" aria-label="单品分类">
              <button onClick={() => select('all')} aria-pressed={current === 'all'}>
                全部 <small>{filtered.length}</small>
              </button>
              {(Object.keys(categoryNames) as Category[])
                .filter((k) => current === k || source.some((p) => p.category === k))
                .map((k) => (
                  <button key={k} aria-pressed={current === k} onClick={() => select(k)}>
                    {categoryNames[k]}
                  </button>
                ))}
            </nav>
            <div className="row tight">
              <IconButton
                label="筛选衣物"
                className="filter-opener"
                aria-pressed={more || filtersOn}
                onClick={() => setMore(!more)}
              >
                <SlidersHorizontal />
              </IconButton>
              <SelectField
                className="understated"
                title="排序"
                value={sorting}
                items={orderings}
                onChange={sort}
                hiddenTitle
              />
              <IconButton
                label={s.closetSize === 'compact' ? '放大单品图' : '缩小单品图'}
                onClick={() => s.setClosetSize(s.closetSize === 'compact' ? 'comfortable' : 'compact')}
              >
                {s.closetSize === 'compact' ? <Grid2X2 /> : <Grid3X3 />}
              </IconButton>
            </div>
          </div>
          {more && (
            <div className="compact-filter row wrap">
              {!sample && (
                <SelectField
                  title="显示范围"
                  hiddenTitle
                  value={section}
                  items={sections}
                  onChange={(v) => {
                    setSection(v)
                    mark([])
                  }}
                />
              )}
              <SelectField
                title="颜色"
                value={tone}
                items={{ all: '所有颜色', ...Object.fromEntries([...tones.keys()].map((k) => [k, k])) }}
                onChange={setTone}
                hiddenTitle
              />
              <SelectField
                title="季节"
                value={season}
                items={seasonsList}
                onChange={setSeason}
                hiddenTitle
              />
              <button className="text-action" onClick={reset}>
                清除
              </button>
            </div>
          )}
          {sample && (
            <div className="sample-banner">
              原创示例衣物可自由搭配，不计入你的衣物数量。
              <button className="text-action" onClick={s.showExample}>
                试试整套示例
                <ArrowRight size={15} />
              </button>
            </div>
          )}
          <div className="gallery-scroll scroll" key={current + section + String(sample)}>
            {list.length > 0 ? (
              <div className={'closet-grid ' + s.closetSize}>
                {list.map((p) => {
                  const isMarked = marked.includes(p.id)
                  const inUse = s.look.items.some((i) => i.piece.id === p.id)
                  const active = batch ? isMarked : inUse
                  const inLooks = used.get(p.id) || 0
                  return (
                    <div key={p.id} className="closet-cell">
                      <button
                        className="gallery-open"
                        title={p.name}
                        aria-label={(batch ? '选择' : '查看') + p.name}
                        aria-pressed={batch ? isMarked : undefined}
                        onClick={() => (batch ? choose(p.id) : s.show({ kind: 'piece', piece: p }))}
                      >
                        <div className={'tile-art' + (active ? ' selected' : '')}>
                          <Art alt="" idKey={p.asset} size={320} scaleLazy />
                          {batch ? (
                            <span className={'batch-mark ' + (isMarked ? 'on' : '')}>
                              {isMarked && <Check size={15} />}
                            </span>
                          ) : inUse ? (
                            <span className="mini-note">搭配中</span>
                          ) : p.ownership === 'wish' ? (
                            <span className="mini-note">想买</span>
                          ) : null}
                        </div>
                        <div className="cell-caption">
                          <i className="color-dot" style={{ background: p.color }} />
                          <strong className="clip">{p.name}</strong>
                        </div>
                        <div className="cell-sub">
                          <span className="clip">
                            {categoryNames[p.category]}
                            {inLooks > 0 ? ' · ' + inLooks + ' 套搭配' : ''}
                          </span>
                          {!sample && !!wear.get(p.id) && <small>穿过 {wear.get(p.id)} 天</small>}
                        </div>
                      </button>
                      {!batch && !sample && (
                        <Favorite
                          active={p.favorite}
                          what={p.name}
                          toggle={() => change([p.id], { favorite: !p.favorite }, true)}
                        />
                      )}
                      {!batch && (
                        <IconButton
                          className="round-add"
                          label={p.archived ? '移回衣橱' : inUse ? '前往搭配台' : '搭配' + p.name}
                          onClick={() =>
                            s.run(async () => {
                              if (p.archived) {
                                await change([p.id], { archived: false })
                                return
                              }
                              if (await s.choose(p)) {
                                s.switchSource(!isDemo(p))
                                await s.go('board')
                              }
                            })
                          }
                        >
                          {p.archived ? <ArchiveRestore /> : inUse ? <ArrowUpRight /> : <Plus />}
                        </IconButton>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : !source.length ? (
              <div className="blank-closet">
                <div className="illustration-trio">
                  {[0, 7, 9].map((i) => (
                    <Art key={i} alt="" idKey={s.samples[i].asset} />
                  ))}
                </div>
                <h2>把第一件衣服放进衣橱</h2>
                <p>可以拖入几张照片。每张是一件单品，随时能补细节和调整分类。</p>
                <div className="row center wrap">
                  <button className="button primary" onClick={() => s.show({ kind: 'import' })}>
                    <Plus />
                    导入衣物
                  </button>
                  <button className="button" onClick={() => s.show({ kind: 'data' })}>
                    <FolderOpen />
                    恢复备份
                  </button>
                </div>
                <button
                  className="text-action"
                  onClick={() => {
                    s.setShowSamples(true)
                    reset()
                  }}
                >
                  先看示例衣橱
                  <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <Empty icon={ScanSearch} title="没找到这样的衣服" note="可以换个关键词，或回到全部衣物。">
                <button className="button" onClick={reset}>
                  清除筛选
                </button>
              </Empty>
            )}
          </div>
          {batch && (
            <div className="bulk-actions row wrap">
              <strong>已选 {chosen.length} 件</strong>
              <button className="text-action" onClick={() => mark(list.map((i) => i.id))}>
                全选当前
              </button>
              <button className="text-action quiet" onClick={() => mark([])}>
                清空
              </button>
              <div className="row right wrap tight">
                <SelectField<string>
                  title="批量修改"
                  hiddenTitle
                  value=""
                  disabled={!chosen.length}
                  items={{
                    '': '修改状态…',
                    owned: '设为已拥有',
                    wish: '移到想买',
                    fav: '添加收藏',
                    unfav: '取消收藏',
                  }}
                  onChange={(v) => {
                    if (v)
                      void change(
                        marked,
                        v === 'fav' || v === 'unfav'
                          ? { favorite: v === 'fav' }
                          : { ownership: v as 'owned' | 'wish' },
                      )
                  }}
                />
                <SelectField<string>
                  title="统一品类"
                  hiddenTitle
                  value=""
                  disabled={!chosen.length}
                  items={{ '': '改品类…', ...categoryNames }}
                  onChange={(v) => {
                    if (v) void change(marked, { category: v as Category })
                  }}
                />
                <button
                  type="button"
                  disabled={!chosen.length}
                  className="button small"
                  onClick={() => change(marked, { archived: section !== 'archived' })}
                >
                  {actionText}
                </button>
                {section !== 'archived' && (
                  <button
                    type="button"
                    disabled={!chosen.length}
                    className="button small primary"
                    onClick={() => s.startSelected(chosen)}
                  >
                    开始搭配
                    <ArrowRight />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {drag && (
        <div className="drop-glass">
          <Plus size={38} />
          放开鼠标，添加到衣橱
        </div>
      )}
    </main>
  )
}
