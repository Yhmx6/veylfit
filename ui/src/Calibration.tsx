import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Crop,
  FileDown,
  ImagePlus,
  RotateCcw,
  ScanFace,
  ScanLine,
  Trash2,
  ZoomIn,
  ChevronDown,
} from 'lucide-react'
import { useStudio } from './state'
import { Art, DropArea, Empty, InlineIssue, Modal, Toggle, UploadButton, useTask } from './shared'
import { CropTool } from './EditImage'
import { asset, call, readPhoto } from './bridge'
import type { Box, Candidate, Role, Stage } from './types'

const labels = { front: '正脸', side: '侧脸', body: '体型' }
const stageLabels: Record<Stage | 'done', string> = {
  body: '确认体型',
  front: '校准正脸',
  side: '校准侧脸',
  done: '固定人物',
}
function StageImage({
  id,
  label,
  face = false,
  accept,
  onOpen,
}: {
  id?: string | null
  label: string
  face?: boolean
  accept?: (files: File[]) => void
  onOpen?: (id: string, label: string) => void
}) {
  return (
    <DropArea className={'stage-picture' + (face ? ' portrait' : '')} onFiles={(files) => accept?.(files)}>
      <strong>{label}</strong>
      {id ? (
        <button className="media-panel" onClick={() => onOpen?.(id, label)} title="查看大图">
          <Art space="person" idKey={id} size={640} alt={label} />
          <ZoomIn size={17} />
        </button>
      ) : accept ? (
        <UploadButton className="media-panel pending" onPick={accept}>
          <ImagePlus size={30} />
          选择{label}
        </UploadButton>
      ) : (
        <div className="media-panel pending">
          <ScanFace size={35} />
          等待准备
        </div>
      )}
      {accept && id && (
        <UploadButton className="text-action quiet" onPick={accept}>
          <ImagePlus size={15} />
          更换{label}
        </UploadButton>
      )}
    </DropArea>
  )
}
function Enlarge({ record, close }: { record: { id: string; title: string }; close: () => void }) {
  return (
    <Modal title={record.title} layout="lightbox" className="solo-image" onClose={close}>
      <Art space="person" idKey={record.id} size={1600} alt={record.title} />
    </Modal>
  )
}

