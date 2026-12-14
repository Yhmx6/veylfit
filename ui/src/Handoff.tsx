import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ImagePlus,
  Layers,
  FolderOpen,
  Download,
  CheckCircle2,
  UserRound,
  BookOpen,
  Building2,
  Trees,
  Store,
  Coffee,
  Camera,
  Pencil,
  Image as Photo,
  Copy,
} from 'lucide-react'
import type { Config, Handoff, Person, View } from './types'
import {
  Art,
  CopyButton,
  Hint,
  InlineIssue,
  InputField,
  Modal,
  Segmented,
  SelectField,
  TextField,
  Toggle,
  useTask,
} from './shared'
import { QuickPhoto } from './QuickPhoto'
import { WearingOptions } from './Board'
import { call, serial, dayString, usefulName, message, cnDate } from './bridge'
import { useStudio } from './state'
import { Paper } from './Paper'
import { AdviceControl } from './Advice'
import { slotName } from './model'

const sceneIcons = {
  keep: Photo,
  studio: Camera,
  street: Building2,
  cafe: Coffee,
  park: Trees,
  office: Store,
  bookshop: BookOpen,
  custom: Pencil,
}
function defaults(person: Person, previous?: Config | null): Config {
  const quick = !!person.quick
  const views = Object.keys(person.views) as View[]
  const source = quick && (!views.length || previous?.source === 'photo') ? 'photo' : 'profile'
  const angle =
    source === 'photo'
      ? 'photo'
      : previous && views.includes(previous.angle)
        ? previous.angle
        : views[0] || 'front'
  return {
    mode: 'faithful',
    goal: 'natural',
    detail: '',
    fit: 'regular',
    scene: 'keep',
    place: '',
    mood: 'neutral',
    pose: 'still',
    prop: 'none',
    weather: '',
    extra: '',
    includeDetails: true,
    ...previous,
    color: 'preserve',
    advice: undefined,
    includeFace: false,
    source,
    angle,
  }
}

