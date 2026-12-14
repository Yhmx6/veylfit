import { useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowLeftRight,
  Download,
  FileText,
  FolderOpen,
  Heart,
  History as Clock,
  ImagePlus,
  Maximize2,
  RotateCcw,
  Save,
  SplitSquareHorizontal,
  Trash2,
  Layers,
  ArrowLeft,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { Job, Result, Review } from './types'
import {
  Art,
  CopyButton,
  DropArea,
  Empty,
  Favorite,
  Hint,
  IconButton,
  InlineIssue,
  Modal,
  SearchBox,
  Segmented,
  SelectField,
  TextField,
  Toggle,
  UploadButton,
  useTask,
} from './shared'
import { call, cnDate, readPhoto, serial, message } from './bridge'
import { Copy } from 'lucide-react'
import { useStudio } from './state'
import { clamp } from './model'

type Status = 'waiting' | 'pending' | 'accepted' | 'issues'
const labels: Record<Status, string> = {
  waiting: '等待导回',
  pending: '待核对',
  accepted: '已接受',
  issues: '有问题',
}
const reviews = { pending: '待核对', pass: '通过', issue: '有问题' }
export function status(job: Job): Status {
  if (!job.results.length) return 'waiting'
  if (job.results.some((r) => r.status === 'pending')) return 'pending'
  if (job.results.some((r) => r.status === 'accepted')) return 'accepted'
  return 'issues'
}
function StatusLabel({ code }: { code: Status }) {
  return (
    <span className={'review-state ' + code}>
      <i />
      {labels[code]}
    </span>
  )
}
function JobSummary({ job: j, active }: { job: Job; active: boolean }) {
  const s = useStudio()
  const last = j.results.at(-1)
  return (
    <button type="button" aria-pressed={active} className="job-summary" onClick={() => s.toJob(j.id)}>
      <Art idKey={last?.asset || j.items[0].asset} space="person" size={128} alt="" />
      <span className="summary-text">
        <strong className="clip">{j.name}</strong>
        <span className="clip">
          {j.settings ? s.choices.scenes[j.settings.scene]?.label : '旧版单件'} ·{' '}
          {s.choices.angles[j.angle]} · {j.items.length} 件
        </span>
        <span className="row between">
          <StatusLabel code={status(j)} />
          <span>
            {j.favorite ? (
              <Heart size={14} fill="currentColor" />
            ) : (
              j.created.slice(5, 10).replace('-', ' / ')
            )}
          </span>
        </span>
      </span>
    </button>
  )
}

export function History() {
  const s = useStudio()
  const [filter, set] = useState('all'),
    [text, query] = useState('')
  const shown = s.jobs.filter(
    (j) =>
      (filter === 'all' ||
        (filter === 'fav' ? j.favorite || j.results.some((r) => r.favorite) : filter === status(j))) &&
      [
        j.name,
        j.id,
        j.settings ? s.choices.scenes[j.settings.scene]?.label : '',
        ...j.items.map((t) => t.name),
        ...j.results.map((r) => r.note),
      ]
        .join(' ')
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  )
  const current = shown.find((j) => j.id === s.currentJob?.id) ?? shown[0]
  return (
    <main className="history-page" id="view">
      <aside className="job-rail">
        <header className="stack small-gap">
          <div className="row between">
            <h1>
              试穿记录 <small>{s.jobs.length} 次</small>
            </h1>
            <IconButton label="打开人物档案" onClick={() => s.run(() => s.openPerson(false, 'history'))}>
              <FolderOpen />
            </IconButton>
          </div>
          <SearchBox value={text} onChange={query} placeholder="按搭配、衣物、备注查找" />
          <SelectField
            hiddenTitle
            title="试穿状态"
            value={filter}
            items={{
              all: '全部记录',
              waiting: '等待导回',
              pending: '待核对',
              accepted: '已接受',
              issues: '有问题',
              fav: '已收藏',
            }}
            onChange={set}
          />
        </header>
        <div className="scroll job-list">
          {shown.map((j) => (
            <JobSummary key={j.id} job={j} active={current?.id === j.id} />
          ))}
          {!shown.length && (
            <p className="muted small-text">
              {s.jobs.length
                ? '没有匹配的记录。'
                : '这个人物还没有试穿记录。导出试穿包后，会在这里留下一条记录。'}
            </p>
          )}
        </div>
        <div className="archive-hint">
          <small>
            {s.person.dirty
              ? '人物或试穿记录尚未保存到档案。'
              : s.person.filename || '试穿记录跟随人物档案。'}
          </small>
          <button
            className={'button full ' + (s.person.dirty ? 'primary' : '')}
            onClick={() => s.run(() => s.persistPerson())}
          >
            <Save />
            保存人物与记录
          </button>
        </div>
      </aside>
      {current ? (
        <div className="history-scroll scroll" key={current.id}>
          <JobPage job={current} />
        </div>
      ) : (
        <Empty
          icon={Clock}
          title={s.jobs.length ? '当前筛选没有结果' : '把每次试过的搭配留在这里'}
          note={
            s.jobs.length
              ? '可以切换到全部记录，或查看其他人物的档案。'
              : '从搭配台准备一套试穿，核对素材后导出。拿到结果后，再回来对照当时的人物和衣服。'
          }
        >
          {s.jobs.length ? (
            <button
              className="button"
              onClick={() => {
                set('all')
                query('')
              }}
            >
              清除筛选
            </button>
          ) : (
            <>
              <button type="button" className="button primary" onClick={() => s.go('board')}>
                去搭配台
                <ArrowRight />
              </button>
              {s.person.shortcut && !s.person.shortcut.active && (
                <button
                  className="button"
                  onClick={() => s.run(() => s.openPerson(false, 'history', true))}
                >
                  <FolderOpen />
                  <span className="clip">常用 · {s.person.shortcut.filename}</span>
                </button>
              )}
              <button className="button" onClick={() => s.run(() => s.openPerson(false, 'history'))}>
                <FolderOpen />
                打开已有档案
              </button>
            </>
          )}
        </Empty>
      )}
    </main>
  )
}

function JobPage({ job: j }: { job: Job }) {
  const s = useStudio(),
    task = useTask()
  const [large, setLarge] = useState<{ key: string; name: string } | null>(null)
  const [text, showText] = useState(false)
  const [newResult, stage] = useState('')
  const [source, verify] = useState(false)
  const [view, setView] = useState(0)
  const result = j.results.find((r) => r.id === s.resultId) ?? j.results.at(-1)
  const scene = j.settings ? s.choices.scenes[j.settings.scene]?.label : '旧版单件'
  const angle = s.choices.angles[j.angle] || '原角度'
  function viewImage(key: string, name: string) {
    setLarge({ key, name })
  }
  async function pick(files: File[]) {
    if (files.length !== 1) throw new Error('请一次选择一张结果，核对后可再添加下一张。')
    stage(await readPhoto(files[0]))
    verify(false)
  }
  async function attach() {
    if (!source) return
    const ctx = await s.personCall('result.add', { data: newResult, jobId: j.id, confirm: true })
    if (ctx?.value) {
      stage('')
      s.setResultId(ctx.value)
      s.announce('已导入本次结果，请逐项检查。')
    }
  }
  async function remove(r?: Result) {
    if (
      !(await s.confirm(
        r ? '移除当前结果？' : '移除整条试穿记录？',
        r
          ? '这张试穿图和对应的核对备注将从当前档案移除。'
          : '将一并移除这次的 ' +
              j.results.length +
              ' 张结果和核对备注。保存在磁盘的图片和交接包不受影响。',
        r ? '移除这张' : '移除记录',
        true,
      ))
    )
      return
    await s.personCall(r ? 'result.remove' : 'job.remove', { jobId: j.id, resultId: r?.id, confirm: true })
    s.setResultId(null)
    s.announce('已从当前项目移除，请保存档案。')
  }
  const current = j.items[view] || j.items[0]
  const open = (
    <UploadButton
      onPick={(files) => task.work(() => pick(files))}
      className="button primary"
      disabled={task.running}
    >
      <ImagePlus />
      {result ? '再导入一张' : '导入试穿结果'}
    </UploadButton>
  )
  return (
    <div className="job">
      <header className="job-top">
        <div className="grow">
          <div className="row wrap">
            <h2 className="clip">{j.name}</h2>
            <Favorite
              active={j.favorite}
              toggle={() =>
                task.work(() => s.personCall('job.favorite', { jobId: j.id, value: !j.favorite }))
              }
            />
            <StatusLabel code={status(j)} />
          </div>
          <p>
            {cnDate(j.created, true)}　·　{scene}　·　{angle}　·　
            {j.mode === 'styling' ? '搭配推荐' : j.mode === 'faithful' ? '真实衣物试穿' : '旧版未分类'}　·　
            {j.id.slice(0, 8)}
          </p>
        </div>
        <div className="row wrap">
          <button className="button" onClick={() => task.work(() => s.reuse(j))}>
            <RotateCcw />
            再搭一次
          </button>
          {j.studio && (
            <button className="button" onClick={() => task.work(() => s.reuse(j, true))}>
              <Layers />
              换个场景
            </button>
          )}
          {open}
        </div>
      </header>
      <InlineIssue>{task.error}</InlineIssue>
      <div className="job-actions row wrap">
        <button className="text-action" onClick={() => showText(true)}>
          <FileText size={16} />
          查看当时要求
        </button>
        {j.studio && (
          <button
            className="text-action quiet"
            onClick={() =>
              task.work(async () => {
                if (
                  !(await s.confirm(
                    '再导出同一份素材？',
                    '会保留当时的图片、文字与任务编号，不增加试穿记录。请先确认需要导出到本机。',
                    '导出原包',
                  ))
                )
                  return
                if (
                  await call(
                    'handoff.copy',
                    { jobId: j.id, epoch: s.person.epoch },
                    j.name + '-' + j.id.slice(0, 8),
                  )
                )
                  s.announce('原试穿包已保存。')
              })
            }
          >
            <Download size={16} />
            再导出原包
          </button>
        )}
        <span className="right small-text muted clip">
          {j.personLabel}
          {j.profileRevision ? ' · 档案第 ' + j.profileRevision + ' 版' : ''}
        </span>
        <IconButton label="移除本次试穿记录" onClick={() => task.work(() => remove())}>
          <Trash2 size={16} />
        </IconButton>
      </div>
      {!result && (
        <div className="handoff-next">
          <div className="stack tiny-gap grow">
            <strong>{j.hasFolder ? '图片已单独放在一起' : '试穿素材已准备好'}</strong>
            <p>
              {j.hasFolder ? '打开文件夹后可全选里面的图片。' : '可先解压已有 ZIP，或将图片单独导出。'}
              复制要求后，自行选择工具生图，回来导入结果。
            </p>
          </div>
          <div className="row wrap">
            {j.studio &&
              (j.hasFolder ? (
                <button
                  className="button small"
                  onClick={() =>
                    task.work(() => call('handoff.show', { epoch: s.person.epoch, jobId: j.id }))
                  }
                >
                  <FolderOpen />
                  打开图片文件夹
                </button>
              ) : (
                <button
                  className="button small"
                  onClick={() =>
                    task.work(async () => {
                      if (
                        await s.confirm(
                          '导出为独立文件夹？',
                          '含本次 ' +
                            j.files.length +
                            ' 张参考图片与要求，包含人物照片。请选择一个私人位置。',
                          '选择文件夹',
                        )
                      ) {
                        const ctx = await s.personCall('handoff.folderCopy', { jobId: j.id })
                        if (ctx) s.announce('已导出到独立文件夹，任务不会重复创建。')
                      }
                    })
                  }
                >
                  <FolderOpen />
                  单独导出图片
                </button>
              ))}
            <CopyButton text={j.prompt} className="button small">
              <Copy />
              复制试穿要求
            </CopyButton>
          </div>
        </div>
      )}
      <div className="history-gallery">
        <div className="history-view">
          <div className="row between">
            <strong>当时的人物</strong>
            <small>{angle}</small>
          </div>
          <button className="gallery-image" onClick={() => viewImage(j.person, '当时的人物')}>
            <Art space="person" size={640} idKey={j.person} alt="人物底图" />
            <Maximize2 size={16} />
          </button>
        </div>
        <div className="history-view">
          <div className="row between">
            <strong>衣物清单</strong>
            <small>
              {view + 1} / {j.items.length}
            </small>
          </div>
          <button className="gallery-image garment" onClick={() => viewImage(current.asset, current.name)}>
            <Art space="person" size={640} idKey={current.asset} alt={current.name} />
            <span className="garment-caption clip">
              {serial(view + 1)} · {current.name}
            </span>
            <Maximize2 size={16} />
          </button>
        </div>
        <DropArea className="history-view" onFiles={(files) => task.work(() => pick(files))}>
          <div className="row between">
            <strong>试穿结果</strong>
            <small>{result ? j.results.indexOf(result) + 1 + ' / ' + j.results.length : '待导回'}</small>
          </div>
          {result ? (
            <button className="gallery-image" onClick={() => viewImage(result.asset, '试穿结果')}>
              <Art space="person" size={640} idKey={result.asset} alt="试穿结果" />
              <Maximize2 size={16} />
            </button>
          ) : (
            <UploadButton
              className="gallery-image no-result"
              onPick={(files) => task.work(() => pick(files))}
            >
              <ImagePlus size={29} />
              <strong>导入这次的生成图</strong>
              <small>点击选择，或拖入一张结果</small>
            </UploadButton>
          )}
        </DropArea>
      </div>
      <div className="history-strips">
        <div className="scroll strip">
          {j.items.map((piece, i) => (
            <button
              key={i}
              aria-label={'查看第 ' + (i + 1) + ' 件 ' + piece.name}
              aria-pressed={view === i}
              className="strip-item"
              onClick={() => setView(i)}
            >
              <Art space="person" size={128} idKey={piece.asset} alt={piece.name} />
            </button>
          ))}
          {current.details.map((key, i) => (
            <button
              key={key}
              className="strip-item"
              onClick={() => viewImage(key, current.name + ' · 细节 ' + (i + 1))}
            >
              <Art space="person" size={128} idKey={key} alt="细节" />
              <span>细节</span>
            </button>
          ))}
        </div>
        <div className="scroll strip result-strip">
          {j.results.map((r, i) => (
            <button
              key={r.id}
              title={'结果 ' + (i + 1)}
              aria-label={'查看版本 ' + (i + 1)}
              className="strip-item"
              aria-pressed={r.id === result?.id}
              onClick={() => s.setResultId(r.id)}
            >
              <Art idKey={r.asset} space="person" size={128} alt={'结果 ' + (i + 1)} />
              {r.favorite && <Heart size={12} fill="currentColor" />}
            </button>
          ))}
        </div>
      </div>
      {current.note && (
        <p className="garment-hint">
          <strong>{current.name}</strong>　{current.note}
        </p>
      )}
      {result && (
        <>
          <div className="row wrap inspect-tools">
            <StatusLabel code={result.status} />
            <Favorite
              active={result.favorite}
              what="这张结果"
              toggle={() =>
                task.work(() =>
                  s.personCall('result.favorite', {
                    jobId: j.id,
                    resultId: result.id,
                    value: !result.favorite,
                  }),
                )
              }
            />
            <button
              className="button small"
              onClick={() => s.show({ kind: 'beforeAfter', job: j, result })}
            >
              <SplitSquareHorizontal />
              对照原图
            </button>
            {s.jobs.reduce((a, b) => a + b.results.length, 0) > 1 && (
              <button
                className="button small"
                onClick={() => s.show({ kind: 'jobCompare', job: j, result })}
              >
                <Layers />
                比较两版
              </button>
            )}
            <button
              className="text-action quiet right"
              onClick={() =>
                task.work(async () => {
                  if (
                    await call(
                      'result.save',
                      { jobId: j.id, resultId: result.id, epoch: s.person.epoch },
                      j.name + '-试穿-' + result.id.slice(0, 6),
                    )
                  )
                    s.announce('结果图片已保存。')
                })
              }
            >
              <Download size={16} />
              另存图片
            </button>
            <IconButton label="删除这张结果" onClick={() => task.work(() => remove(result))}>
              <Trash2 />
            </IconButton>
          </div>
          <ReviewPanel key={result.id} job={j} result={result} inspect={setView} />
        </>
      )}
      {text && (
        <Modal
          title="当时的试穿要求"
          onClose={() => showText(false)}
          subtitle={'任务 ' + j.id.slice(0, 8) + ' · ' + j.items.length + ' 件 · ' + scene}
          className="text-modal"
          footer={
            <>
              <CopyButton text={j.prompt}>复制试穿要求</CopyButton>
              <button className="button primary" onClick={() => showText(false)}>
                完成
              </button>
            </>
          }
        >
          {j.advice && (
            <div className="advice-used">
              <strong>本次松量参考 · {s.choices.fits[j.advice.recommended]}</strong>
              <p>{j.advice.reason}</p>
              <p>{j.advice.construction}</p>
            </div>
          )}
          <pre>{j.prompt}</pre>
        </Modal>
      )}
      {large && (
        <Modal title={large.name} layout="lightbox" className="solo-image" onClose={() => setLarge(null)}>
          <Art space="person" size={1600} alt={large.name} idKey={large.key} />
        </Modal>
      )}
      {newResult && (
        <Modal
          title="导回这次的试穿图"
          onClose={() => {
            stage('')
            task.setError('')
          }}
          subtitle={j.name + ' · ' + scene + ' · ' + angle + ' · ' + j.id.slice(0, 8)}
          footer={
            <>
              <button
                className="button"
                onClick={() => {
                  stage('')
                  task.setError('')
                }}
              >
                取消
              </button>
              <button
                className="button primary"
                onClick={() => task.work(attach)}
                disabled={!source || task.running}
              >
                导入并核对
                <ArrowRight />
              </button>
            </>
          }
        >
          <div className="stack">
            <img src={newResult} className="result-new" alt="即将导入的图片" />
            <InlineIssue>{task.error}</InlineIssue>
            <Toggle value={source} onChange={verify}>
              我已核对人物、衣物、角度和场景，确认图片属于这次任务。
            </Toggle>
            <small className="muted">程序只检查重复文件，无法替你判断陌生图片的来源。</small>
          </div>
        </Modal>
      )}
    </div>
  )
}

function ReviewPanel({
  job,
  result,
  inspect,
}: {
  job: Job
  result: Result
  inspect: (index: number) => void
}) {
  const s = useStudio(),
    task = useTask()
  const [note, memo] = useState(result.note)
  const [checks, change] = useState(result.review)
  const [saved, flag] = useState(true)
  const [busy, load] = useState(false)
  const [error, fail] = useState('')
  const latest = useRef(0)
  const pending = useRef<Promise<unknown> | null>(null)
  function commit(next: Record<string, Review>, text: string) {
    const seq = ++latest.current
    fail('')
    load(true)
    flag(false)
    const save = s.personCall('result.review', {
      jobId: job.id,
      resultId: result.id,
      checks: next,
      note: text,
    })
    pending.current = save
    void save
      .then(() => {
        if (seq === latest.current) flag(true)
      })
      .catch((e) => {
        if (seq === latest.current) fail(message(e))
      })
      .finally(() => {
        if (seq === latest.current) load(false)
      })
    return save
  }
  const touch = (key: string, v: Review) => {
    const next = { ...checks, [key]: v }
    change(next)
    if (key.startsWith('item')) inspect(Number(key.slice(4)))
    void commit(next, note)
  }
  const passed = Object.values(checks).filter((x) => x === 'pass').length
  return (
    <section className="result-checks">
      <div className="row wrap between">
        <h3>
          核对这一版{' '}
          <small>
            {passed} / {Object.keys(checks).length} 通过
          </small>
        </h3>
        <span className="muted small-text">
          {busy ? '正在记入…' : saved ? '已记入当前档案，关闭前请保存' : '备注有改动'}
        </span>
      </div>
      <InlineIssue>{error || task.error}</InlineIssue>
      <div className="checks-grid">
        {Object.entries(job.checks).map(([key, name]) => {
          const index = key.startsWith('item') ? Number(key.slice(4)) : -1
          return (
            <div className="check-row" key={key}>
              {index >= 0 ? (
                <button onClick={() => inspect(index)} className="check-link" title={'查看 ' + name}>
                  <Art space="person" size={128} idKey={job.items[index].asset} alt="" />
                  <span className="clip">{name}</span>
                </button>
              ) : (
                <span>{name}</span>
              )}
              <Segmented
                items={reviews}
                value={checks[key]}
                onChange={(v) => touch(key, v)}
                label={name}
                className={'check-status ' + checks[key]}
              />
            </div>
          )
        })}
      </div>
      <div className="stack small-gap">
        <label className="field">
          <span>问题和想保留的地方</span>
          <textarea
            value={note}
            rows={2}
            maxLength={2000}
            placeholder="例如，领口格纹对了，但左侧袖口少了一粒扣子"
            onChange={(e) => {
              memo(e.target.value)
              flag(false)
            }}
            onBlur={() => {
              if (note !== result.note) void commit(checks, note)
            }}
          />
        </label>
        <div className="row wrap">
          <button
            className="button"
            onClick={() =>
              task.work(async () => {
                await commit(checks, note)
                await s.persistPerson()
              })
            }
          >
            <Save />
            保存档案与核对结果
          </button>
          {job.studio && (
            <button
              className="button primary"
              onClick={() =>
                task.work(async () => {
                  if (pending.current) await pending.current
                  s.show({ kind: 'retry', job, result: { ...result, note, review: checks } })
                })
              }
            >
              按问题重试
              <ArrowRight />
            </button>
          )}
        </div>
        <small className="muted">
          被遮挡或看不清的地方可以保留“待核对”。全部通过后，当前图片才会显示为已接受。
        </small>
      </div>
    </section>
  )
}

export function RetryDialog({ job, result }: { job: Job; result?: Result }) {
  const s = useStudio(),
    task = useTask()
  const flags = Object.entries(result?.review || {})
    .filter(([, v]) => v === 'issue')
    .map(([k]) => job.checks[k])
  const [text, revise] = useState(
    [flags.length ? '需修正的部分包括' + flags.join('、') + '。' : '', result?.note || '']
      .filter(Boolean)
      .join('\n')
      .slice(0, 1600),
  )
  const [ready, setReady] = useState<{ prompt: string; ticket: string } | null>(null)
  const [ack, accept] = useState(false)
  const send = async () => {
    if (!ready) {
      setReady(await call('handoff.revision', { jobId: job.id, correction: text, epoch: s.person.epoch }))
      return
    }
    const ctx = await s.personCall(
      'handoff.retry',
      { jobId: job.id, correction: text, ticket: ready.ticket },
      job.name + '-重试',
    )
    if (ctx?.value) {
      s.toJob(ctx.value)
      s.announce('重试包已导出，原任务仍保留。')
    }
  }
  return (
    <Modal
      title="从原参考重新试穿"
      subtitle={job.name + ' · ' + job.items.length + ' 件 · 取自 ' + job.id.slice(0, 8)}
      className="text-modal"
      onClose={() => s.show(null)}
      footer={
        <>
          {ready && (
            <button
              className="button quiet left"
              onClick={() => {
                setReady(null)
                accept(false)
              }}
            >
              修改要求
            </button>
          )}
          <button className="button" onClick={() => s.show(null)}>
            取消
          </button>
          <button
            className="button primary"
            disabled={task.running || !text.trim() || (!!ready && !ack)}
            onClick={() => task.work(send)}
          >
            {ready ? '导出重试包' : '预览修改要求'}
            <ArrowRight />
          </button>
        </>
      }
    >
      <div className="stack">
        <InlineIssue>{task.error}</InlineIssue>
        <Hint>使用当时的人物、衣物、角度和场景，不把上次的试穿图作为新底图。</Hint>
        <div className="strip scroll retry-images">
          {[job.person, ...job.items.flatMap((i) => [i.asset, ...i.details])].map((key, i) => (
            <Art key={i} idKey={key} space="person" size={128} alt={i ? '衣物参考' : '人物参考'} />
          ))}
        </div>
        {!ready ? (
          <TextField
            label="这次只需要修正什么"
            rows={5}
            value={text}
            onChange={revise}
            max={1600}
            placeholder="例如，去掉多余的手持物，保留牛仔裤原来的水洗纹理。"
          />
        ) : (
          <>
            <pre>{ready.prompt}</pre>
            <Toggle value={ack} onChange={accept}>
              确认再次导出原任务的 {job.files.length} 张图片
              {job.files.includes('face.png') ? '，含额外原始面部参考' : ''}和更新后的要求。
            </Toggle>
          </>
        )}
      </div>
    </Modal>
  )
}

export function ResultCompare({ job, result, versions }: { job: Job; result: Result; versions: boolean }) {
  const s = useStudio()
  const all = s.jobs.flatMap((j) =>
    j.results.map((r, i) => ({
      id: r.id,
      name:
        j.name +
        ' · ' +
        (j.settings ? s.choices.scenes[j.settings.scene].label : '旧版') +
        ' · 第 ' +
        (i + 1) +
        ' 张 · ' +
        j.id.slice(0, 6),
      hash: r.asset,
    })),
  )
  const inputs = [
    { id: 'source', name: '当时的人物参考', hash: job.person },
    ...job.items.map((p, i) => ({ id: 'ref-' + i, name: p.name, hash: p.asset })),
    ...all,
  ]
  const [base, pick] = useState(versions ? all.find((r) => r.id !== result.id)?.id || 'source' : 'source')
  const [right, choose] = useState(result.id)
  const [mode, setMode] = useState<'split' | 'overlay'>('split')
  const [swap, toggle] = useState(false)
  const [location, position] = useState(50)
  const [zoom, setZoom] = useState(100)
  const [origin, pan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; initial: { x: number; y: number } } | null>(null)
  const a = inputs.find((x) => x.id === base)!
  const b = all.find((x) => x.id === right)!
  const panes = swap ? [b, a] : [a, b]
  const style = { transform: 'translate(' + origin.x + '%,' + origin.y + '%) scale(' + zoom / 100 + ')' }
  const reset = () => {
    setZoom(100)
    pan({ x: 0, y: 0 })
    position(50)
  }
  function magnify(z: number) {
    setZoom(z)
    if (z === 100) pan({ x: 0, y: 0 })
  }
  function setPosition(x: number, y: number) {
    const limit = (zoom - 100) / 2
    pan({ x: clamp(x, -limit, limit), y: clamp(y, -limit, limit) })
  }
  return (
    <Modal
      title={versions ? '比较两版结果' : '对照当时的参考'}
      layout="lightbox"
      className="result-compare"
      onClose={() => s.show(null)}
      footer={
        <>
          <Segmented
            label="图片布局"
            value={mode}
            items={{ split: '并排', overlay: '滑动对照' }}
            onChange={setMode}
          />
          <button className="button quiet" onClick={() => toggle(!swap)}>
            <ArrowLeftRight />
            交换
          </button>
          <div className="row tight right magnify">
            <IconButton
              label="缩小"
              disabled={zoom === 100}
              onClick={() => magnify(Math.max(100, zoom - 25))}
            >
              <ZoomOut />
            </IconButton>
            <input
              type="range"
              aria-label="同步缩放"
              min="100"
              max="350"
              step="5"
              value={zoom}
              onChange={(e) => magnify(+e.target.value)}
            />
            <IconButton
              label="放大"
              disabled={zoom === 350}
              onClick={() => magnify(Math.min(350, zoom + 25))}
            >
              <ZoomIn />
            </IconButton>
            <span>{zoom}%</span>
            <button className="text-action" onClick={reset}>
              复位
            </button>
          </div>
          <button className="button primary" onClick={() => s.show(null)}>
            完成
          </button>
        </>
      }
    >
      <div className="compare-selectors grid-two">
        <SelectField
          title="参照图片"
          hiddenTitle
          items={Object.fromEntries(inputs.map((v) => [v.id, v.name]))}
          value={base}
          onChange={(id) => {
            pick(id)
            reset()
          }}
        />
        <SelectField
          title="另一张试穿结果"
          hiddenTitle
          items={Object.fromEntries(all.map((v) => [v.id, v.name]))}
          value={right}
          onChange={(id) => {
            choose(id)
            reset()
          }}
        />
      </div>
      <div
        className={'image-inspect ' + mode}
        tabIndex={0}
        aria-label="同步图片检查区。可用方向键平移。"
        style={{ cursor: zoom > 100 ? 'grab' : 'default' }}
        onKeyDown={(e) => {
          const dirs: Record<string, [number, number]> = {
            ArrowLeft: [-7, 0],
            ArrowRight: [7, 0],
            ArrowUp: [0, -7],
            ArrowDown: [0, 7],
          }
          if (dirs[e.key]) {
            e.preventDefault()
            setPosition(origin.x + dirs[e.key][0], origin.y + dirs[e.key][1])
          }
        }}
        onPointerDown={(e) => {
          if (zoom <= 100) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, initial: origin }
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          setPosition(
            d.initial.x +
              ((e.clientX - d.x) / (e.currentTarget.clientWidth / (mode === 'split' ? 2 : 1))) * 100,
            d.initial.y + ((e.clientY - d.y) / e.currentTarget.clientHeight) * 100,
          )
        }}
      >
        {panes.map((r, i) => (
          <div
            key={i}
            className="inspect-pane"
            style={mode === 'overlay' && i === 1 ? { clipPath: 'inset(0 0 0 ' + location + '%)' } : {}}
          >
            <Art space="person" size={1600} idKey={r.hash} alt={r.name} style={style} />
          </div>
        ))}
        {mode === 'overlay' && <span className="inspect-line" style={{ left: location + '%' }} />}
        <span className="inspect-legend clip">{panes[0].name}</span>
        <span className="inspect-legend end clip">{panes[1].name}</span>
      </div>
      {mode === 'overlay' && (
        <input
          type="range"
          aria-label="图片分界位置"
          min="0"
          max="100"
          value={location}
          onChange={(e) => position(+e.target.value)}
        />
      )}
      {zoom > 100 ? (
        <div className="row center compact-move">
          <span>平移</span>
          <IconButton label="对照向左" onClick={() => setPosition(origin.x - 8, origin.y)}>
            <ArrowLeft />
          </IconButton>
          <IconButton label="对照向右" onClick={() => setPosition(origin.x + 8, origin.y)}>
            <ArrowRight />
          </IconButton>
          <IconButton label="对照向上" onClick={() => setPosition(origin.x, origin.y - 8)}>
            <ArrowLeft style={{ transform: 'rotate(90deg)' }} />
          </IconButton>
          <IconButton label="对照向下" onClick={() => setPosition(origin.x, origin.y + 8)}>
            <ArrowRight style={{ transform: 'rotate(90deg)' }} />
          </IconButton>
        </div>
      ) : (
        <p className="muted small-text">
          {a.id === b.id
            ? '已选择同一张图片，可切换另一张。'
            : '放大后可同步拖动两张图。不同姿势或比例只适合目视比较。'}
        </p>
      )}
    </Modal>
  )
}