export function ReferencePage() {
  const s = useStudio(),
    p = s.person,
    task = useTask()
  const [crop, setCrop] = useState<{ role: Role; source: string; box: Box; message: string } | null>(null)
  const [large, enlarge] = useState<{ id: string; title: string } | null>(null)
  const [extra, expand] = useState(false)
  const warn = async () =>
    !p.approved ||
    s.confirm('更换人物参考？', '体型、面部校准和当前基准要重新确认。历史试穿仍使用原版本。', '更换参考')
  const receive = async (files: File[], role: Role) => {
    if (files.length !== 1) throw new Error('请一次选一张本人照片。')
    const data = await readPhoto(files[0])
    const result = await call<{ box: Box; message: string }>('face.propose', { data, epoch: p.epoch })
    setCrop({ source: data, box: result.box, role, message: result.message })
  }
  async function confirm(value: boolean) {
    if (
      !value &&
      p.approved &&
      !(await s.confirm('取消素材确认？', '后续确认会重置，不会删除试穿历史。', '取消确认', true))
    )
      return
    await s.personCall('reference.approve', { value })
  }
  const complete = p.bodyReady && !!p.refs.face_front && !!p.refs.face_side
  return (
    <div className="profile-section">
      <div className="section-intro">
        <h2>准备面部参考</h2>
        <p>使用本人近期原照。原照只提供面部特征，衣着与体型来自单独确认的参考。</p>
      </div>
      <InlineIssue>{task.error}</InlineIssue>
      <div className={'body-ref ' + (p.bodyReady ? 'ready' : '')}>
        <ScanLine size={25} />
        <div className="grow">
          <strong>{p.bodyReady ? '后台体型参考已准备' : '还需要体型参考'}</strong>
          <p>
            {p.bodyReady
              ? '体型估计只在后台参与校准，不代表照片或扫描精度。'
              : '先从手绘和身体资料建档，或导入已有的体型参考。'}
          </p>
        </div>
        <button className="button" onClick={() => s.setPersonTab('input')}>
          {p.bodyReady ? '回看建档' : '去建档'}
          <ArrowRight />
        </button>
      </div>
      <div className="stage-images grid-two">
        {(['front', 'side'] as Role[]).map((role) => (
          <div key={role}>
            <StageImage
              id={p.refs[role === 'front' ? 'face_front' : 'face_side']}
              label={role === 'front' ? '正脸原照' : '侧脸原照'}
              face
              accept={(f) => task.work(() => receive(f, role))}
              onOpen={(id, title) => enlarge({ id, title })}
            />
            <p className="muted small-text">
              {role === 'front'
                ? '正对镜头，能清楚看到发际、双眼和下巴。'
                : '侧面更好，微侧也可以。缺少的侧脸细节仍需要你判断。'}
            </p>
          </div>
        ))}
      </div>
      <button className="text-action quiet" onClick={() => expand(!extra)} aria-expanded={extra}>
        使用已有后台参考或移除素材
        <ChevronDown size={15} />
      </button>
      {extra && (
        <div className="row wrap">
          <UploadButton
            className="button small"
            onPick={(files) =>
              task.work(async () => {
                if (!(await warn())) return
                await s.personCall('reference.set', { role: 'body', data: await readPhoto(files[0]) })
              })
            }
          >
            导入已有体型参考图
          </UploadButton>
          {(['body', 'face_front', 'face_side'] as const).map((k) => {
            const exists = k === 'body' ? p.bodyReady : !!p.refs[k]
            return exists ? (
              <button
                className="button small quiet danger-text"
                key={k}
                onClick={() =>
                  task.work(async () => {
                    if (
                      await s.confirm(
                        '移除这项参考？',
                        '需要重新确认后续阶段。原始磁盘文件与历史试穿不受影响。',
                        '移除',
                        true,
                      )
                    )
                      await s.personCall('reference.remove', { role: k })
                  })
                }
              >
                <Trash2 />
                移除{k === 'body' ? '体型' : k === 'face_front' ? '正脸' : '侧脸'}
              </button>
            ) : null
          })}
        </div>
      )}
      {task.running && (
        <p role="status" className="muted small-text">
          正在本机处理，请稍候…
        </p>
      )}
      <div className="approval-row">
        <Toggle
          value={p.approved}
          disabled={!complete || task.running}
          onChange={(v) => task.work(() => confirm(v))}
        >
          两张面部原照属于本人，体型版本正确，同意用于当前档案。
        </Toggle>
        <button
          className="button primary"
          disabled={!p.approved}
          onClick={() => s.setPersonTab('calibrate')}
        >
          继续逐步校准
          <ArrowRight />
        </button>
      </div>
      {crop && (
        <CropTool
          source={crop.source}
          initial={crop.box}
          outline={crop.message}
          face
          caption={'框选' + labels[crop.role] + '参考'}
          onClose={() => setCrop(null)}
          onDone={async (data) => {
            if (!(await warn())) return
            await s.personCall('reference.set', { role: 'face_' + crop.role, data })
            setCrop(null)
          }}
        />
      )}
      {large && <Enlarge record={large} close={() => enlarge(null)} />}
    </div>
  )
}

