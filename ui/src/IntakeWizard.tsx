import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ScanLine,
  Save,
  ImagePlus,
  LoaderCircle,
  X,
  RefreshCcw,
  Camera,
} from 'lucide-react'
import { call, readPhoto } from './bridge'
import type { Intake, Markers, Photos, Role, Source } from './types'
import {
  Art,
  DropArea,
  Hint,
  IconButton,
  InlineIssue,
  InputField,
  Segmented,
  Toggle,
  UploadButton,
  useTask,
} from './shared'
import { useStudio } from './state'
import { MarkerEditor } from './MarkerEditor'

export const measurements = [
  { key: 'chest', title: '胸围', hint: '胸部较丰满处水平一周。', range: '65–165' },
  { key: 'waist', title: '自然腰围', hint: '肋骨和骨盆之间的自然腰部，不用裤腰代替。', range: '50–165' },
  { key: 'abdomen', title: '肚脐水平腹围', hint: '软尺水平经过肚脐，不收腹。', range: '55–175' },
  { key: 'hips', title: '臀围', hint: '臀部最丰满的位置水平一周。', range: '65–170' },
  { key: 'shoulder_width', title: '肩宽', hint: '两侧肩峰之间的直线距离，不量衣服肩缝。', range: '30–60' },
  { key: 'inseam', title: '腿内长', hint: '站立时裆点到地面的垂直高度，不是裤内缝。', range: '55–110' },
]
const regions = [
  {
    name: '整体体型',
    key: 'family',
    choices: ['偏胖', '正常', '偏瘦'],
    explain: '看整体轮廓，选和自己最接近的一类。',
  },
  {
    name: '手臂',
    key: 'arms',
    choices: ['较纤细', '圆润饱满', '上臂较厚实'],
    explain: '双臂自然下垂，主要看上臂的粗细和外形。',
  },
  {
    name: '胸腹',
    key: 'torso',
    choices: ['腰腹较平缓', '腹部向前', '胸背较宽厚'],
    explain: '自然呼吸，不要刻意收腹。看腰腹、胸部和背部的轮廓。',
  },
  {
    name: '臀腿',
    key: 'legs',
    choices: ['臀腿较纤细', '臀部较突出', '大腿较厚实'],
    explain: '选择臀部和大腿连在一起时更接近你的轮廓。',
  },
  {
    name: '肩颈',
    key: 'neck',
    choices: ['颈部较长细', '中间形态', '颈部较短厚'],
    explain: '双肩放松，观察肩部与颈部连接处的外形。',
  },
] as const
const families = ['heavy', 'normal', 'lean']
const groups = [
  ['基本资料', 0],
  ['手绘选择', 1],
  ['补充尺寸', 6],
  ['正侧照片', 7],
  ['本轮结果', 8],
] as const
function stepGroup(i: number) {
  return i === 0 ? 0 : i <= 5 ? 1 : i - 4
}
function sameInput(a: Intake, b: Intake) {
  return JSON.stringify({ ...a, step: 0 }) === JSON.stringify({ ...b, step: 0 })
}