export function HandoffDialog({
  config,
  reference,
  sceneFirst = false,
}: {
  config?: Config
  reference?: View
  sceneFirst?: boolean
}) {
  const s = useStudio()
  const [step, goto] = useState(sceneFirst ? 1 : 0)
  const [entry, setEntry] = useState(false)
  const [cfg, configure] = useState<Config>(() => {
    const first = defaults(s.person, config ?? s.config)
    if (reference) {
      first.source = reference === 'photo' ? 'photo' : 'profile'
      first.angle = reference
    }
    return first
  })
  const [wear, dress] = useState(s.look.wear)
  const [preview, load] = useState<Handoff | null>(null)
  const [ack, accept] = useState(false)
  const [waiting, pending] = useState(false)
  const [newAttempt, allowAttempt] = useState(false)
  const [format, setFormat] = useState<'zip' | 'folder'>('zip')
  const [large, enlarge] = useState<{ key: string; space: 'person' | 'closet'; title: string } | null>(null)
  const task = useTask()
  const choices = s.choices,
    p = s.person
  const canPhoto = !!p.quick
  const canProfile = p.status === 'ready' && Object.keys(p.views).length > 0
  const angles = Object.fromEntries(
    Object.keys(p.views).map((k) => [k, choices.angles[k as View]]),
  ) as Record<View, string>
  const image = cfg.source === 'photo' ? p.quick?.asset : p.views[cfg.angle]
  const canFace = cfg.source === 'profile' && p.refs[cfg.angle === 'front' ? 'face_front' : 'face_side']
  const details = s.look.items.reduce((a, t) => a + t.piece.details.length, 0)
  const look = useMemo(() => ({ ...s.look, wear }), [s.look, wear])
  const title = usefulName(look.name)
  const patch = (delta: Partial<Config>) => {
    const reset =
      !!cfg.advice &&
      Object.keys(delta).some((k) =>
        [
          'source',
          'mode',
          'angle',
          'color',
          'goal',
          'detail',
          'scene',
          'place',
          'pose',
          'weather',
        ].includes(k),
      )
    if (reset) s.announce('试穿条件已改变，之前的文字建议不再沿用。', 'info')
    configure((old) => ({ ...old, ...(reset ? { advice: undefined, fit: 'regular' } : {}), ...delta }))
    task.setError('')
    accept(false)
  }
  const remember = () => {
    s.setConfig({ ...cfg, includeFace: false })
    if (wear !== s.look.wear) s.patch({ wear })
  }
  function close() {
    if (task.running) return
    remember()
    s.show(null)
  }
  const next = () => {
    if (!image || entry) {
      task.setError('请先确认本次使用的人物图。')
      return
    }
    if (step === 1) {
      if (cfg.scene === 'custom' && !cfg.place.trim()) {
        task.setError('请写下这次想看的场景。')
        return
      }
      if (cfg.goal === 'custom' && !cfg.detail.trim()) {
        task.setError('请填写这次想看的效果。')
        return
      }
    }
    task.setError('')
    goto(step + 1)
    accept(false)
  }
  useEffect(() => {
    if (step !== 2) return
    let active = true
    pending(true)
    load(null)
    accept(false)
    allowAttempt(false)
    void call<Handoff>('handoff.preview', { look, config: cfg, epoch: p.epoch })
      .then((result) => {
        if (active) load(result)
      })
      .catch((e) => {
        if (active) task.setError(message(e))
      })
      .finally(() => {
        if (active) pending(false)
      })
    return () => {
      active = false
    }
  }, [look, cfg, p.epoch, step])
  async function save() {
    if (!preview || !ack) throw new Error('请先核对将要导出的参考内容。')
    const name = '映衣间-' + title + '-' + choices.scenes[cfg.scene].label + '-' + dayString()
    const ctx = await s.personCall(
      format === 'folder' ? 'handoff.folder' : 'handoff.export',
      { look, config: cfg, ticket: preview.ticket },
      name,
    )
    if (ctx?.value) {
      remember()
      s.toJob(ctx.value)
      s.announce(
        format === 'zip'
          ? '试穿包已经保存。生成后回到这条记录，导入结果。'
          : '已创建图片文件夹，可在这条记录中打开。',
      )
    }
  }
  const chooseScene = (key: string) => {
    const scene = choices.scenes[key]
    patch({
      scene: key,
      pose: scene.pose,
      mood: scene.mood,
      prop: 'none',
      place: key === 'custom' ? cfg.place : '',
    })
  }
  const nameLabel = cfg.source === 'photo' ? '单张全身照' : p.alias || p.baseline || '确认的人物'
  const prior =
    preview?.previous.find((t) => t.accepted) ??
    preview?.previous.find((t) => t.count) ??
    preview?.previous[0]
  return (
    <Modal
      title="准备试穿"
      subtitle={title + ' · ' + look.items.length + ' 件 · 导出素材后自行选择生图工具'}
      layout="wide"
      className="handoff"
      onClose={close}
      footer={
        <>
          {step > 0 ? (
            <button
              className="button quiet left"
              disabled={task.running}
              onClick={() => {
                task.setError('')
                goto(step - 1)
              }}
            >
              <ArrowLeft />
              上一步
            </button>
          ) : (
            <button className="button quiet left" onClick={close}>
              返回搭配台
            </button>
          )}
          {step === 0 && image && !entry && (
            <button
              className="button"
              onClick={() => {
                remember()
                s.show({ kind: 'photoBoard', reference: cfg.angle })
              }}
            >
              <UserRound />
              先在照片上比色
            </button>
          )}
          {step === 2 ? (
            <>
              <CopyButton className="button" text={preview?.prompt || ''}>
                <Copy />
                复制试穿要求
              </CopyButton>
              {prior && !newAttempt ? (
                <button
                  className="button primary"
                  onClick={() => {
                    remember()
                    s.toJob(prior.id)
                  }}
                >
                  {prior.count ? '打开已有结果' : '回到原任务'}
                  <ArrowRight />
                </button>
              ) : (
                <button
                  className="button primary"
                  onClick={() => task.work(save)}
                  disabled={!ack || task.running || !preview || waiting}
                >
                  <Download />
                  {task.running ? '请稍候…' : format === 'folder' ? '导出到文件夹' : '导出试穿包'}
                </button>
              )}
            </>
          ) : (
            <button className="button primary" disabled={step === 0 && (!image || entry)} onClick={next}>
              {step === 0 ? '选择穿法与场景' : '核对导出内容'}
              <ArrowRight />
            </button>
          )}
        </>
      }
    >
      <div className="flow-steps" aria-label="试穿步骤">
        {['人物与衣物', '穿法与场景', '核对并导出'].map((title, i) => (
          <button
            key={title}
            type="button"
            disabled={i > step || task.running}
            onClick={() => {
              task.setError('')
              goto(i)
            }}
            aria-current={i === step ? 'step' : undefined}
          >
            <span>{i < step ? <Check size={15} /> : i + 1}</span>
            {title}
          </button>
        ))}
      </div>
      <InlineIssue>{task.error}</InlineIssue>
      {step === 0 && ((!canProfile && !canPhoto) || entry) ? (
        <div className="stack onboarding-photo">
          <QuickPhoto
            compact
            onDone={() => {
              patch({ source: 'photo', angle: 'photo', includeFace: false })
              setEntry(false)
            }}
          />
          <div className="handoff-access row wrap">
            <span className="left">当前搭配已保留</span>
            {(canPhoto || canProfile) && (
              <button className="text-action" onClick={() => setEntry(false)}>
                沿用现有人物
              </button>
            )}
            {p.shortcut && !p.shortcut.active && (
              <button
                className="button"
                onClick={() =>
                  s.run(async () => {
                    remember()
                    await s.openPerson(false, 'handoff', true)
                  })
                }
              >
                <FolderOpen />
                <span className="clip">常用 · {p.shortcut.filename}</span>
              </button>
            )}
            <button
              className="button"
              onClick={() =>
                s.run(async () => {
                  remember()
                  await s.openPerson(false, 'handoff')
                })
              }
            >
              <FolderOpen />
              打开人物档案
            </button>
            <button
              className="button"
              onClick={() => {
                remember()
                s.needPerson('overview')
              }}
            >
              <UserRound />
              查看完整建档
            </button>
          </div>
        </div>
      ) : step === 0 ? (
        <div className="handoff-main">
          <div className="handoff-pair">
            <button
              className="person-still"
              onClick={() => image && enlarge({ key: image, space: 'person', title: nameLabel })}
              title="放大本次人物"
            >
              <Art idKey={image} space="person" size={960} alt={nameLabel} />
              <span>{choices.angles[cfg.angle]}</span>
            </button>
            <Paper look={look} size={640} />
          </div>
          <div className="stack">
            <div className="row between">
              <h3>本次人物</h3>
              <button className="text-action" onClick={() => setEntry(true)}>
                <ImagePlus size={16} />
                换一张
              </button>
            </div>
            {canPhoto && canProfile ? (
              <Segmented
                label="人物来源"
                items={{ profile: '已校准人物', photo: '单张参考' }}
                value={cfg.source}
                onChange={(source) =>
                  patch({ source, angle: source === 'photo' ? 'photo' : 'front', includeFace: false })
                }
              />
            ) : (
              <div className="row state-line">
                <CheckCircle2 size={17} />
                {nameLabel}
              </div>
            )}
            {cfg.source === 'profile' && (
              <SelectField
                title="人物角度"
                value={cfg.angle}
                items={angles}
                onChange={(angle) => patch({ angle, includeFace: false })}
              />
            )}
            {cfg.source === 'photo' && (
              <p className="muted small-text">按照片原角度试穿，不生成其他视角。单张参考不含几何测量。</p>
            )}
            <section className="stack small-gap">
              <h3>本次用途</h3>
              <Segmented
                label="用途"
                items={{ faithful: '真实衣物试穿', styling: '搭配推荐' }}
                value={cfg.mode}
                onChange={(mode) => patch({ mode, color: 'preserve' })}
              />
              <p className="muted small-text">
                {cfg.mode === 'faithful'
                  ? '要求保留原色、图案和版型。穿着偏好只用于事后评价，导回后请逐件检查。'
                  : '按你的目标提出服装方案。仅在明确允许时建议改色，始终要求保留真实体型。'}
              </p>
            </section>
            <Hint>图片只用于外观参考。未知尺码时不能判断松紧、能否扣上或是否合身。</Hint>
          </div>
          <section className="selected-garments">
            <h3>逐件核对</h3>
            <div className="handoff-strip scroll">
              {look.items.map((r, i) => (
                <button
                  key={r.slot}
                  onClick={() => enlarge({ key: r.piece.asset, space: 'closet', title: r.piece.name })}
                >
                  <Art idKey={r.piece.asset} size={128} alt="" />
                  <div>
                    <small>
                      {serial(i + 1)}　{slotName(r.slot, look)}
                    </small>
                    <strong className="clip">{r.piece.name}</strong>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : step === 1 ? (
        <div className="handoff-options">
          <div className="stack">
            <h3>在哪里看这套衣服</h3>
            <div className="scene-grid">
              {Object.entries(sceneIcons).map(([k, Icon]) => (
                <button key={k} type="button" aria-pressed={k === cfg.scene} onClick={() => chooseScene(k)}>
                  <Icon size={22} />
                  <span>{choices.scenes[k].label}</span>
                </button>
              ))}
            </div>
            {cfg.scene === 'custom' ? (
              <TextField
                label="描述环境"
                value={cfg.place}
                onChange={(place) => patch({ place })}
                placeholder="例如，周末展馆外，有柔和侧光"
                rows={2}
                max={280}
              />
            ) : (
              <p className="small-text muted">{choices.scenes[cfg.scene].note}</p>
            )}
            {cfg.scene !== 'keep' && (
              <>
                <div className="grid-two">
                  <SelectField
                    title="动作"
                    items={choices.poses}
                    value={cfg.pose}
                    onChange={(pose) => patch({ pose })}
                  />
                  <SelectField
                    title="表情"
                    items={choices.moods}
                    value={cfg.mood}
                    onChange={(mood) => patch({ mood })}
                  />
                  <SelectField
                    title="手持道具"
                    items={choices.props}
                    value={cfg.prop}
                    onChange={(prop) => patch({ prop })}
                  />
                  <InputField
                    label="天气或温度（选填）"
                    max={50}
                    value={cfg.weather}
                    onChange={(weather) => patch({ weather })}
                    placeholder="晴，约 18 °C"
                  />
                </div>
                <small className="muted">
                  导出要求会说明视线与动作，
                  {cfg.prop === 'none' ? '并要求不额外添加手持物。' : '并注明仅使用所选道具。'}
                  导回后请核对手部和鞋包。
                </small>
              </>
            )}
            <TextField
              rows={3}
              label="本次特别留意（选填）"
              value={cfg.extra}
              max={900}
              onChange={(extra) => patch({ extra })}
              placeholder="例如，注意裤脚弧度，包放在身体一侧"
            />
          </div>
          <div className="stack handoff-wear">
            <WearingOptions
              look={look}
              set={(next) => {
                if (cfg.advice) {
                  patch({ advice: undefined, fit: 'regular' })
                  s.announce('已换穿法，之前的文字建议不再沿用。', 'info')
                }
                dress(next)
              }}
              full
            />
            <div className="grid-two">
              <SelectField
                title="想要的效果"
                value={cfg.goal}
                items={choices.goals}
                onChange={(goal) => patch({ goal })}
              />
              <SelectField
                title="松量偏好"
                value={cfg.fit}
                items={choices.fits}
                onChange={(fit) => patch({ fit })}
              />
            </div>
            <AdviceControl look={look} config={cfg} change={patch} />
            <TextField
              label={cfg.goal === 'custom' ? '具体期待' : '补充期待（选填）'}
              value={cfg.detail}
              max={500}
              onChange={(detail) => patch({ detail })}
              rows={2}
              placeholder="例如，肩袖活动自如，衣身自然垂落"
            />
            {cfg.mode === 'styling' ? (
              <Toggle
                value={cfg.color === 'recommend'}
                onChange={(v) => patch({ color: v ? 'recommend' : 'preserve' })}
              >
                允许这次推荐调整服装配色
              </Toggle>
            ) : (
              <Hint>导出要求会注明保留原色、版型和真实体型。即使选择显瘦，也要在导回后逐件核对。</Hint>
            )}
            <div className="handoff-line">
              <ShirtMini count={look.items.length} />
              <span className="clip">{title}</span>
              <small>{cfg.mode === 'faithful' ? '实物试穿' : '方案预览'}</small>
            </div>
          </div>
        </div>
      ) : (
        <div className="review-package">
          <div className="stack">
            {prior && (
              <div className="match-previous">
                <div className="row">
                  {prior.asset && <Art idKey={prior.asset} space="person" size={128} alt="上次的结果" />}
                  <div className="grow">
                    <h3>{prior.count ? '有相同要求的试穿结果' : '这份试穿要求已经导出过'}</h3>
                    <p>
                      {cnDate(prior.created)} · {prior.name} ·{' '}
                      {prior.count
                        ? prior.count + ' 张' + (prior.accepted ? '，含已接受版本' : '，待查看')
                        : '还未导回'}
                    </p>
                    <button
                      className="text-action"
                      onClick={() => {
                        remember()
                        s.toJob(prior.id)
                      }}
                    >
                      {prior.count ? '先看已有结果' : '回到原任务导入结果'}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
                <Toggle value={newAttempt} onChange={allowAttempt}>
                  仍然创建新任务，保留原记录
                </Toggle>
              </div>
            )}
            <h3>准备交出的图片 {preview && '· ' + preview.files.length + ' 张'}</h3>
            <div className="export-options">
              {details > 0 && (
                <Toggle value={cfg.includeDetails} onChange={(includeDetails) => patch({ includeDetails })}>
                  带上 {details} 张同件细节图
                </Toggle>
              )}
              {canFace && (
                <Toggle value={cfg.includeFace} onChange={(includeFace) => patch({ includeFace })}>
                  额外附上该角度的真实面部参考
                </Toggle>
              )}
            </div>
            {waiting ? (
              <p role="status">正在整理…</p>
            ) : (
              <div className="preview-files">
                {preview?.files.map((f) => (
                  <button
                    key={f.name}
                    aria-label={'查看' + f.title}
                    onClick={() => enlarge({ key: f.asset, space: f.space, title: f.title })}
                  >
                    <Art idKey={f.asset} space={f.space} size={320} alt="" />
                    <span className="clip">{f.title}</span>
                    <small className="clip">{f.name}</small>
                  </button>
                ))}
              </div>
            )}
            {preview && (
              <p className="muted small-text">
                另含{preview.textFiles.join('、')}。不附整份人物档案、尺寸、3D 模型或其他衣橱照片。
              </p>
            )}
            <Segmented
              label="交接方式"
              value={format}
              items={{ zip: 'ZIP 试穿包', folder: '图片文件夹' }}
              onChange={setFormat}
            />
            <small className="muted">
              {format === 'zip'
                ? '适合留存或发送整个任务，使用前先解压。'
                : '在指定位置创建独立文件夹。图片放在一起，方便全选后拖到你使用的工具。'}
            </small>
            <Hint kind="warn">
              导出内容包含人物照片和试穿要求。软件只保存到本机，是否交给外部服务由你决定。
            </Hint>
            {(!prior || newAttempt) && (
              <Toggle value={ack} onChange={accept}>
                我已核对这些图片和文字，确认导出到本机。
              </Toggle>
            )}
          </div>
          <div className="prompt-review">
            <div className="row between">
              <h3>试穿要求</h3>
              <button className="text-action" onClick={() => goto(1)}>
                返回修改
                <Pencil size={14} />
              </button>
            </div>
            <pre className="scroll">{preview?.prompt || '请稍候…'}</pre>
          </div>
        </div>
      )}
      {large && (
        <Modal layout="lightbox" className="solo-image" title={large.title} onClose={() => enlarge(null)}>
          <Art space={large.space} idKey={large.key} alt={large.title} size={1600} />
        </Modal>
      )}
    </Modal>
  )
}
function ShirtMini({ count }: { count: number }) {
  return (
    <span className="row tight">
      <Layers size={15} />
      {count} 件
    </span>
  )
}