function MissingSources() {
  const s = useStudio()
  return (
    <Empty
      title="先确认人物参考"
      icon={ScanFace}
      note="需要正脸、侧脸和后台体型三项参考。也可以直接使用单张本人着装照。"
    >
      <button className="button primary" onClick={() => s.setPersonTab('refs')}>
        准备参考
        <ArrowRight />
      </button>
      <button className="button" onClick={() => s.setPersonTab('quick')}>
        用单张照片
      </button>
    </Empty>
  )
}
const descriptions = {
  body: '先确认正面与侧面的身形，不在这一步判断脸部。两张着装体型图的衣服、背景和站姿需要一致。',
  front: '以本人正脸原照为依据，只调整头脸，并复核发型、眼镜、衣着和身体有没有连带变化。',
  side: '以侧脸原照为主，已确认的正面仅用于保持身份。微侧原照看不到的轮廓仍需人工判断。',
  done: '两个角度已经分开核对。固定之后，各次试穿都从对应的原始人物参考开始。',
}
export function CalibrationPage() {
  const s = useStudio(),
    p = s.person,
    c = p.stages,
    task = useTask()
  const stage: Stage | 'done' = !c?.body.approved
    ? 'body'
    : !c.front?.approved
      ? 'front'
      : !c.side?.approved
        ? 'side'
        : 'done'
  const [similar, agree] = useState(false)
  const [body, kept] = useState(false)
  const [large, show] = useState<{ id: string; title: string } | null>(null)
  if (!p.approved) return <MissingSources />
  const current = stage === 'front' || stage === 'side' ? c?.[stage] : null
  const fixed = stage === 'done' && p.status === 'ready' && !p.selected
  const bodyComplete = c?.body.views.front && c?.body.views.side
  const can = stage === 'done' || (stage === 'body' ? body && bodyComplete : !!current && similar && body)
  const open = (id: string, title: string) => show({ id, title })
  const reset = () => {
    agree(false)
    kept(false)
  }
  async function finish() {
    if (stage === 'body') await s.personCall('calibration.approveBody', { value: true })
    else if (stage === 'done') {
      if (!fixed) await s.personCall('calibration.freeze')
      const resume = s.returnToTry,
        photo = s.returnToPhoto
      await s.go('board')
      if (resume) s.show(photo ? { kind: 'photoBoard' } : { kind: 'handoff' })
      s.announce(fixed ? '已回到搭配台。' : '已固定双角度基准。别忘了保存人物档案。')
    } else await s.personCall('calibration.approve', { stage, face: similar, kept: body })
    reset()
  }
  async function back(target: Stage) {
    if (
      !(await s.confirm(
        '重新核对' + labels[target] + '？',
        '这一步之后的确认会撤销。原有试衣记录保留。',
        '返回这一步',
      ))
    )
      return
    if (target === 'body') await s.personCall('calibration.approveBody', { value: false })
    else await s.personCall('calibration.approve', { stage: target, face: false, kept: false })
    reset()
  }
  async function exportStage(step: Stage) {
    if (
      (current || p.status === 'ready') &&
      !(await s.confirm(
        '重新导出本步素材？',
        '重新导出会撤销这一步的校准结果和后续确认。已保存的试穿不受影响。',
        '继续导出',
      ))
    )
      return
    const ctx = await s.personCall('calibration.export', { stage: step }, '映衣间-' + labels[step] + '校准')
    if (ctx) {
      s.announce('本步素材已导出。生成后回这里导入，请先保存档案。')
      reset()
    }
  }
  async function receive(files: File[], angle: Role) {
    if (files.length !== 1) throw new Error('请分别选择对应角度的单张结果。')
    const check =
      stage === 'body'
        ? '这是本人的' + (angle === 'front' ? '正面' : '侧面') + '着装体型参考吗？'
        : '这张图来自最近导出的' + labels[angle] + '校准包吗？'
    if (!(await s.confirm('核对图片来源', check + ' 程序不能自动判断生成图来源。', '确认导入'))) return
    const data = await readPhoto(files[0])
    if (stage === 'body') await s.personCall('calibration.body', { angle, confirm: true, data })
    else await s.personCall('calibration.result', { stage: angle, confirm: true, data })
    reset()
  }
  return (
    <div className="profile-section">
      <div className="section-intro">
        <h2>{fixed ? '双角度已固定' : stageLabels[stage]}</h2>
        <p>{descriptions[stage]}</p>
      </div>
      <div className="calibration-meter">
        {(['body', 'front', 'side', 'done'] as const).map((k, i) => (
          <div key={k} aria-current={k === stage ? 'step' : undefined}>
            <b>{i + 1}</b>
            {stageLabels[k]}
          </div>
        ))}
      </div>
      <InlineIssue>{task.error}</InlineIssue>
      {stage !== 'done' && (
        <section className="cal-export">
          <div>
            <strong>{c?.requests[stage] ? '已导出当前校准包' : '手动生成后，导回下方位置'}</strong>
            <p>
              {stage === 'body'
                ? '包含后台体型参考、正侧面部图及要求。已有着装体型图也可以直接导入。'
                : stage === 'front'
                  ? '导出正脸参考、待校准的正面体型图及要求。'
                  : '导出侧脸参考、待校准的侧面图、已确认的正面和要求。'}{' '}
              软件不会代为提交。
            </p>
          </div>
          <button
            className="button"
            disabled={task.running}
            onClick={() => task.work(() => exportStage(stage))}
          >
            <FileDown />
            {c?.requests[stage] ? '重新导出' : '导出' + labels[stage] + '包'}
          </button>
        </section>
      )}
      <div
        className={'stage-images ' + (stage === 'front' || stage === 'side' ? 'grid-three' : 'grid-two')}
        key={stage}
      >
        {stage === 'body' ? (
          (['front', 'side'] as Role[]).map((role) => (
            <StageImage
              key={role}
              label={role === 'front' ? '正面体型' : '侧面体型'}
              id={c?.body.views[role]}
              onOpen={open}
              accept={(f) => task.work(() => receive(f, role))}
            />
          ))
        ) : stage === 'done' ? (
          <>
            <StageImage label="已确认正面" id={c?.front?.asset} onOpen={open} />
            <StageImage label="已确认侧面" id={c?.side?.asset} onOpen={open} />
          </>
        ) : (
          <>
            <StageImage
              label={labels[stage] + '原照'}
              id={p.refs[stage === 'front' ? 'face_front' : 'face_side']}
              onOpen={open}
            />
            <StageImage label="校准前" id={c?.body.views[stage]} onOpen={open} />
            <StageImage
              label="校准结果"
              id={current?.asset}
              onOpen={open}
              accept={c?.requests[stage] ? (f) => task.work(() => receive(f, stage)) : undefined}
            />
          </>
        )}
      </div>
      <div className="approval-row">
        <div className="stack small-gap">
          {(stage === 'front' || stage === 'side') && (
            <Toggle value={similar} onChange={agree} disabled={!current}>
              我确认这个角度的脸像本人。
            </Toggle>
          )}
          {stage !== 'done' && (
            <Toggle value={body} onChange={kept} disabled={stage === 'body' ? !bodyComplete : !current}>
              {stage === 'body' ? '正侧面的躯干、臀腿和比例接近本人。' : '体型、衣着、姿态和背景都保留了。'}
            </Toggle>
          )}
          {stage === 'done' && (
            <p className="green row">
              <CheckCircle2 size={17} />
              体型和两个角度都已确认
            </p>
          )}
        </div>
        <button
          className="button primary"
          disabled={!can || task.running}
          onClick={() => task.work(finish)}
        >
          {stage === 'done' ? (fixed ? '进入搭配台' : '固定人物并试穿') : '确认并继续'}
          <ArrowRight />
        </button>
      </div>
      <div className="row wrap">
        {stage !== 'body' && (
          <button className="text-action quiet" onClick={() => task.work(() => back('body'))}>
            <RotateCcw size={15} />
            重做体型
          </button>
        )}
        {(stage === 'side' || stage === 'done') && (
          <button className="text-action quiet" onClick={() => task.work(() => back('front'))}>
            <RotateCcw size={15} />
            重做正脸
          </button>
        )}
        {stage === 'done' && (
          <button className="text-action quiet" onClick={() => task.work(() => back('side'))}>
            <RotateCcw size={15} />
            重做侧脸
          </button>
        )}
      </div>
      {large && <Enlarge record={large} close={() => show(null)} />}
    </div>
  )
}

