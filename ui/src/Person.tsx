import { useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Camera,
  FolderOpen,
  UserRound,
  CheckCircle2,
  Pencil,
  Save,
  Layers,
  LockKeyhole,
  ScanFace,
  ScanLine,
  ContactRound,
  ArrowUpRight,
  Clock3,
  ArrowLeft,
  FolderPlus,
} from 'lucide-react'
import { useStudio } from './state'
import { Art, Hint, IconButton, InputField, Modal } from './shared'
import { QuickPhoto } from './QuickPhoto'
import { IntakeWizard, measurements } from './IntakeWizard'
import { ReferencePage, CalibrationPage, Candidates } from './Calibration'
import type { PersonTab, Person as PersonData, View } from './types'

function progress(p: PersonData) {
  if (p.status === 'ready') return { text: '校准人物已确认', next: 'overview' as PersonTab }
  if (p.approved) return { text: '等待确认体型与面部', next: 'calibrate' as PersonTab }
  if (p.bodyReady) return { text: '还需确认面部参考', next: 'refs' as PersonTab }
  return { text: p.input.basic.gender ? '已保留建档草稿' : '未开始精细建档', next: 'input' as PersonTab }
}
const steps: Record<PersonTab, string> = {
  overview: '人物概览',
  quick: '单张参考',
  input: '体型建档',
  refs: '面部参考',
  calibrate: '逐步校准',
  candidate: '三候选比较',
}
export function Person() {
  const s = useStudio()
  const p = s.person
  const step = s.personTab
  const to = async (to: PersonTab) => {
    if (s.personTab !== to && (await s.leaveForm())) s.setPersonTab(to)
  }
  const [rename, editName] = useState(false)
  const [value, name] = useState(p.alias)
  const back = () => {
    const after = s.returnToTry,
      photo = s.returnToPhoto
    void s.go('board').then((moved) => {
      if (moved && after) s.show(photo ? { kind: 'photoBoard' } : { kind: 'handoff' })
    })
  }
  const hasReady = p.status === 'ready' || p.quick
  return (
    <main id="view" className="profile-page">
      <aside className="profile-rail scroll">
        <div className="profile-head">
          <div className="profile-title">
            <h1 className="clip">{p.alias || '人物档案'}</h1>
            <IconButton
              label="修改档案称呼"
              onClick={() => {
                name(p.alias)
                editName(true)
              }}
            >
              <Pencil size={15} />
            </IconButton>
          </div>
          <p className="clip" title={p.filename || '尚未保存'}>
            {p.filename || '新档案 · 尚未保存'}
          </p>
        </div>
        <nav aria-label="人物建档与校准">
          {(['overview', 'quick', 'input', 'refs', 'calibrate', 'candidate'] as PersonTab[]).map((k) => {
            const Icon = {
              overview: ContactRound,
              quick: Camera,
              input: ScanLine,
              refs: ScanFace,
              calibrate: UserRound,
              candidate: Layers,
            }[k]
            const done = {
              overview: false,
              quick: !!p.quick,
              input: p.bodyReady,
              refs: p.approved,
              calibrate: p.status === 'ready' && !p.selected,
              candidate: !!p.selected,
            }[k]
            return (
              <div key={k}>
                {k === 'input' && <p className="rail-group">精细建档</p>}
                {k === 'candidate' && <p className="rail-group">备选流程</p>}
                <button aria-current={step === k ? 'page' : undefined} onClick={() => to(k)}>
                  <Icon size={17} />
                  <span>{steps[k]}</span>
                  {done && <Check size={16} />}
                </button>
              </div>
            )
          })}
        </nav>
        <div className="profile-actions stack small-gap">
          <button className="text-action quiet" onClick={() => s.run(() => s.openPerson())}>
            <FolderOpen size={17} />
            打开旧档案
          </button>
          <button className="text-action quiet" onClick={() => s.run(() => s.openPerson(true))}>
            <FolderPlus size={17} />
            新建人物
          </button>
          <button
            className="button"
            onClick={() =>
              step === 'input' && s.protectForm
                ? window.dispatchEvent(new Event('veylfit-save-form'))
                : s.run(() => s.persistPerson())
            }
          >
            <Save />
            保存人物档案
            {p.dirty || s.protectForm ? <span className="unsaved" aria-label="有未保存改动" /> : null}
          </button>
          {s.returnToTry && hasReady && (
            <button className="button primary" onClick={back}>
              回到{s.returnToPhoto ? '照片比色' : '整套试穿'}
              <ArrowRight />
            </button>
          )}
        </div>
      </aside>
      <div key={step + '-' + s.revision} className="profile-content scroll">
        {s.returnToTry && (
          <div className="return-banner">
            <span>{s.look.items.length} 件衣服已留在搭配台。</span>
            <button className="text-action" onClick={() => void s.go('board')}>
              <ArrowLeft size={15} />
              返回搭配台
            </button>
          </div>
        )}
        {step === 'overview' && <Overview back={back} />}
        {step === 'quick' && (
          <div className="profile-section">
            <div className="section-intro">
              <h2>单张参考</h2>
              <p>无需填写身高体重。可随时补充精细档案，两种来源独立保留。</p>
            </div>
            <QuickPhoto onDone={back} />
          </div>
        )}
        {step === 'input' && <IntakeWizard />}
        {step === 'refs' && <ReferencePage />}
        {step === 'calibrate' && <CalibrationPage />}
        {step === 'candidate' && <Candidates />}
      </div>
      {rename && (
        <Modal
          title="怎么称呼这份档案"
          onClose={() => editName(false)}
          footer={
            <>
              <button className="button" onClick={() => editName(false)}>
                取消
              </button>
              <button
                className="button primary"
                onClick={() =>
                  s.run(async () => {
                    await s.personCall('person.rename', { alias: value })
                    editName(false)
                  })
                }
              >
                确定
              </button>
            </>
          }
        >
          <InputField
            label="档案称呼（选填）"
            value={value}
            max={36}
            onChange={name}
            autoFocus
            placeholder="例如，日常试衣"
            hint="只用于本机辨认档案，不写入试穿要求。"
          />
        </Modal>
      )}
    </main>
  )
}

