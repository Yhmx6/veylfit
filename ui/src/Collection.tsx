import { useState, useEffect } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Luggage,
  Plus,
  Trash2,
  ArrowLeftRight,
  CheckCircle2,
} from 'lucide-react'
import { useStudio } from './state'
import {
  Art,
  Empty,
  Favorite,
  Hint,
  IconButton,
  InlineIssue,
  InputField,
  Modal,
  SearchBox,
  Segmented,
  SelectField,
  TextField,
  Toggle,
  useTask,
  CopyButton,
} from './shared'
import { Paper } from './Paper'
import { sameSet } from './LinkedTryons'
import { addDays, includesLook, isDemo, slotNames } from './model'
import { call, cnDate, dayString, serial } from './bridge'
import type { Plan, Saved } from './types'

export function Collection() {
  const s = useStudio()
  const [query, setQuery] = useState('')
  const [favorite, toggle] = useState(false)
  const [selected, setSelected] = useState('')
  const [sort, sortBy] = useState<'recent' | 'name' | 'count'>('recent')
  const example = s.activeShelf === 'example'
  const source = example ? s.sampleSets : s.looks
  const keys = [...new Set(source.flatMap((x) => x.tags))]
  const list = source.filter(
    (x) =>
      includesLook(x, query) &&
      (example || !favorite || x.favorite) &&
      (!selected || x.tags.includes(selected)),
  )
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  if (sort === 'count') list.sort((a, b) => b.items.length - a.items.length)
  const changeTab = (k: typeof s.activeShelf) => {
    s.setActiveShelf(k)
    setSelected('')
    setQuery('')
    toggle(false)
  }
  return (
    <main className="page collection" id="view">
      <div className="page-heading">
        <div className="page-intro">
          <h1>
            搭配册{' '}
            <small>
              {s.activeShelf === 'calendar'
                ? s.plans.length + ' 条安排'
                : (list.length !== source.length ? list.length + ' / ' : '') +
                  source.length +
                  ' 套' +
                  (example ? '示例' : '')}
            </small>
          </h1>
        </div>
        <div className="page-tools">
          {s.activeShelf !== 'calendar' && (
            <SearchBox value={query} onChange={setQuery} placeholder="按搭配名、衣物或标签查找" />
          )}
          <button className="button primary" onClick={s.startBlank}>
            <Plus />
            新建搭配
          </button>
        </div>
      </div>
      <div className="gallery-tools">
        <nav className="page-tabs" aria-label="搭配册分类">
          <button onClick={() => changeTab('saved')} aria-pressed={s.activeShelf === 'saved'}>
            我的搭配
          </button>
          <button onClick={() => changeTab('example')} aria-pressed={example}>
            示例搭配
          </button>
          <button onClick={() => changeTab('calendar')} aria-pressed={s.activeShelf === 'calendar'}>
            <CalendarDays size={17} />
            穿着日历
          </button>
        </nav>
        {s.activeShelf !== 'calendar' && (
          <div className="row">
            {!example && (
              <button
                type="button"
                className="text-action quiet"
                onClick={() => toggle(!favorite)}
                aria-pressed={favorite}
              >
                <Heart size={16} fill={favorite ? 'currentColor' : 'none'} />
                只看收藏
              </button>
            )}
            <SelectField
              title="搭配排序"
              items={{ recent: '最近保存', name: '按名称', count: '按件数' }}
              value={sort}
              onChange={sortBy}
              hiddenTitle
              className="understated"
            />
          </div>
        )}
      </div>
      {s.activeShelf === 'calendar' ? (
        <Planner />
      ) : (
        <div className="collection-scroll scroll">
          {!!keys.length && (
            <div className="labels row wrap collection-labels">
              <button onClick={() => setSelected('')} aria-pressed={!selected}>
                全部
              </button>
              {keys.map((k) => (
                <button
                  key={k}
                  onClick={() => setSelected(selected === k ? '' : k)}
                  aria-pressed={selected === k}
                >
                  {k}
                </button>
              ))}
              {example && <small className="muted right">可自由修改，另存到我的搭配。</small>}
            </div>
          )}
          {list.length > 0 ? (
            <div className="look-grid">
              {list.map((l) => {
                const saved = s.looks.find((x) => x.id === l.id)
                const tried = s.jobs.filter((j) => sameSet(l, j)).length
                const dates = s.plans.filter((p) => p.lookId === l.id && p.kind === 'worn')
                return (
                  <div className="look-card" key={l.id}>
                    <button
                      className="look-open"
                      onClick={() => s.show({ kind: 'look', look: l })}
                      aria-label={'查看搭配 ' + l.name}
                    >
                      <Paper look={l} lazy size={320} />
                      <div className="look-card-title">
                        <span className="look-index">
                          № {serial(source.findIndex((x) => x.id === l.id) + 1)}
                        </span>
                        <h3 className="clip">{l.name}</h3>
                        <ArrowUpRight size={17} />
                      </div>
                      <div className="look-byline">
                        <span className="clip">
                          {l.items.length} 件{l.tags.length ? '　' + l.tags.join(' · ') : ''}
                          {!example && l.items.some((x) => isDemo(x.piece)) ? ' · 含示例' : ''}
                          {tried ? ' · ' + tried + ' 次试穿' : ''}
                        </span>
                        <small>
                          {dates.length
                            ? '穿过 ' + dates.length + ' 天'
                            : example
                              ? '示例'
                              : cnDate(l.modified)}
                        </small>
                      </div>
                    </button>
                    {saved && (
                      <Favorite
                        what={l.name}
                        active={l.favorite}
                        toggle={() =>
                          s.run(async () => {
                            await call('looks.update', { id: l.id, favorite: !l.favorite })
                            await s.refresh()
                          })
                        }
                      />
                    )}
                    <div className="row look-hover-actions">
                      <button className="button small" onClick={() => s.openLook(l, saved ? l.id : null)}>
                        继续搭配
                        <ArrowRight />
                      </button>
                      {saved && (
                        <IconButton
                          label={'安排' + l.name}
                          onClick={() => s.show({ kind: 'schedule', look: l })}
                        >
                          <CalendarPlus />
                        </IconButton>
                      )}
                      {!!s.look.items.length && (
                        <IconButton
                          label={'对照' + l.name}
                          onClick={() => s.show({ kind: 'compare', refLook: l })}
                        >
                          <ArrowLeftRight />
                        </IconButton>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <Empty
              icon={BookOpen}
              title={source.length ? '没有匹配的搭配' : '把喜欢的整套留在这里'}
              note={
                source.length
                  ? '试试搜一件衣服的名字，或清除标签筛选。'
                  : '搭好后点“保存搭配”。下次可以直接穿回这套，或保留原款再换一件。'
              }
            >
              {source.length ? (
                <button className="button" onClick={() => changeTab(s.activeShelf)}>
                  显示全部
                </button>
              ) : (
                <>
                  <button className="button primary" onClick={() => s.go('board')}>
                    回到搭配台
                    <ArrowRight />
                  </button>
                  <button className="button" onClick={() => changeTab('example')}>
                    从示例开始
                  </button>
                </>
              )}
            </Empty>
          )}
        </div>
      )}
    </main>
  )
}

export function ScheduleDialog({ look, plan, day }: { look: Saved; plan?: Plan; day?: string }) {
  const s = useStudio(),
    task = useTask()
  const [date, when] = useState(plan?.day || day || dayString())
  const [kind, record] = useState<'planned' | 'worn'>(plan?.kind ?? 'planned')
  const [note, memo] = useState(plan?.note ?? '')
  async function save() {
    if (!date) throw new Error('请选择日期。')
    await call('plan.save', { lookId: plan?.lookId || look.id, day: date, kind, note, id: plan?.id })
    await s.refresh()
    s.show(null)
    s.setActiveShelf('calendar')
    window.dispatchEvent(new CustomEvent('veylfit-date', { detail: date }))
    s.announce(kind === 'worn' ? '已记下实际穿着。' : '安排好了，穿过后可以在日历里确认。')
  }
  return (
    <Modal
      title={plan ? '修改穿着记录' : '记到穿着日历'}
      onClose={() => s.show(null)}
      footer={
        <>
          {plan && (
            <button
              className="button quiet left danger-text"
              onClick={() =>
                task.work(async () => {
                  if (
                    !(await s.confirm('移除这条记录？', '这套搭配和衣橱中的衣服都会保留。', '移除', true))
                  )
                    return
                  await call('closet.delete', { kind: 'plan', id: plan.id, confirm: true })
                  await s.refresh()
                  s.show(null)
                })
              }
            >
              <Trash2 />
              移除
            </button>
          )}
          <button className="button" onClick={() => s.show(null)}>
            取消
          </button>
          <button className="button primary" disabled={task.running} onClick={() => task.work(save)}>
            保存记录
          </button>
        </>
      }
    >
      <div className="stack">
        <InlineIssue>{task.error}</InlineIssue>
        <div className="save-head row">
          <Paper look={look} size={128} />
          <div className="stack small-gap grow">
            <h3>{look.name}</h3>
            <p className="muted small-text">{look.items.map((i) => i.piece.name).join('、')}</p>
          </div>
        </div>
        <InputField
          label="日期"
          type="date"
          value={date}
          onChange={(v) => {
            when(v)
            if (v > dayString()) record('planned')
          }}
        />
        <Segmented
          label="穿着状态"
          value={kind}
          items={{ planned: '计划穿', worn: '实际穿过' }}
          onChange={(k) => {
            if (k === 'worn' && date > dayString()) {
              task.setError('还没到这一天，请先记为计划。')
              return
            }
            task.setError('')
            record(k)
          }}
        />
        <TextField
          label="给这一天留句话（选填）"
          value={note}
          onChange={memo}
          rows={2}
          max={300}
          placeholder="场合、天气，或穿后的感受"
        />
        <Hint>只有“实际穿过”才计入穿着天数。平铺对照和生成试穿都不会自动计次。</Hint>
      </div>
    </Modal>
  )
}

function Planner() {
  const s = useStudio()
  const [selected, pick] = useState(() => dayString())
  const [packing, pack] = useState(false)
  const [choosing, choose] = useState(false)
  const [q, query] = useState('')
  useEffect(() => {
    const move = (e: Event) => pick((e as CustomEvent<string>).detail)
    window.addEventListener('veylfit-date', move)
    return () => window.removeEventListener('veylfit-date', move)
  }, [])
  const prefix = selected.slice(0, 7)
  const dateStart = prefix + '-01'
  const n = new Date(dateStart + 'T12:00:00')
  const offset = (n.getDay() + 6) % 7
  const days = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) =>
    addDays(dateStart, i - offset),
  )
  const rows = s.plans.filter((row) => row.day === selected)
  const step = (delta: number) => pick(dayString(new Date(n.getFullYear(), n.getMonth() + delta, 1, 12)))
  return (
    <section className="planner scroll">
      <div className="month">
        <header className="row between">
          <div className="row">
            <h2 className="serif-title">
              {n.getFullYear()} 年 {n.getMonth() + 1} 月
            </h2>
            <div className="row tight">
              <IconButton label="上个月" onClick={() => step(-1)}>
                <ChevronLeft />
              </IconButton>
              <IconButton label="下个月" onClick={() => step(1)}>
                <ChevronRight />
              </IconButton>
              <button className="button small" onClick={() => pick(dayString())}>
                今天
              </button>
            </div>
          </div>
          <button className="button" onClick={() => pack(true)}>
            <Luggage />
            出行清单
          </button>
        </header>
        <div className="week">
          {['一', '二', '三', '四', '五', '六', '日'].map((x) => (
            <span key={x}>周{x}</span>
          ))}
        </div>
        <div className="calendar">
          {cells.map((day) => {
            const events = s.plans.filter((p) => p.day === day)
            const worn = events.some((p) => p.kind === 'worn')
            return (
              <button
                className={
                  (day.slice(0, 7) !== prefix ? 'outside ' : '') + (day === dayString() ? 'today' : '')
                }
                key={day}
                aria-label={day + '，' + events.length + '套'}
                aria-pressed={day === selected}
                onClick={() => pick(day)}
              >
                <span className="row between">
                  <span>{Number(day.slice(-2))}</span>
                  {worn && <CheckCircle2 size={14} />}
                </span>
                {events[0] && <Paper size={128} look={events[0].look} lazy />}
                {events.length > 1 && <small>+{events.length - 1}</small>}
              </button>
            )
          })}
        </div>
        <p className="calendar-note">
          <CheckCircle2 size={15} /> 记过实际穿着的日期会打勾。
        </p>
      </div>
      <aside className="schedule">
        <h2>{cnDate(selected + 'T12:00:00')}</h2>
        <button className="button full" onClick={() => choose(true)}>
          <CalendarPlus />
          从搭配册选择
        </button>
        {!rows.length && (
          <p className="muted small-text">这天还没有安排。先选一套想穿的，出门回来再记下实际穿着。</p>
        )}
        {rows.map((plan) => (
          <article key={plan.id}>
            <button
              type="button"
              className="plan-detail"
              onClick={() =>
                s.show({
                  kind: 'schedule',
                  look: {
                    ...plan.look,
                    id: plan.lookId,
                    revision: 1,
                    created: plan.created,
                    modified: plan.created,
                  },
                  plan,
                })
              }
            >
              <Paper look={plan.look} size={128} />
              <div>
                <strong>{plan.look.name}</strong>
                <small>
                  {plan.kind === 'worn' ? '已穿过' : '计划穿'} · {plan.look.items.length} 件
                </small>
                {plan.note && <p>{plan.note}</p>}
              </div>
              <ArrowUpRight size={15} />
            </button>
            <div className="row between">
              <button className="text-action" onClick={() => s.openLook(plan.look)}>
                再搭一次
              </button>
              {plan.kind === 'planned' && plan.day <= dayString() && (
                <button
                  className="text-action"
                  onClick={() =>
                    s.run(async () => {
                      await call('plan.save', {
                        id: plan.id,
                        lookId: plan.lookId,
                        kind: 'worn',
                        note: plan.note,
                        day: plan.day,
                      })
                      await s.refresh()
                      s.announce('已记为实际穿过。')
                    })
                  }
                >
                  <Check size={15} />
                  标为已穿过
                </button>
              )}
            </div>
          </article>
        ))}
      </aside>
      {packing && <Packing start={selected} close={() => pack(false)} />}
      {choosing && (
        <Modal title={'选择 ' + selected + ' 的搭配'} onClose={() => choose(false)}>
          <div className="stack">
            <SearchBox placeholder="搜索搭配" value={q} onChange={query} />
            {s.looks
              .filter((x) => includesLook(x, q))
              .map((l) => (
                <button
                  className="plan-choice"
                  key={l.id}
                  onClick={() => {
                    choose(false)
                    s.show({ kind: 'schedule', look: l, day: selected })
                  }}
                >
                  <Paper look={l} size={128} />
                  <strong className="grow clip">{l.name}</strong>
                  <span>{l.items.length} 件</span>
                  <Plus size={18} />
                </button>
              ))}
            {!s.looks.length && (
              <Empty title="先保存一套搭配" note="保存到个人搭配册后，就能把这套排进日历。">
                <button className="button primary" onClick={() => s.go('board')}>
                  去搭配台
                  <ArrowRight />
                </button>
              </Empty>
            )}
            {!!s.looks.length && !s.looks.some((x) => includesLook(x, q)) && <p>没有匹配的搭配。</p>}
          </div>
        </Modal>
      )}
    </section>
  )
}

function Packing({ start, close }: { start: string; close: () => void }) {
  const s = useStudio()
  const [from, setFrom] = useState(start)
  const [to, setTo] = useState(addDays(start, 6))
  const [marked, mark] = useState<Set<string>>(new Set())
  const [all, both] = useState(false)
  const rows =
    from && to && from <= to
      ? s.plans.filter((r) => r.day >= from && r.day <= to && (all || r.kind === 'planned'))
      : []
  const items = new Map<
    string,
    { name: string; asset: string; days: Set<string>; slot: string; status: string }
  >()
  for (const r of rows)
    for (const i of r.look.items) {
      const id = i.piece.id
      const own = s.pieces.find((p) => p.id === id)
      const item = items.get(id) ?? {
        name: i.piece.name,
        asset: i.piece.asset,
        days: new Set<string>(),
        slot: slotNames[i.slot],
        status: isDemo(i.piece)
          ? '示例'
          : !own
            ? '已移除'
            : own.archived
              ? '已归档'
              : own.ownership === 'wish'
                ? '想买'
                : '',
      }
      item.days.add(r.day)
      items.set(id, item)
    }
  const list = [...items]
  const text = [
    '映衣间 · 出行清单',
    from + ' — ' + to,
    '',
    ...list.map(
      ([id, v]) =>
        (marked.has(id) ? '[x] ' : '[ ] ') +
        v.slot +
        '　' +
        v.name +
        (v.status ? '（' + v.status + '）' : '') +
        '　' +
        v.days.size +
        ' 天',
    ),
    '',
    '每天的搭配',
    ...rows.map((r) => r.day + '　' + r.look.name),
  ].join('\n')
  return (
    <Modal
      title="出行清单"
      subtitle="从日历里提取所选日期的衣物，同一件只列一次。"
      onClose={close}
      footer={
        <>
          <span className="left muted small-text">
            {list.filter(([k]) => marked.has(k)).length} / {list.length} 已勾选
          </span>
          {!!list.length && <CopyButton text={text}>复制清单</CopyButton>}
          <button
            className="button primary"
            disabled={!list.length}
            onClick={() =>
              s.run(async () => {
                if (await call('planner.list', { text }, '出行清单-' + from)) s.announce('已保存清单。')
              })
            }
          >
            <Download />
            导出清单
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-two">
          <InputField label="出发" type="date" value={from} onChange={setFrom} />
          <InputField label="返回" type="date" value={to} onChange={setTo} />
        </div>
        <Toggle value={all} onChange={both}>
          也列出已穿过的安排
        </Toggle>
        {!from || !to || from > to ? (
          <InlineIssue>请选择正确的起止日期。</InlineIssue>
        ) : !list.length ? (
          <Hint>这几天还没有对应的搭配。请先在日历安排一套。</Hint>
        ) : (
          <>
            <div className="packing-list">
              {list.map(([id, item]) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={marked.has(id)}
                    onChange={() =>
                      mark((items) => {
                        const next = new Set(items)
                        if (next.has(id)) next.delete(id)
                        else next.add(id)
                        return next
                      })
                    }
                  />
                  <Art idKey={item.asset} size={128} alt="" />
                  <span className="grow clip">
                    {item.name}
                    {item.status ? ' · ' + item.status : ''}
                  </span>
                  <small>{item.days.size} 天</small>
                </label>
              ))}
            </div>
            <small className="muted">勾选状态只保留到关闭本窗口，可导出为本机文本。</small>
          </>
        )}
      </div>
    </Modal>
  )
}
