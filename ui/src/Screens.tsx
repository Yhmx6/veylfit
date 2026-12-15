import { useState } from 'react'
import {
  ArrowRight,
  Archive,
  Bookmark,
  Check,
  Database,
  FileDown,
  FolderOpen,
  Image as Photo,
  Layers,
  Monitor,
  Save,
  Shirt,
  UserRound,
  Info,
  LockKeyhole,
} from 'lucide-react'
import { useStudio } from './state'
import { Art, Hint, InlineIssue, Modal, Segmented, useTask } from './shared'
import type { LibraryData } from './types'
import { call, dayString } from './bridge'
import { Closet } from './Closet'
import { Assemble } from './Assemble'
import { Collection, ScheduleDialog } from './Collection'
import { ImportDialog, PieceDialog, SlotDialog } from './PieceDialogs'
import { SaveLook, Compare, LookDetails, SuggestionDialog } from './LookDialogs'
import { ExportCard } from './ExportCard'
import { PhotoBoard } from './PhotoBoard'
import { Person } from './Person'
import { History, ResultCompare, RetryDialog } from './History'
import { HandoffDialog } from './Handoff'
import mark from '../art/mark.svg'

export function Screens() {
  const s = useStudio()
  switch (s.page) {
    case 'closet':
      return <Closet />
    case 'collection':
      return <Collection />
    case 'history':
      return <History key={s.person.epoch} />
    case 'person':
      return <Person key={s.person.epoch} />
    default:
      return null
  }
}

export function Popups() {
  const s = useStudio(),
    m = s.overlay
  if (!m) return null
  switch (m.kind) {
    case 'import':
      return <ImportDialog initial={m.files} />
    case 'assemble':
      return <Assemble pieces={m.pieces} />
    case 'slot':
      return <SlotDialog piece={m.piece} />
    case 'piece':
      return (
        <PieceDialog item={m.piece} editImmediately={m.edit} key={m.piece.id + '-' + m.piece.revision} />
      )
    case 'save':
      return <SaveLook />
    case 'compare':
      return <Compare refLook={m.refLook} />
    case 'export':
      return <ExportCard look={m.look} />
    case 'suggest':
      return <SuggestionDialog anchor={m.anchor} />
    case 'look':
      return <LookDetails item={m.look} />
    case 'schedule':
      return <ScheduleDialog look={m.look} plan={m.plan} day={m.day} />
    case 'photoBoard':
      return <PhotoBoard initialView={m.reference} />
    case 'handoff':
      return (
        <HandoffDialog
          config={m.config}
          reference={m.reference}
          sceneFirst={m.sceneFirst}
          key={s.person.epoch}
        />
      )
    case 'retry':
      return <RetryDialog job={m.job} result={m.result} />
    case 'jobCompare':
    case 'beforeAfter':
      return <ResultCompare job={m.job} result={m.result} versions={m.kind === 'jobCompare'} />
    case 'details':
      return (
        <Modal title={m.label} layout="lightbox" className="solo-image" onClose={() => s.show(null)}>
          <Art space={m.space} idKey={m.key} size={1600} alt={m.label} />
        </Modal>
      )
    case 'data':
      return <DataPanel />
    case 'help':
      return <Guide />
    default:
      return null
  }
}