export function IntakeWizard() {
  const s = useStudio(),
    p = s.person,
    task = useTask()
  const [form, change] = useState<Intake>(p.input)
  const [photos, put] = useState<Photos>(p.photos)
  const [staging, stage] = useState<string[]>([])
  const [step, setStep] = useState(p.input.step || 0)
  const [selected, select] = useState<number | null>(null)
  const [markers, review] = useState<Markers | null>(null)
  const [reportValid, ready] = useState(p.model)
  const timer = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [fieldError, highlight] = useState('')
  const [processing, setProcess] = useState('')
  const current = step > 0 && step < 6 ? regions[step - 1] : null
  const confirm = async () => {
    if (
      (p.status === 'ready' || p.approved) &&
      (!sameInput(p.input, form) || JSON.stringify(photos) !== JSON.stringify(p.photos))
    ) {
      return await s.confirm(
        '人物输入有变化',
        '更新后需要重新确认体型与面部。既有试穿、衣橱和单张参考仍保留。',
        '更新人物',
      )
    }
    return true
  }
  function set(props: Partial<Intake>) {
    change((x) => ({ ...x, ...props }))
    s.setProtectForm(true)
    ready(false)
    task.setError('')
    highlight('')
  }
  const basic = (key: keyof Intake['basic'], value: string) => {
    set({ basic: { ...form.basic, [key]: value }, ...(key === 'height_cm' ? { photo_fit: null } : {}) })
  }
  const resetTimer = () => {
    if (timer.current != null) window.clearTimeout(timer.current)
    timer.current = null
  }
  function next(n: number) {
    resetTimer()
    select(null)
    setStep(Math.min(8, Math.max(0, n)))
    task.setError('')
    highlight('')
    if (scroller.current) scroller.current.scrollTop = 0
  }
  function choose(i: number) {
    if (!current || timer.current !== null) return
    const f = familyOf(i)
    const choices =
      current.key === 'family'
        ? form.choices.family === f
          ? form.choices
          : { family: f }
        : { ...form.choices, [current.key]: i }
    set({ choices })
    select(i)
    const ms = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 235
    timer.current = window.setTimeout(() => next(step + 1), ms)
  }
  function familyOf(i: number) {
    return families[i]
  }
  async function save(compute = false, cal: Markers | null = form.photo_fit, persist = false) {
    if (task.running) return
    if (!(await confirm())) return
    const body = { ...form, photo_fit: cal, step: compute ? 8 : step }
    setProcess(compute ? '正在本机检查照片与体型…' : '正在保存建档…')
    try {
      const ctx = await s.personCall(compute ? 'intake.process' : 'intake.save', { input: body, photos })
      if (!ctx) return
      change(ctx.person.input)
      put(ctx.person.photos)
      stage([])
      s.setProtectForm(false)
      ready(ctx.person.model)
      if (compute) {
        review(null)
        next(8)
        s.announce('本机处理完成，请检查照片标记和填写的尺寸。')
      }
      if (persist) await s.persistPerson()
    } finally {
      setProcess('')
    }
  }
  async function checkNext() {
    if (step === 0) {
      const b = form.basic
      const error = !b.gender
        ? 'gender'
        : !b.height_cm.trim() || !Number.isFinite(+b.height_cm) || +b.height_cm < 150 || +b.height_cm > 205
          ? 'height_cm'
          : !b.weight_kg.trim() || !Number.isFinite(+b.weight_kg) || +b.weight_kg < 40 || +b.weight_kg > 150
            ? 'weight_kg'
            : !b.age_years.trim() ||
                !Number.isInteger(+b.age_years) ||
                +b.age_years < 1 ||
                +b.age_years > 120
              ? 'age_years'
              : ''
      if (error) {
        highlight(error)
        throw new Error(
          {
            gender: '请选择本次建档使用的性别。',
            height_cm: '身高请填 150 至 205 厘米。',
            weight_kg: '体重请填 40 至 150 千克。',
            age_years: '年龄请填 1 至 120 的整数。',
          }[error],
        )
      }
      await call('intake.validate', { input: form })
      if (b.gender !== 'male' || +b.age_years < 18)
        throw new Error('目前精细体型路径适用于成年男性。你仍可保留草稿，成人也可以使用单张照片。')
      next(1)
    } else if (step === 6) {
      for (const field of measurements) {
        const v = form.measurements[field.key]
        if (v == null || String(v).trim() === '') continue
        const [low, hi] = field.range.split('–').map(Number)
        if (!Number.isFinite(+v) || +v < low || +v > hi) {
          highlight(field.key)
          throw new Error(field.title + '的拟合范围为 ' + field.range + ' cm。可复测或先留空。')
        }
      }
      await call('intake.validate', { input: form, measures: true })
      next(7)
    } else if (step === 7) await save(true)
    else if (step === 8) {
      if (!reportValid) await save(true)
      else s.setPersonTab('refs')
    }
  }
  async function file(role: Role, f: File[]) {
    if (f.length !== 1) throw new Error('这里需要一张照片。正面和侧面请分别添加。')
    const keep = Object.keys(photos)
      .filter((k) => k !== role)
      .map((k) => photos[k as Role]!)
    const selected = await call<{ key: string }>('intake.photo', {
      data: await readPhoto(f[0]),
      role,
      keep,
      epoch: p.epoch,
    })
    if (keep.includes(selected.key)) throw new Error('这张照片已经使用过。请检查正面和侧面。')
    put({ ...photos, [role]: selected.key })
    stage((old) => [...old.filter((k) => keep.includes(k)), selected.key])
    set({ photos_confirmed: false, photo_fit: null })
  }
  useEffect(() => {
    const submit = () => void task.work(() => save(false, form.photo_fit, true))
    window.addEventListener('veylfit-save-form', submit)
    return () => window.removeEventListener('veylfit-save-form', submit)
  })
  useEffect(() => () => resetTimer(), [])
  const inputSource = (key: string): Source => (staging.includes(key) ? 'staging' : 'person')
  const report = p.report
  return (
    <div className="intake-section">
      <header className="intake-head">
        <div className="row between">
          <div className="row">
            <h2>体型建档</h2>
            <small className="muted">{step + 1} / 9</small>
          </div>
          <button
            className="button small"
            disabled={task.running}
            onClick={() => task.work(() => save(false, form.photo_fit, true))}
          >
            <Save />
            保存草稿
          </button>
        </div>
        <div className="intake-meter">
          {groups.map(([label, start], i) => (
            <button
              type="button"
              disabled={start > step || task.running}
              key={label}
              className={stepGroup(step) > i ? 'done' : ''}
              aria-current={stepGroup(step) === i ? 'step' : undefined}
              onClick={() => next(start)}
            >
              <span />
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="intake-body scroll" ref={scroller}>
        <InlineIssue>{task.error}</InlineIssue>
        {step === 0 && (
          <div className="intake-start">
            <div className="stack">
              <div className="section-intro">
                <h2>填写本人的基本资料</h2>
                <p>用于选取体型模板和确定比例。只有你自己确认的形象才会用于试衣。</p>
              </div>
              <div className={'field ' + (fieldError === 'gender' ? 'invalid' : '')}>
                <span>性别</span>
                <Segmented
                  items={{ male: '男性', female: '女性' }}
                  value={form.basic.gender}
                  onChange={(v) => basic('gender', v)}
                  label="性别"
                />
              </div>
              <div className="grid-three">
                <InputField
                  label="身高（cm）"
                  value={form.basic.height_cm}
                  placeholder="150–205"
                  inputMode="decimal"
                  max={8}
                  className={fieldError === 'height_cm' ? 'invalid' : ''}
                  onChange={(v) => basic('height_cm', v)}
                />
                <InputField
                  label="体重（kg）"
                  value={form.basic.weight_kg}
                  placeholder="40–150"
                  inputMode="decimal"
                  max={8}
                  className={fieldError === 'weight_kg' ? 'invalid' : ''}
                  onChange={(v) => basic('weight_kg', v)}
                />
                <InputField
                  label="年龄（岁）"
                  value={form.basic.age_years}
                  inputMode="numeric"
                  placeholder="整数"
                  max={3}
                  className={fieldError === 'age_years' ? 'invalid' : ''}
                  onChange={(v) => basic('age_years', v)}
                />
              </div>
              <Hint kind={form.basic.gender === 'female' ? 'warn' : 'hint'}>
                本版精细模板仅验证成年男性，几何范围为身高 150–205 cm、体重 40–150 kg、BMI
                17–36。其他资料可存草稿。
              </Hint>
              {form.basic.gender === 'female' && (
                <button
                  className="text-action"
                  onClick={async () => {
                    if (await s.leaveForm()) s.setPersonTab('quick')
                  }}
                >
                  成年用户可以改用单张参考
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
            <aside className="intake-guide">
              <div className="shape-triptych">
                {families.map((f) => (
                  <Art space="shape" key={f} idKey={f + '/torso/1'} size={320} alt="手绘体型示意" />
                ))}
              </div>
              <h3>后面会用到</h3>
              <ul>
                <li>接近你实际体型的手绘选项</li>
                <li>可选的四围两长，不填也能继续</li>
                <li>同期的正面和侧面着装全身照</li>
              </ul>
              <p>本机处理后，再根据本人照片确认。精细校准需要手动交接。</p>
            </aside>
          </div>
        )}
        {current && (
          <section className="choose-shape" key={step}>
            <div className="section-intro">
              <h2>{current.name}</h2>
              <p>{current.explain} 选好会自动进入下一项。</p>
            </div>
            <div className="shape-grid">
              {current.choices.map((name, i) => {
                const which = current.key === 'family' ? families[i] : form.choices.family
                const part = current.key === 'family' ? 'torso' : current.key
                const index = current.key === 'family' ? 1 : i
                const active =
                  selected === i ||
                  (selected === null &&
                    form.choices[current.key] === (current.key === 'family' ? which : i))
                return (
                  <button
                    className="shape-choice"
                    key={name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => choose(i)}
                  >
                    <Art
                      space="shape"
                      idKey={which + '/' + part + '/' + index}
                      size={640}
                      alt={name + '的手绘轮廓'}
                    />
                    <strong>{name}</strong>
                    {active && (
                      <span className="check-mark">
                        <Check size={15} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <small className="muted">手绘图只表示相对外形，不用于判断肌肉量、健康状态或精确尺寸。</small>
          </section>
        )}
        {step === 6 && (
          <div className="stack">
            <div className="section-intro">
              <h2>四围两长，知道多少填多少</h2>
              <p>可以全部留空。单位为厘米，保持正常呼吸，不收腹。填写的数值会参与本次模型约束。</p>
            </div>
            <div className="grid-two measurements">
              {measurements.map((field) => (
                <InputField
                  key={field.key}
                  label={field.title + '（cm）'}
                  value={String(form.measurements[field.key] ?? '')}
                  max={8}
                  inputMode="decimal"
                  onChange={(v) => set({ measurements: { ...form.measurements, [field.key]: v } })}
                  placeholder={'选填 · ' + field.range}
                  hint={field.hint}
                  className={fieldError === field.key ? 'invalid' : ''}
                />
              ))}
            </div>
          </div>
        )}
        {step === 7 && (
          <div className="stack">
            <div className="section-intro">
              <h2>准备两张着装全身照</h2>
              <p>近期拍摄，平视，头脚完整。穿日常合身衣物，手臂稍离身体。无需裸露或收腹。</p>
            </div>
            <div className="grid-two intake-photos">
              {(['front', 'side'] as const).map((role) => (
                <DropArea key={role} onFiles={(f) => task.work(() => file(role, f))} className="body-photo">
                  <h3>{role === 'front' ? '正面全身照' : '侧面全身照'}</h3>
                  <div className="body-preview">
                    {photos[role] ? (
                      <Art
                        alt={role === 'front' ? '正面' : '侧面'}
                        space={inputSource(photos[role]!)}
                        idKey={photos[role]}
                        size={640}
                      />
                    ) : (
                      <div>
                        <Camera size={30} />
                        <span>
                          {role === 'front' ? '正对镜头，自然站立' : '身体转到正侧面，站姿保持一致'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="row center">
                    <UploadButton
                      className="button small"
                      disabled={task.running}
                      onPick={(f) => task.work(() => file(role, f))}
                    >
                      <ImagePlus />
                      {photos[role] ? '更换' : '选择'}
                      {role === 'front' ? '正面' : '侧面'}照片
                    </UploadButton>
                    {photos[role] && (
                      <IconButton
                        label="移除照片"
                        onClick={() => {
                          const next = { ...photos }
                          delete next[role]
                          put(next)
                          set({ photos_confirmed: false, photo_fit: null })
                        }}
                      >
                        <X />
                      </IconButton>
                    )}
                  </div>
                </DropArea>
              ))}
            </div>
            <Toggle
              value={form.photos_confirmed}
              disabled={!photos.front || !photos.side}
              onChange={(photos_confirmed) => set({ photos_confirmed })}
            >
              已确认是本人同期正面和侧面照片，头脚完整，画面清楚。
            </Toggle>
          </div>
        )}
        {step === 8 && (
          <div className="stack">
            <div className="section-intro">
              <h2>{reportValid ? '核对这次的体型估计' : '需要重新检查资料'}</h2>
              <p>
                {reportValid
                  ? '体型参考已在后台保存。可以复核原照标记和你填入的数值，再进入面部确认。'
                  : '请核对正侧照片，重新运行本机处理。'}
              </p>
            </div>
            <div className="input-report">
              <div className="row between">
                <h3>照片校正</h3>
                <span className="state-text">
                  {reportValid && report.applied ? '已采用人工标记' : '尚未应用标记'}
                </span>
              </div>
              <p>
                {report.needsReview
                  ? '这份旧档的照片存储格式发生过转换。历史模型仍保留，重新处理后可再次核对标记。'
                  : '只使用你明确选择的轮廓。宽松衣物仅作上限，不确定的部位可以跳过。'}
              </p>
              <div className="row wrap">
                {reportValid && report.proposal && (
                  <button className="button" onClick={() => review(report.proposal)}>
                    <ScanLine />
                    检查照片标记
                  </button>
                )}
                <button
                  className="button quiet"
                  onClick={() => task.work(() => save(true))}
                  disabled={task.running}
                >
                  <RefreshCcw />
                  重新处理
                </button>
              </div>
            </div>
            {reportValid && report.measurements ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>项目（cm）</th>
                      <th>填写值</th>
                      <th>模型值</th>
                      <th>差值</th>
                    </tr>
                  </thead>
                  <tbody>
                    {measurements.map((m) => {
                      const r = report.measurements![m.key]
                      return (
                        <tr key={m.key}>
                          <td>{m.title}</td>
                          <td>{r?.input_cm ?? '未填'}</td>
                          <td>{r?.model_cm?.toFixed(2) ?? '—'}</td>
                          <td>{r?.applied ? r.difference_cm?.toFixed(2) : '保留估计'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small-text muted">本轮没有应用选填尺寸。可以保留估计值，也可以返回填写。</p>
            )}
            {report.warnings.map((w) => (
              <Hint kind="warn" key={w}>
                {w}
              </Hint>
            ))}
            <Hint>模型数值是模板对应位置的计算结果，不能代表真人扫描精度或服装合身程度。</Hint>
          </div>
        )}
      </div>
      <footer className="wizard-foot">
        {step > 0 ? (
          <button className="button" disabled={task.running} onClick={() => next(step - 1)}>
            <ArrowLeft />
            上一步
          </button>
        ) : (
          <button
            className="button quiet"
            onClick={async () => {
              if (await s.leaveForm()) s.setPersonTab('overview')
            }}
          >
            返回概览
          </button>
        )}
        {processing && (
          <span className="row muted small-text">
            <LoaderCircle size={17} className="spin" />
            {processing}
          </span>
        )}
        {current ? (
          <span className="muted small-text">
            {selected !== null ? '已选择' : '请选择最接近自己的一项'}
          </span>
        ) : (
          <button
            className="button primary"
            onClick={() => task.work(checkNext)}
            disabled={task.running || (step === 7 && !form.photos_confirmed)}
          >
            {step === 0
              ? '开始手绘选择'
              : step === 6
                ? '继续，可不填'
                : step === 7
                  ? '检查照片并处理'
                  : reportValid
                    ? '继续面部参考'
                    : '重新计算'}
            <ArrowRight />
          </button>
        )}
      </footer>
      {markers && (
        <MarkerEditor
          initial={markers}
          photos={p.photos}
          onClose={() => review(null)}
          onSave={async (value) => {
            if (!(await confirm())) return
            const ctx = await s.personCall('intake.process', {
              input: { ...form, photo_fit: value },
              photos,
            })
            if (ctx) {
              change(ctx.person.input)
              put(ctx.person.photos)
              s.setProtectForm(false)
              ready(true)
              review(null)
              s.announce('已按核对后的标记重新计算，尺寸结果已更新。')
            }
          }}
        />
      )}
    </div>
  )
}
