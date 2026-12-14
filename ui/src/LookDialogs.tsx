import { useMemo, useState } from 'react'
import {
  Bookmark,
  Layers,
  ArrowRight,
  ArrowLeftRight,
  Plus,
  ArrowUpRight,
  CalendarPlus,
  Shuffle,
  Trash2,
  LockKeyhole,
  Shirt,
  Download,
} from 'lucide-react'
import { call, cnDate, parseTags, serial, usefulName } from './bridge'
import { useStudio } from './state'
import {
  activeSlots,
  arrange,
  blank,
  checkDifference,
  changedWear,
  wearTitles,
  isDemo,
  namedLike,
  plain,
  sampleOnly,
  slotName,
  slotNames,
  proposedSlot,
} from './model'
import {
  Art,
  Empty,
  Favorite,
  Hint,
  IconButton,
  InlineIssue,
  InputField,
  Modal,
  Segmented,
  SelectField,
  TextField,
  Toggle,
  useTask,
} from './shared'
import { Paper } from './Paper'
import { LinkedTryons } from './LinkedTryons'
import { suggest } from './suggest'
import { comparisonImage } from './ExportCard'
import type { Look, Saved, Slot, Wear } from './types'

export function SaveLook() {
  const s = useStudio(),
    task = useTask()
  const [name, setName] = useState(s.look.name || namedLike(s.look))
  const [hint, setHint] = useState(s.look.note)
  const [tags, setTags] = useState(s.look.tags.join('、'))
  const [fav, favorite] = useState(s.look.favorite)
  const [mode, setMode] = useState<'new' | 'edit'>('new')
  const save = async () => {
    const title = name.trim()
    if (!title) throw new Error('给这套搭配起个名字，再保存。')
    if (
      mode === 'edit' &&
      !(await s.confirm(
        '更新这套搭配？',
        '搭配册里的「' + s.editing?.name + '」将改为当前版本，旧试穿和日历记录不变。',
        '更新原搭配',
      ))
    )
      return
    await s.saveLook(
      { ...s.look, name: title, note: hint, tags: parseTags(tags), favorite: fav },
      mode === 'edit',
    )
  }
  return (
    <Modal
      title="保存到搭配册"
      subtitle="单品、摆放位置、固定状态和穿法会一起保留。"
      className="save-dialog"
      onClose={() => s.show(null)}
      footer={
        <>
          <button className="button" onClick={() => s.show(null)}>
            取消
          </button>
          <button className="button primary" disabled={task.running} onClick={() => task.work(save)}>
            <Bookmark />
            {mode === 'edit' ? '更新原搭配' : '保存新搭配'}
          </button>
        </>
      }
    >
      <div className="stack">
        <InlineIssue>{task.error}</InlineIssue>
        {s.editing && (
          <Segmented
            label="保存方式"
            value={mode}
            onChange={setMode}
            items={{ new: '另存一套', edit: '更新原搭配' }}
          />
        )}
        <div className="row save-head">
          <Paper look={s.look} size={128} />
          <div className="grow stack small-gap">
            <InputField
              label="搭配名称"
              value={name}
              onChange={setName}
              max={60}
              placeholder="例如，周五去书店"
              autoFocus
            />
            <Toggle value={fav} onChange={favorite}>
              同时加入收藏
            </Toggle>
          </div>
        </div>
        <InputField
          label="场合与标签"
          placeholder="通勤、秋天、逛展"
          value={tags}
          onChange={setTags}
          max={180}
        />
        <TextField
          label="只在本机保留的笔记"
          value={hint}
          onChange={setHint}
          placeholder="例如，这套换上白球鞋也很好看"
          rows={3}
        />
        {mode === 'new' && s.looks.some((x) => x.name === name.trim()) && (
          <small className="muted">搭配册已有同名搭配。保存会新增一套，原版仍保留。</small>
        )}
        {s.look.items.some((x) => isDemo(x.piece)) && (
          <Hint>这套含有示例单品，保存后会显示在你的搭配册中。</Hint>
        )}
      </div>
    </Modal>
  )
}