function DataPanel() {
  const s = useStudio(),
    task = useTask()
  const [report, showReport] = useState('')
  async function backup() {
    await s.flushDraft()
    const c = await call<{ pieces: number; looks: number; plans: number } | null>(
      'closet.backup',
      {},
      '映衣间-衣橱-' + dayString(),
    )
    if (c)
      showReport(
        '已备份 ' + c.pieces + ' 件个人衣物、' + c.looks + ' 套搭配和 ' + c.plans + ' 条穿着安排。',
      )
  }
  async function restore() {
    if (
      !(await s.confirm(
        '从备份添加到本机衣橱？',
        '会导入本机缺少的单品、搭配与穿着记录。同一编号已有的版本以本机为准。不会改动人物档案。',
        '选择备份',
      ))
    )
      return
    await s.flushDraft()
    const r = await call<{
      library: LibraryData
      counts: { pieces: number; looks: number; plans: number; skipped: number; draft: boolean }
    } | null>('closet.restore')
    if (r) {
      s.afterRestore(r.library)
      const c = r.counts
      showReport(
        '已导入 ' +
          c.pieces +
          ' 件单品、' +
          c.looks +
          ' 套搭配和 ' +
          c.plans +
          ' 条安排，跳过 ' +
          c.skipped +
          ' 条已有记录。' +
          (c.draft ? '原草稿也已恢复。' : ''),
      )
    }
  }
  return (
    <Modal
      title="衣橱备份与设置"
      layout="drawer"
      className="data-panel"
      onClose={() => {
        if (!task.running) s.show(null)
      }}
      footer={
        <>
          <button className="button quiet left" onClick={() => s.show({ kind: 'help' })}>
            <Info />
            使用指引
          </button>
          <button className="button primary" disabled={task.running} onClick={() => s.show(null)}>
            完成
          </button>
        </>
      }
    >
      <div className="stack tall-gap">
        <InlineIssue>{task.error}</InlineIssue>
        <section className="stack small-gap">
          <h3>
            <Database />
            本机衣橱
          </h3>
          <p>
            {s.pieces.length} 件个人衣物（含归档） · {s.looks.length} 套搭配 · {s.plans.length} 条日历记录
          </p>
          <p>
            使用当前 Windows
            用户的本地数据目录。衣物、搭配和画布草稿留在这台电脑上，卸载时保留。换电脑前请先备份。
          </p>
          <div className="row wrap">
            <button
              type="button"
              className="button"
              disabled={task.running}
              onClick={() => task.work(backup)}
            >
              <FileDown />
              备份衣橱
            </button>
            <button
              type="button"
              className="button"
              disabled={task.running}
              onClick={() => task.work(restore)}
            >
              <Archive />
              合并备份
            </button>
          </div>
          <small>
            备份文件为 .veylfit-closet，包含衣物原图副本和笔记，不含人物档案。合并时不会替换已有记录。
          </small>
          {report && <Hint kind="good">{report}</Hint>}
        </section>
        <section className="stack small-gap">
          <h3>
            <UserRound />
            人物与试穿记录
          </h3>
          <p>
            保存为
            .veylfit-person，包含你选定的照片、建档资料和已导出的试穿历史。不同人物独立保存，共用本机衣橱。
          </p>
          <div className="row wrap">
            <button
              className="button"
              disabled={task.running || s.protectForm}
              onClick={() => task.work(() => s.persistPerson(true))}
            >
              <Save />
              另存人物档案
            </button>
            <button
              className="button"
              disabled={task.running}
              onClick={() => task.work(() => s.openPerson())}
            >
              <FolderOpen />
              打开档案
            </button>
          </div>
          {s.protectForm && <small>当前有未提交的建档资料，请先在体型建档页保存草稿。</small>}
          <p>常用档案只在本机记住一个文件位置，点选才会打开。这个入口不随衣橱备份。</p>
          {s.person.shortcut && <p className="clip">常用 · {s.person.shortcut.filename}</p>}
          <div className="row wrap">
            {!s.person.shortcut?.active && s.person.canSave && (
              <button className="button small" onClick={() => task.work(() => s.changeShortcut())}>
                将当前档案设为常用
              </button>
            )}
            {s.person.shortcut && (
              <button className="text-action quiet" onClick={() => task.work(() => s.changeShortcut(true))}>
                取消固定
              </button>
            )}
            {!s.person.canSave && !s.person.shortcut && (
              <small>保存人物档案后，可在人物菜单里设为常用。</small>
            )}
          </div>
        </section>
        <section className="stack small-gap">
          <h3>
            <Monitor />
            单品显示大小
          </h3>
          <Segmented
            label="单品显示大小"
            value={s.closetSize}
            onChange={s.setClosetSize}
            items={{ comfortable: '舒适', compact: '紧凑' }}
          />
          <small>调整本次打开衣橱时的图片大小。动画跟随系统的减少动态效果设置。</small>
        </section>
        <section className="stack small-gap">
          <h3>
            <LockKeyhole />
            保管好个人资料
          </h3>
          <p>
            软件不自动上传照片。备份、档案和试穿包没有密码保护，请勿公开分享。保存到云盘文件夹时，系统可能会自行同步。
          </p>
          <p>删除衣橱中的单品不会删除磁盘原图、已有备份或其他档案里的独立副本。清理时请分别检查。</p>
        </section>
        <div className="about-mark">
          <img alt="" src={mark} />
          <div>
            <strong>映衣间 · Veylfit</strong>
            <small>Windows {s.version} · 非商业测试版</small>
          </div>
        </div>
        <small>
          项目原创部分适用 PolyForm Noncommercial 1.0.0。第三方组件及模型保留各自许可。可在安装目录阅读
          LICENSE 和 THIRD_PARTY_NOTICES.md。
        </small>
      </div>
    </Modal>
  )
}
function Guide() {
  const s = useStudio()
  const [tab, pick] = useState<'guide' | 'keys' | 'privacy'>('guide')
  const actions = [
    [
      Photo,
      '试试同角度对照',
      '在试衣间选择走路、落座、抬手或站立。左右滑动图片换款，点肩背或腰腹同步放大。示例为 AI 预制图片。',
    ],
    [
      UserRound,
      '从自己的样子开始',
      '点“建立我的形象”，选择本人着装全身照或精细建档。已有试穿图导回的档案，可以直接在试衣间对照。',
    ],
    [
      Shirt,
      '先放几件衣服',
      '进入衣橱或搭配台，拖进衣物照片，或复制商品截图后在导入页按 Ctrl + V。每件衣服可以另加细节图。',
    ],
    [
      Layers,
      '保留喜欢的，只换一件',
      '在右侧清单点“换款”，左边挑另一件。把不想换的衣服固定，拖动画布可以安排位置。',
    ],
    [
      Bookmark,
      '把两版放在一起看',
      '点击“留作对照”，再换衣服。对照原搭配后可以选 A 或 B，另存为不同搭配，不需要生图。',
    ],
    [
      UserRound,
      '在本人照片上比色',
      '可以直接换一件或换整套。左右共用相同摆放位置，点“采用这套”带回搭配台。这里只能看颜色和构图。',
    ],
    [Photo, '按需准备试穿', '选一张本人全身照或打开档案。确认衣物、穿法和场景，在本机导出试穿包。'],
    [
      Check,
      '导回并核对',
      '自行选择工具生成，回到试穿记录导入。逐件核对，保存人物档案。未解决的问题可带进下一次要求。',
    ],
  ] as const
  return (
    <Modal
      title="使用映衣间"
      subtitle="买之前，先看看这件衣服穿在“你”身上、放进你的生活里是什么样。"
      onClose={() => s.show(null)}
      className="guide-panel"
      footer={
        <>
          <button className="button quiet left" onClick={() => s.show({ kind: 'data' })}>
            管理备份
          </button>
          <button className="button" onClick={() => s.show(null)}>
            关闭
          </button>
          {s.page === 'board' && (
            <button className="button primary" onClick={s.showExample}>
              打开示例搭配
              <ArrowRight />
            </button>
          )}
        </>
      }
    >
      <div className="stack">
        <Segmented
          label="使用帮助"
          value={tab}
          onChange={pick}
          items={{ guide: '首次使用', keys: '快捷键', privacy: '数据与隐私' }}
        />
        {tab === 'guide' ? (
          <div className="guide-steps">
            {actions.map(([Icon, title, text]) => (
              <section key={title}>
                <Icon size={22} />
                <div className="stack tiny-gap">
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </section>
            ))}
          </div>
        ) : tab === 'keys' ? (
          <div className="key-list">
            {[
              ['Ctrl + I', '搭配台或衣橱中导入单品'],
              ['Ctrl + O', '打开人物档案'],
              ['Ctrl + S', '在搭配台保存搭配，人物或记录页保存档案'],
              ['Ctrl + Shift + S', '保存人物与试穿记录'],
              ['Ctrl + Z / Y', '撤销或重做当前搭配'],
              ['方向键', '选中画布上的衣物后微调位置'],
              ['Shift + 方向键', '加大挪动距离'],
              ['+ / −', '放大或缩小衣物'],
              ['[ / ]', '旋转衣物'],
              ['Delete', '从本套拿掉选中的衣物'],
              ['Esc', '关闭窗口或退出当前编辑'],
              ['F1', '打开使用指引'],
            ].map(([k, v]) => (
              <div key={k}>
                <kbd>{k}</kbd>
                <span>{v}</span>
              </div>
            ))}
          </div>
        ) : (
          <>
            <Hint>衣橱自动存在本机，人物和试穿记录需要另存为档案。备份和交接包用途不同。</Hint>
            <p>
              外部生图由你手动选择。默认的试穿包带一张人物参考、选定衣物及勾选的细节图和要求。面部校准的包另有清单，请先看清用途。
            </p>
            <p>保存到同步目录可能产生额外副本。请不要把人物档案、脸部照片或试穿 ZIP 提交到公开仓库。</p>
            <p>
              平铺和照片比色只作视觉参考。本人确认有助于保持人物一致，仍不能代替实物尺寸、布料仿真和实际试穿。
            </p>
          </>
        )}
      </div>
    </Modal>
  )
}
