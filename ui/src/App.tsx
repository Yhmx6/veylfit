import { useEffect, useRef, useState } from 'react'
import {
  FolderOpen,
  Settings2,
  UserRound,
  ChevronDown,
  HelpCircle,
  Save,
  FolderPlus,
  ArrowDownToLine,
  Pin,
  PinOff,
  ArrowRight,
} from 'lucide-react'
import { Board } from './Board'
import { Fitting, readyPortraits, type PersonalChoice } from './Fitting'
import { GlobalMessages, IconButton } from './shared'
import { useStudio } from './state'
import { call, asset } from './bridge'
import type { Route } from './types'
import { Screens, Popups } from './Screens'
import mark from '../art/mark.svg'

const routes: Record<Route, string> = {
  fitting: '试衣间',
  board: '搭配台',
  closet: '衣橱',
  collection: '搭配册',
  history: '试穿记录',
  person: '人物',
}
function Topbar() {
  const s = useStudio()
  const [open, setOpen] = useState(false)
  const account = useRef<HTMLDivElement>(null)
  const p = s.person
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!account.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', esc)
    }
  }, [])
  const profileName =
    p.alias || p.filename.replace(/\.(veylfit-person|veylfit|fitlogic)$/i, '') || '人物档案'
  return (
    <header className="topbar">
      <a className="skip" href="#view">
        跳到工作区
      </a>
      <button type="button" className="brand" onClick={() => s.go('fitting')} aria-label="映衣间首页">
        <img src={mark} alt="" />
        <span className="brand-name">
          <strong>映衣间</strong>
          <small>VEYLFIT</small>
        </span>
      </button>
      <nav aria-label="主导航">
        {(Object.keys(routes) as Route[]).map((k) => (
          <button key={k} onClick={() => s.go(k)} aria-current={s.page === k ? 'page' : undefined}>
            {routes[k]}
            {k === 'history' && s.jobs.some((j) => !j.results.length) && (
              <i className="pending-dot" title="还有未导回的试穿" />
            )}
          </button>
        ))}
      </nav>
      <div className="top-actions">
        <div ref={account} className="account">
          <button
            type="button"
            className="account-trigger"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            title={profileName}
          >
            {p.filename || p.quick ? <UserRound size={18} /> : <FolderOpen size={18} />}
            <span className="clip">{profileName}</span>
            {p.dirty && <span className="unsaved" role="img" aria-label="有未保存的改动" />}
            <ChevronDown size={14} />
          </button>
          {open && (
            <div className="dropdown account-menu" onClick={() => setOpen(false)}>
              <div className="menu-info">
                <strong className="clip">{profileName}</strong>
                <small>
                  {p.dirty
                    ? '有未保存的人物或试穿记录'
                    : p.filename
                      ? '已保存在本机'
                      : '可以先选衣，再准备人物'}
                </small>
              </div>
              {p.shortcut && !p.shortcut.active && (
                <button
                  onClick={() => s.run(() => s.openPerson(false, undefined, true))}
                  title={p.shortcut.filename}
                >
                  <Pin />
                  <span className="clip">常用 · {p.shortcut.filename}</span>
                </button>
              )}
              <button onClick={() => s.run(() => s.openPerson())}>
                <FolderOpen />
                打开档案<kbd>Ctrl O</kbd>
              </button>
              <button onClick={() => s.run(() => s.openPerson(true))}>
                <FolderPlus />
                新建人物
              </button>
              <button
                onClick={() =>
                  s.run(async () =>
                    s.protectForm
                      ? window.dispatchEvent(new Event('veylfit-save-form'))
                      : s.persistPerson(),
                  )
                }
              >
                <Save />
                保存人物和记录
              </button>
              <button onClick={() => s.run(() => s.persistPerson(true))} disabled={s.protectForm}>
                <ArrowDownToLine />
                另存档案
              </button>
              {p.canSave && !p.shortcut?.active && (
                <button onClick={() => s.run(() => s.changeShortcut())}>
                  <Pin />
                  设为常用档案
                </button>
              )}
              {p.shortcut && (
                <button onClick={() => s.run(() => s.changeShortcut(true))}>
                  <PinOff />
                  取消固定常用档案
                </button>
              )}
              <hr />
              <button onClick={() => s.go('person')}>
                <UserRound />
                查看人物资料
              </button>
            </div>
          )}
        </div>
        <span className="divider-v" />
        <IconButton label="使用指引与快捷键" className="top-help" onClick={() => s.show({ kind: 'help' })}>
          <HelpCircle size={19} />
        </IconButton>
        <IconButton label="衣橱备份与设置" onClick={() => s.show({ kind: 'data' })}>
          <Settings2 size={19} />
        </IconButton>
      </div>
    </header>
  )
}

function DressingRoom() {
  const s = useStudio()
  const job = s.jobs.find((j) => j.results.length > 0)
  const personal: PersonalChoice[] = job
    ? [
        { name: '本人参考', photo: job.person },
        ...s.jobs
          .filter((j) => j.person === job.person && j.angle === job.angle)
          .flatMap((j) =>
            [...j.results]
              .reverse()
              .map((r, i) => ({
                photo: r.asset,
                job: j.id,
                result: r.id,
                name: j.name + (j.results.length > 1 ? ' · ' + (j.results.length - i) : ''),
              })),
          ),
      ]
    : []
  return (
    <Fitting personal={personal} onRecord={(entry) => s.toJob(entry.job!, entry.result!)}>
      {s.person.status === 'ready' || s.person.quick ? (
        <button className="button primary" onClick={() => void s.go('board')}>
          选择衣物
          <ArrowRight />
        </button>
      ) : (
        <button
          className="button primary"
          onClick={() => {
            s.setPersonTab('overview')
            void s.go('person')
          }}
        >
          建立我的形象
          <ArrowRight />
        </button>
      )}
      <button className="button" onClick={() => s.run(() => s.openPerson())}>
        <FolderOpen />
        打开档案
      </button>
    </Fitting>
  )
}

export function App() {
  const s = useStudio()
  const init = useRef(false)
  useEffect(() => {
    if (init.current) return
    init.current = true
    document.title = '映衣间 · Veylfit'
    const visible = s.look.items.map((i) => asset('closet', i.piece.asset, 960))
    const shelf = (s.personalBoard ? s.pieces : s.samples)
      .filter((p) => !p.archived && (s.filter === 'all' || s.filter === p.category))
      .slice(0, 8)
      .map((p) => asset('closet', p.asset))
    void Promise.allSettled([readyPortraits(), ...visible, ...shelf])
      .then(() => document.fonts.ready)
      .then(() => {
        requestAnimationFrame(() => {
          void call('host.ready')
        })
      })
  }, [])
  return (
    <div className="shell">
      <Topbar />
      {s.page === 'fitting' ? (
        <DressingRoom key={s.person.epoch} />
      ) : s.page === 'board' ? (
        <Board />
      ) : (
        <Screens />
      )}
      {s.writeState === 'failed' && (
        <button className="save-failure" onClick={() => s.run(s.flushDraft)}>
          草稿尚未存好，点击重试
        </button>
      )}
      <Popups />
      <GlobalMessages />
    </div>
  )
}