export function LookDetails({ item }: { item: Saved }) {
  const s = useStudio(),
    task = useTask()
  const demo = item.id.startsWith('sample-look-')
  const live = s.looks.find((l) => l.id === item.id) ?? item
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.name)
  const changes = live.items.filter((i) =>
    s.pieces.some((p) => p.id === i.piece.id && p.revision !== i.piece.revision),
  )
  const later = live.items.filter(
    (i) => i.piece.ownership !== 'sample' && !s.pieces.some((p) => p.id === i.piece.id && !p.archived),
  )
  const wear = activeSlots(live)
  async function change(delta: Partial<Saved>) {
    await call('looks.update', { id: item.id, ...delta })
    await s.refresh()
    setEditing(false)
  }
  async function erase() {
    if (
      !(await s.confirm(
        '删除「' + live.name + '」？',
        '只从搭配册移除。衣橱单品、已有穿着安排和试穿历史会保留。',
        '删除搭配',
        true,
      ))
    )
      return
    await call('closet.delete', { kind: 'look', id: live.id, confirm: true })
    if (s.draft.editing === live.id) s.change({ ...s.draft, editing: null })
    await s.refresh()
    s.show(null)
    s.announce('已移除这套搭配。')
  }
  const work = () => s.openLook(live, demo ? null : live.id)
  return (
    <Modal
      title={live.name}
      subtitle={
        demo ? '示例搭配 · 可以取用后另存' : cnDate(live.modified) + ' 保存 · 第 ' + live.revision + ' 版'
      }
      layout="wide"
      className="look-dialog"
      onClose={() => s.show(null)}
      footer={
        <>
          {!demo && (
            <IconButton label="删除这套搭配" className="left" onClick={() => task.work(erase)}>
              <Trash2 />
            </IconButton>
          )}
          <button className="button" onClick={() => s.show({ kind: 'export', look: live })}>
            <Download />
            平铺图
          </button>
          {!demo && (
            <button className="button" onClick={() => s.show({ kind: 'schedule', look: live })}>
              <CalendarPlus />
              记到日历
            </button>
          )}
          <button className="button" onClick={work}>
            <Layers />
            打开继续搭配
          </button>
          <button
            className="button primary"
            onClick={() => {
              work()
              s.show({ kind: 'handoff' })
            }}
          >
            准备试穿
            <ArrowRight />
          </button>
        </>
      }
    >
      <InlineIssue>{task.error}</InlineIssue>
      <div className="preview-pair">
        <Paper look={live} size={640} labels />
        <div className="stack look-summary">
          <div className="row between">
            <h3>{live.items.length} 件单品</h3>
            {!demo && (
              <div className="row tight">
                <button className="text-action quiet" onClick={() => setEditing(!editing)}>
                  改名
                </button>
                <Favorite
                  active={live.favorite}
                  toggle={() => task.work(() => change({ favorite: !live.favorite }))}
                />
              </div>
            )}
          </div>
          {editing && (
            <div className="rename-row">
              <InputField label="新名称" value={title} onChange={setTitle} max={60} />
              <button className="button small" onClick={() => task.work(() => change({ name: title }))}>
                确定
              </button>
            </div>
          )}
          {changes.length > 0 && <Hint>{changes.length} 件在衣橱中有新版。这里保留了当时的图和穿法。</Hint>}
          {!!later.length && (
            <Hint kind="warn">{later.length} 件已归档或移出衣橱，仍可以使用保存时的图片。</Hint>
          )}
          <div className="saved-items">
            {live.items.map((row, i) => (
              <button
                className="saved-line"
                key={row.slot}
                onClick={() => s.show({ kind: 'piece', piece: row.piece })}
              >
                <span>{serial(i + 1)}</span>
                <Art idKey={row.piece.asset} size={128} alt="" />
                <span className="grow clip">{row.piece.name}</span>
                <small>{slotName(row.slot, live)}</small>
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
          {wear.size > 0 && (
            <div className="muted small-text">
              {wear.has('coat') && <span>外套 · {s.choices.wear.coat[live.wear.coat]}　</span>}
              {wear.has('tuck') && <span>下摆 · {s.choices.wear.tuck[live.wear.tuck]}　</span>}
              {wear.has('sleeves') && <span>衣袖 · {s.choices.wear.sleeves[live.wear.sleeves]}</span>}
            </div>
          )}
          {!!live.tags.length && (
            <div className="row labels wrap">
              {live.tags.map((t) => (
                <span className="tag-label" key={t}>
                  {t}
                </span>
              ))}
            </div>
          )}
          {live.note && <p className="small-text muted">{live.note}</p>}
          <LinkedTryons look={live} />
          {s.look.items.length > 0 && (
            <button className="text-action" onClick={() => s.show({ kind: 'compare', refLook: live })}>
              <ArrowLeftRight size={16} />
              和搭配台上的这套比较
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function Compare({ refLook }: { refLook?: Look }) {
  const s = useStudio()
  const orig = refLook ?? s.draft.base ?? s.look
  const [a, setA] = useState(orig)
  const [b, setB] = useState(s.look)
  const [selected, choose] = useState<Slot | keyof Wear | null>(null)
  const [layout, mode] = useState<'keep' | 'flat' | 'stack'>('keep')
  const diffs = checkDifference(a, b)
  const wear = changedWear(a, b)
  const garment = diffs.find((d) => d.slot === selected)
  const changed = wear.find((k) => k === selected) ?? (!diffs.length ? wear[0] : undefined)
  const ref = changed ? undefined : (garment ?? diffs[0])
  const changedSlot: Slot | undefined =
    ref?.slot ??
    (changed === 'coat'
      ? 'outer'
      : changed === 'tuck'
        ? 'top'
        : changed === 'sleeves'
          ? (['outer', 'mid', 'top', 'dress'] as Slot[]).find(
              (k) => a.items.some((r) => r.slot === k) && b.items.some((r) => r.slot === k),
            )
          : undefined)
  const index = s.look.items.findIndex((i) => i.slot === changedSlot)
  const marker = changedSlot
    ? {
        slot: changedSlot,
        number: serial((index >= 0 ? index : orig.items.findIndex((i) => i.slot === changedSlot)) + 1),
      }
    : undefined
  const wearing = (ll: Look, k: keyof Wear) => (s.choices.wear[k] as Record<string, string>)[ll.wear[k]]
  const view = (look: Look) =>
    layout === 'keep'
      ? look
      : { ...look, items: arrange(look.items, layout === 'stack' ? 'stack' : 'auto') }
  const keep = (l: Look, base: Look) => {
    s.change({ look: plain(view(l)), base: plain(view(base)), editing: refLook ? null : s.draft.editing })
    s.selectSlot(null)
    s.show(null)
    void s.go('board')
  }
  return (
    <Modal
      layout="lightbox"
      className="compare-dialog"
      title="并排看搭配"
      subtitle="先看颜色和穿法，在本机比较，不会发起生图。"
      onClose={() => s.show(null)}
      footer={
        <>
          <div className="row left">
            <Segmented
              label="对照排布"
              value={layout}
              onChange={mode}
              items={{ keep: '原排版', flat: '平铺', stack: '叠放' }}
            />
          </div>
          <button
            className="button"
            onClick={() =>
              s.run(async () => {
                if (
                  await call(
                    'board.image',
                    { data: await comparisonImage(view(a), view(b)) },
                    '映衣间-两套对照',
                  )
                )
                  s.announce('已把这两套保存到一张对照图。')
              }, '准备对照图…')
            }
          >
            <Download />
            保存对照图
          </button>
          <button
            className="button"
            onClick={() => {
              setA(b)
              setB(a)
            }}
          >
            <ArrowLeftRight />
            交换位置
          </button>
          <button className="button" onClick={() => keep(a, b)}>
            选 A
          </button>
          <button className="button primary" onClick={() => keep(b, a)}>
            选 B 继续搭配
            <ArrowRight />
          </button>
        </>
      }
    >
      <div className="compare-papers">
        {[a, b].map((look, n) => (
          <div key={n} className="compare-pane">
            <div className="compare-heading">
              <i>{n ? 'B' : 'A'}</i>
              <h3 className="clip">{usefulName(look.name)}</h3>
              <small>
                {look === s.look ? '当前搭配' : '对照搭配'} · {look.items.length} 件
              </small>
            </div>
            <Paper look={view(look)} size={640} marker={marker} />
            <div className="compare-focus">
              {changed ? (
                <div>
                  <small>{wearTitles[changed]} · 穿法要求</small>
                  <strong className="wine">{wearing(look, changed)}</strong>
                </div>
              ) : ref ? (
                (n ? ref.after : ref.before) ? (
                  <>
                    <Art idKey={(n ? ref.after : ref.before)!.asset} size={128} alt="" />
                    <div>
                      <small>{slotNames[ref.slot]}</small>
                      <strong className="clip" title={(n ? ref.after : ref.before)!.name}>
                        {(n ? ref.after : ref.before)!.name}
                      </strong>
                    </div>
                  </>
                ) : (
                  <span>未选{slotNames[ref.slot]}</span>
                )
              ) : (
                <span className="muted">单品与穿法相同</span>
              )}
              <div className="small-text right muted compare-wear">
                {[...activeSlots(look)]
                  .filter((k) => k !== changed)
                  .map((k) => (
                    <div key={k}>
                      {wearTitles[k]} · {wearing(look, k)}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="compare-toggles row wrap center">
        {diffs.length + wear.length > 0 ? (
          <>
            <span className="muted small-text">{diffs.length ? '变化的位置' : '单品未变，穿法有变化'}</span>
            {diffs.map((item) => (
              <button
                className="button small"
                key={item.slot}
                aria-pressed={item.slot === ref?.slot}
                onClick={() => choose(item.slot)}
              >
                {slotNames[item.slot]}
              </button>
            ))}
            {wear.map((k) => (
              <button
                className="button small"
                key={k}
                aria-pressed={k === changed}
                onClick={() => choose(k)}
              >
                {wearTitles[k]}
              </button>
            ))}
            {changed && <small className="muted">穿法写入试穿要求，平铺图保留原样。</small>}
          </>
        ) : (
          <p className="muted small-text">这两套使用了相同的单品和穿法，可以对照排版。</p>
        )}
      </div>
    </Modal>
  )
}

export function SuggestionDialog({ anchor }: { anchor?: import('./types').Piece }) {
  const s = useStudio()
  const starting = useMemo(
    () =>
      anchor
        ? {
            ...blank(),
            items: arrange([{ piece: anchor, slot: proposedSlot(blank(), anchor, null), locked: true }]),
          }
        : s.look,
    [anchor, s.look],
  )
  const [source, setSource] = useState<'mine' | 'examples'>(
    !s.pieces.length || sampleOnly(starting) ? 'examples' : 'mine',
  )
  const [occasion, setOccasion] = useState('日常')
  const [season, setSeason] = useState('不限')
  const [wish, include] = useState(false)
  const [seed, shuffle] = useState(0)
  const [keep, pin] = useState<string[]>(starting.items.filter((r) => r.locked).map((r) => r.piece.id))
  const [picked, select] = useState(0)
  const values = useMemo(
    () =>
      suggest(starting, source === 'examples' ? s.samples : s.pieces, keep, occasion, season, wish, seed),
    [starting, s.samples, s.pieces, keep, occasion, season, wish, seed, source],
  )
  const active = values[picked] ?? values[0]
  return (
    <Modal
      title={anchor ? '一衣多搭' : '从衣橱换一组'}
      layout="wide"
      className="suggestion-dialog"
      subtitle="以你固定的衣物为起点，按季节、场合和颜色从现有单品里找组合。"
      onClose={() => s.show(null)}
      footer={
        <>
          <button
            className="button quiet left"
            onClick={() => {
              shuffle((x) => x + 1)
              select(0)
            }}
          >
            <Shuffle />
            再看一组
          </button>
          <button className="button" onClick={() => s.show(null)}>
            取消
          </button>
          <button
            className="button primary"
            disabled={!active}
            onClick={() => {
              s.change({
                look: active.look,
                base: s.look.items.length ? plain(s.look) : null,
                editing: null,
              })
              s.switchSource(source === 'mine')
              s.selectSlot(null)
              s.show(null)
              s.setConfig(null)
              void s.go('board')
            }}
          >
            放到搭配台
            <ArrowRight />
          </button>
        </>
      }
    >
      <div className="suggest-layout">
        <div className="stack">
          <Segmented
            label="衣橱范围"
            value={source}
            onChange={(v) => {
              setSource(v)
              select(0)
            }}
            items={{ mine: '我的衣橱', examples: '示例单品' }}
          />
          <div className="grid-two">
            <SelectField
              title="场合"
              items={{ 日常: '日常', 通勤: '通勤', 户外: '户外', 约会: '约会', 旅行: '旅行' }}
              value={occasion}
              onChange={setOccasion}
            />
            <SelectField
              title="季节"
              items={{ 不限: '不限', 春: '春季', 夏: '夏季', 秋: '秋季', 冬: '冬季' }}
              value={season}
              onChange={setSeason}
            />
          </div>
          {source === 'mine' && (
            <Toggle value={wish} onChange={include}>
              包含想买的单品
            </Toggle>
          )}
          <div className="stack small-gap">
            <h3>固定不换的单品</h3>
            {starting.items.map((i) => (
              <button
                key={i.slot}
                className="lock-line"
                aria-pressed={keep.includes(i.piece.id)}
                onClick={() => {
                  if (!anchor)
                    pin((curr) =>
                      curr.includes(i.piece.id)
                        ? curr.filter((x) => x !== i.piece.id)
                        : [...curr, i.piece.id],
                    )
                  else s.show({ kind: 'piece', piece: anchor })
                }}
              >
                <Art idKey={i.piece.asset} alt="" size={128} />
                <span className="grow clip">{i.piece.name}</span>
                {keep.includes(i.piece.id) ? <LockKeyhole size={16} /> : <Plus size={16} />}
              </button>
            ))}
            {starting.items.length === 0 && (
              <p className="muted small-text">可以先在搭配台选一件喜欢的，再回来固定它。</p>
            )}
            {anchor && (
              <p className="muted small-text">
                每套都保留这件{anchor.ownership === 'wish' ? '想买的' : ''}
                单品。选中组合后，可在搭配台继续换款和另存。
              </p>
            )}
          </div>
        </div>
        <div className="suggest-area">
          {active ? (
            <>
              <Paper look={active.look} size={640} />
              <p className="suggest-reason">{active.why}</p>
              <div className="row center suggest-alt">
                {values.map((item, i) => (
                  <button key={i} onClick={() => select(i)} aria-pressed={item === active}>
                    <Paper look={item.look} size={128} />
                    <span>组合 {i + 1}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <Empty
              title="暂时没有其他组合"
              note="试试减少固定的衣物，放宽季节要求，或再导入其他品类。"
              icon={Shirt}
            >
              {source === 'mine' && (
                <button className="button" onClick={() => setSource('examples')}>
                  用示例单品补齐
                </button>
              )}
            </Empty>
          )}
        </div>
      </div>
    </Modal>
  )
}