function Overview({ back }: { back: () => void }) {
  const s = useStudio(),
    p = s.person
  const [expanded, more] = useState(false)
  const next = progress(p)
  const filled = p.basic.gender || p.basic.height_cm || p.basic.weight_kg
  const ready = p.status === 'ready'
  const ref = p.views.front || p.quick?.asset
  const title = ready ? '人物基准已确认' : p.quick ? '已有可用的照片' : '先选一张照片，或继续建档'
  const family: Record<string, string> = { lean: '偏瘦', normal: '正常', heavy: '偏胖' }
  return (
    <div className="profile-section overview">
      <div className="section-intro">
        <h2>{title}</h2>
        <p>
          {ref
            ? '试穿时可以选择已经确认的角度。换衣服不会重新建立人物。'
            : '只想先看穿搭，可直接用一张着装全身照。需要反复比对正侧面时，再做精细建档。'}
        </p>
      </div>
      {ref ? (
        <section className="person-summary">
          <div className="identity-views">
            {Object.entries({ ...p.views, ...(p.quick ? { photo: p.quick.asset } : {}) }).map(
              ([key, hash]) => (
                <button
                  key={key}
                  onClick={() =>
                    s.show({
                      kind: 'details',
                      key: hash,
                      space: 'person',
                      label: key === 'photo' ? '单张参考' : s.choices.angles[key as View],
                    })
                  }
                >
                  <Art
                    space="person"
                    idKey={hash}
                    alt={key === 'photo' ? '单张照片' : s.choices.angles[key as View]}
                    size={640}
                  />
                  <span>{key === 'photo' ? '单张参考' : s.choices.angles[key as View]}</span>
                </button>
              ),
            )}
          </div>
          <div className="stack person-state">
            <h3>{p.alias || p.baseline || (p.selected ? '已选定人物候选' : '单张照片')}</h3>
            {p.quick && (
              <div className="row green">
                <CheckCircle2 size={17} />
                单张参考可用
              </div>
            )}
            <div className="row muted">
              {ready ? <CheckCircle2 size={17} /> : <Clock3 size={17} />}
              {next.text}
            </div>
            <p className="small-text muted">
              {ready ? '人物版本 ' + p.revision + ' · ' : ''}
              {s.jobs.length} 条试穿记录
            </p>
            <div className="row wrap">
              <button className="button primary" onClick={back}>
                {s.returnToTry ? (s.returnToPhoto ? '继续照片比色' : '继续试穿') : '进入搭配台'}
                <ArrowRight />
              </button>
              <button className="button" onClick={() => s.go('history')}>
                试穿记录
              </button>
            </div>
          </div>
        </section>
      ) : null}
      <div className="profile-methods">
        <button className="method-choice" onClick={() => s.setPersonTab('quick')}>
          <div className="method-art quick-art">
            {p.quick ? (
              <Art space="person" idKey={p.quick.asset} size={320} alt="" />
            ) : (
              <svg viewBox="0 0 210 148" fill="none" aria-hidden="true">
                <g transform="translate(61,8) rotate(-8 45 65)">
                  <rect width="96" height="130" rx="7" fill="#d9bb9d" stroke="#ac836b" />
                  <rect x="7" y="7" width="82" height="106" fill="#f6ebd9" />
                  <path
                    d="M50 25a8 8 0 1 0 0 16 8 8 0 1 0 0-16M29 75l8-28 13-4 13 4 8 28m-34-27 4 27-4 30m26-57-4 27 4 30M50 77l-1 28"
                    stroke="#8c6d58"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <g transform="translate(94,12) rotate(9 39 58)">
                  <rect width="83" height="115" rx="6" fill="#fffaf1" stroke="#a87b64" strokeWidth="1.4" />
                  <rect x="7" y="7" width="69" height="89" rx="2" fill="#e9d8bf" />
                  <path
                    d="M41 17a7 7 0 1 0 0 14 7 7 0 1 0 0-14M28 36l13-3 13 3 8 24-5 1-6-16v17H31V45l-6 16-5-1Z"
                    fill="#873748"
                  />
                  <path d="m31 61-2 26h8l4-19 5 19h8l-3-26Z" fill="#3c444a" />
                </g>
              </svg>
            )}
          </div>
          <div>
            <h3>
              {p.quick ? '更换直接参考' : '直接使用全身照'}
              <ArrowUpRight size={18} />
            </h3>
            <p>只需本人确认的一张照片。可用来比色，也可以直接准备试穿。</p>
          </div>
        </button>
        <button
          className="method-choice"
          onClick={() => s.setPersonTab(next.next === 'overview' ? 'input' : next.next)}
        >
          <div className="method-art">
            <Art idKey="normal/torso/0" space="shape" alt="手绘体型示意" size={320} />
          </div>
          <div>
            <h3>
              {ready ? '查看精细建档' : filled || p.bodyReady ? '继续精细建档' : '从体型开始建档'}
              <ArrowUpRight size={18} />
            </h3>
            <p>手绘选择、正侧照片和可选尺寸。逐步校准需手动生图，当前几何路径限成年男性。</p>
          </div>
        </button>
      </div>
      {p.legacy && (
        <div className="legacy-garment">
          <Art idKey={p.legacy.asset} space="person" size={128} alt="旧版衣物" />
          <div className="grow">
            <h3>{p.legacy.name}</h3>
            <small>旧档中的单件参考，尚未自动添加到衣橱。</small>
          </div>
          <button className="button" onClick={() => s.run(() => s.reuse())}>
            取回衣物
            <ArrowRight />
          </button>
        </div>
      )}
      {filled && (
        <div className="summary-info">
          <button className="summary-toggle" onClick={() => more(!expanded)} aria-expanded={expanded}>
            <span>查看本人填写的资料和尺寸</span>
            <ChevronRight size={18} />
          </button>
          {expanded && (
            <div className="stack">
              <div className="summary-fields">
                {[
                  [
                    '性别',
                    p.basic.gender === 'male' ? '男性' : p.basic.gender === 'female' ? '女性' : '未填写',
                  ],
                  ['身高', p.basic.height_cm ? p.basic.height_cm + ' cm' : '未填写'],
                  ['体重', p.basic.weight_kg ? p.basic.weight_kg + ' kg' : '未填写'],
                  ['年龄', p.basic.age_years ? p.basic.age_years + ' 岁' : '未填写'],
                  ['整体体型', p.input.choices.family ? family[p.input.choices.family] : '未选'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>补充尺寸</th>
                      <th>填写值</th>
                      <th>模型值</th>
                      <th>差值</th>
                    </tr>
                  </thead>
                  <tbody>
                    {measurements.map(({ key, title }) => {
                      const m = p.measurements[key]
                      return (
                        <tr key={key}>
                          <td>{title}</td>
                          <td>{m.value != null ? m.value + ' cm' : '未填'}</td>
                          <td>{m.applied_to_model ? m.model_cm?.toFixed(2) + ' cm' : '—'}</td>
                          <td>{m.applied_to_model ? m.difference_cm?.toFixed(2) + ' cm' : '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Hint>
                尺寸由本人填写，未独立核验。模型差值用于查看数值拟合，不是人体扫描精度或衣服尺码。
              </Hint>
            </div>
          )}
        </div>
      )}
      <div className="privacy-line">
        <LockKeyhole size={16} />
        人物档案含私人照片，请保存在你信任的本机位置。衣橱、人物档案和交接文件可以分别保管。
      </div>
    </div>
  )
}