function HeadCrop({ candidate: c }: { candidate: Candidate }) {
  const [x0, y0, x1, y1] = c.faceRect
  return (
    <div className="face-preview">
      <div
        className="face-bounds"
        style={{ aspectRatio: c.faceRatio, width: 'min(100cqw, ' + c.faceRatio * 100 + 'cqh)' }}
      >
        <Art
          idKey={c.asset}
          space="person"
          size={1600}
          alt="当前头部范围"
          style={{
            width: 100 / (x1 - x0) + '%',
            height: 100 / (y1 - y0) + '%',
            left: (-100 * x0) / (x1 - x0) + '%',
            top: (-100 * y0) / (y1 - y0) + '%',
          }}
        />
      </div>
    </div>
  )
}

export function Candidates() {
  const s = useStudio(),
    p = s.person,
    task = useTask()
  const [crop, adjust] = useState<{ index: number; src: string; initial: Box } | null>(null)
  const [large, show] = useState<{ id: string; title: string } | null>(null)
  if (!p.approved) return <MissingSources />
  async function prepare() {
    if (
      (p.request || p.status === 'ready' || p.stages) &&
      !(await s.confirm(
        '另开一批候选？',
        '将重新进行人物确认，已有校准和候选会移入本机历史。此前的试衣记录不变。',
        '开始新一批',
      ))
    )
      return
    if (await s.personCall('candidate.export', {}, '映衣间-三候选'))
      s.announce('导出完成，手动生成三张独立候选图后，分别导回。')
  }
  async function add(index: number, files: File[]) {
    if (
      !(await s.confirm(
        '核对候选来源',
        '确认是使用当前批次素材得到的完整全身图吗？替换将重置该位置的确认。',
        '确认导入',
      ))
    )
      return
    await s.personCall('candidate.add', { index, data: await readPhoto(files[0]), confirm: true })
  }
  return (
    <div className="profile-section">
      <div className="section-intro">
        <h2>三候选比较</h2>
        <p>这是备选流程。需要手动生成三张完整人物图，再从中选一张。只想快速看搭配时，可以用单张参考。</p>
      </div>
      <InlineIssue>{task.error}</InlineIssue>
      <div className="cal-export">
        <div>
          <strong>{p.request ? '当前批次 ' + p.request.slice(0, 8) : '面部与体型参考已就绪'}</strong>
          <p>手动素材包包含正脸、侧脸和后台体型图。候选仅用于这一批确认。</p>
        </div>
        <button className="button" onClick={() => task.work(prepare)} disabled={task.running}>
          <FileDown />
          {p.request ? '新一批候选' : '导出候选包'}
        </button>
      </div>
      <div className="grid-three stage-images">
        {p.candidates.map((c, i) => (
          <div className="candidate stack small-gap" key={i}>
            <StageImage
              label={'候选 ' + (i + 1)}
              id={c?.asset}
              accept={p.request ? (files) => task.work(() => add(i, files)) : undefined}
              onOpen={(id, title) => show({ id, title })}
            />
            {c && (
              <>
                <HeadCrop candidate={c} />
                <button
                  className="button small"
                  onClick={() =>
                    task.work(async () => {
                      const src = await asset('person', c.asset, 1600)
                      adjust({ src, index: i, initial: c.faceRect })
                    })
                  }
                >
                  <Crop />
                  核对脸部范围
                </button>
                <Toggle
                  value={c.face_approved}
                  onChange={(value) =>
                    task.work(() => s.personCall('candidate.approve', { kind: 'face', index: i, value }))
                  }
                >
                  脸部像我
                </Toggle>
                <Toggle
                  value={c.body_approved}
                  onChange={(value) =>
                    task.work(() => s.personCall('candidate.approve', { kind: 'body', index: i, value }))
                  }
                >
                  体型和比例合适
                </Toggle>
                <button
                  className="button primary"
                  disabled={!p.candidates.every(Boolean) || !c.face_approved || !c.body_approved}
                  onClick={() =>
                    task.work(async () => {
                      await s.personCall('candidate.select', { index: i })
                      await s.go('board')
                      if (s.returnToTry)
                        s.show(s.returnToPhoto ? { kind: 'photoBoard' } : { kind: 'handoff' })
                    })
                  }
                >
                  {p.selected === c.id ? '已选定' : '选这张试穿'}
                  <ArrowRight />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="row wrap">
        {(['face_front', 'face_side'] as const).map((k) => (
          <button
            className="text-action"
            key={k}
            onClick={() => show({ id: p.refs[k]!, title: '原始面部参考' })}
          >
            <ZoomIn size={16} />
            查看{k === 'face_front' ? '正脸' : '侧脸'}参考
          </button>
        ))}
      </div>
      {crop && (
        <CropTool
          caption="核对候选的头部范围"
          source={crop.src}
          initial={crop.initial}
          face
          onClose={() => adjust(null)}
          onDone={async (_, box) => {
            await s.personCall('candidate.box', { index: crop.index, box })
            adjust(null)
          }}
        />
      )}
      {large && <Enlarge record={large} close={() => show(null)} />}
    </div>
  )
}
