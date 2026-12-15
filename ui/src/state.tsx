import { createContext, useContext, useState, useEffect, useRef, useMemo, type ReactNode } from 'react'
import type {
  CategoryFilter,
  Config,
  ContextData,
  Draft,
  Initial,
  Job,
  LibraryData,
  Look,
  Material,
  Overlay,
  PersonTab,
  Piece,
  Route,
  Saved,
  Slot,
} from './types'
import { call, clearCache, message } from './bridge'
import { blank, isDemo, plain, proposedSlot, putPiece, sampleLooks, sampleOnly, starter } from './model'

type Tone = 'ok' | 'info' | 'error'
interface Notice {
  id: number
  text: string
  tone: Tone
}
type Choice = 'yes' | 'no' | 'alt'
type Prompt = {
  title: string
  body: string
  ok: string
  alternative?: string
  danger?: boolean
  resolve: (v: Choice) => void
}

function useController(initial: Initial) {
  const [data, setData] = useState(initial)
  const [page, setPage] = useState<Route>('fitting')
  const [personTab, setPersonTab] = useState<PersonTab>('overview')
  const [overlay, show] = useState<Overlay>(null)
  const [focus, setFocus] = useState<Slot | null>(null)
  const [target, setTarget] = useState<Slot | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [busy, setBusy] = useState('')
  const [opening, setOpening] = useState(false)
  const [jobId, setJobId] = useState<string | null>(null)
  const [resultId, setResultId] = useState<string | null>(null)
  const [returnToTry, setReturnToTry] = useState(false)
  const [returnToPhoto, setReturnToPhoto] = useState(false)
  const [wardrobeQuery, filterBy] = useState('')
  const [boardQuery, setBoardQuery] = useState('')
  const [showSamples, setShowSamples] = useState(!initial.pieces.length)
  const [filter, setFilter] = useState<CategoryFilter>(
    !initial.pieces.length && !initial.draft ? 'outer' : 'all',
  )
  const [personalBoard, setPersonalBoard] = useState(!!initial.pieces.length)
  const [config, setConfig] = useState<Config | null>(null)
  const [activeShelf, setActiveShelf] = useState<'saved' | 'example' | 'calendar'>(
    initial.looks.length ? 'saved' : 'example',
  )
  const [protectForm, setProtectForm] = useState(false)
  const [revision, setRevision] = useState(0)
  const [writeState, setWriteState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const [closetSize, setClosetSize] = useState<'comfortable' | 'compact'>('comfortable')
  const sampleSets = useMemo(() => sampleLooks(initial.samples), [initial.samples])
  const [draft, setDraft] = useState<Draft>(
    () =>
      initial.draft ??
      (initial.pieces.length ? { look: blank(), base: null, editing: null } : starter(initial.samples)),
  )
  const live = useRef(draft)
  const undoStack = useRef<Draft[]>([])
  const redoStack = useRef<Draft[]>([])
  const autosave = useRef<number | null>(null)
  const pendingSave = useRef<Promise<unknown> | null>(null)
  const dirtyDraft = useRef(false)
  const noticeTimer = useRef<number | null>(null)
  const person = data.person
  const look = draft.look
  const editing = data.looks.find((l) => l.id === draft.editing)
  const currentJob = data.jobs.find((j) => j.id === jobId) ?? data.jobs[0]
  const currentResult = currentJob?.results.find((r) => r.id === resultId) ?? currentJob?.results.at(-1)
  const announce = (text: string, tone: Tone = 'ok') => {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
    setNotice({ id: Date.now(), text, tone })
    noticeTimer.current = window.setTimeout(() => setNotice(null), tone === 'error' ? 8500 : 3300)
  }
  const ask = (title: string, body: string, ok = '继续', danger = false, alternative?: string) =>
    new Promise<Choice>((resolve) => setPrompt({ title, body, ok, danger, alternative, resolve }))
  const finishPrompt = (value: Choice) => {
    setPrompt(null)
    prompt?.resolve(value)
  }
  const confirm = async (title: string, body: string, ok = '继续', danger = false) =>
    (await ask(title, body, ok, danger)) === 'yes'
  const run = async <T,>(fn: () => Promise<T>, text = ''): Promise<T | undefined> => {
    if (text) setBusy(text)
    try {
      return await fn()
    } catch (error) {
      announce(message(error), 'error')
      return undefined
    } finally {
      if (text) setBusy('')
    }
  }
  const patchData = (extra: Partial<Initial>) => setData((d) => ({ ...d, ...extra }))
  const refresh = async () => patchData(await call<Material>('closet.read'))
  const personCall = async (op: string, args: object = {}, filename = '') => {
    const ctx = await call<ContextData | null>(op, { ...args, epoch: person.epoch }, filename)
    if (ctx) {
      if (ctx.person.epoch !== person.epoch) {
        clearCache()
        setConfig(null)
        setJobId(null)
        setResultId(null)
        setRevision((r) => r + 1)
      }
      patchData(ctx)
    }
    return ctx
  }

  const flushDraft = async () => {
    if (autosave.current !== null) window.clearTimeout(autosave.current)
    autosave.current = null
    if (!dirtyDraft.current) {
      if (pendingSave.current) await pendingSave.current
      return
    }
    const toSave = live.current
    dirtyDraft.current = false
    setWriteState('saving')
    const request = call('draft.save', toSave)
    pendingSave.current = request
    try {
      await request
      if (live.current === toSave) setWriteState('saved')
    } catch (e) {
      if (live.current === toSave) {
        setWriteState('failed')
        dirtyDraft.current = true
      }
      throw e
    } finally {
      if (pendingSave.current === request) pendingSave.current = null
    }
  }
  function change(newDoc: Draft, mode: 'update' | 'history' | 'reset' = 'update') {
    if (mode === 'reset') {
      undoStack.current = []
      redoStack.current = []
    }
    if (mode === 'update') {
      undoStack.current = [...undoStack.current.slice(-39), live.current]
      redoStack.current = []
    }
    live.current = newDoc
    setDraft(newDoc)
    if (!newDoc.look.items.some((r) => r.slot === focus)) setFocus(null)
    if (!newDoc.look.items.some((r) => r.slot === target)) setTarget(null)
    dirtyDraft.current = true
    setWriteState('saving')
    if (autosave.current !== null) window.clearTimeout(autosave.current)
    autosave.current = window.setTimeout(() => {
      void run(flushDraft)
    }, 220)
  }
  function undo(forward = false) {
    const from = forward ? redoStack : undoStack
    const to = forward ? undoStack : redoStack
    const prev = from.current.pop()
    if (prev) {
      to.current.push(live.current)
      change(prev, 'history')
      setFocus(null)
      setTarget(null)
    }
  }
  const update = (next: Look) => change({ ...live.current, look: next })
  const patch = (props: Partial<Look>) => update({ ...live.current.look, ...props })
  function selectSlot(slot: Slot | null, replace = false) {
    setFocus(slot)
    setTarget(replace ? slot : null)
    if (slot && replace) {
      const current = look.items.find((x) => x.slot === slot)?.piece
      if (current) {
        setFilter(current.category)
        setBoardQuery('')
        setPersonalBoard(!isDemo(current))
      }
    }
  }
  async function choose(p: Piece, slot?: Slot, move = false, position?: { x: number; y: number }) {
    try {
      const before = live.current
      if (p.category === 'other' && !slot && !target) {
        show({ kind: 'slot', piece: p })
        return false
      }
      const dest = slot ?? proposedSlot(before.look, p, target)
      const out = putPiece(before.look, p, dest, move)
      if (out.unchanged) {
        selectSlot(out.focus)
        return true
      }
      if (out.conflicts.length) {
        const text = out.conflicts.map((i) => i.piece.name).join('、')
        if (
          !(await confirm(
            '调整穿着层次',
            p.name + ' 会换下' + text + '。这只改变当前草稿，衣橱中的单品会保留。',
            '确认替换',
          ))
        )
          return false
      }
      if (live.current !== before) return false
      const previous = before.look.items.find((x) => x.slot === dest)
      const base = before.base ?? (previous && !move ? before.look : null)
      const placed = position
        ? {
            ...out.look,
            items: out.look.items.map((r) =>
              r.slot === dest
                ? { ...r, ...position }
                : (before.look.items.find((i) => i.slot === r.slot) ?? r),
            ),
          }
        : out.look
      change({ ...before, look: placed, base })
      setFocus(out.focus)
      if (!previous || move) setTarget(null)
      if (data.pieces.length && p.ownership !== 'sample') setPersonalBoard(true)
      return true
    } catch (error) {
      announce(message(error), 'info')
      return false
    }
  }
  function remove(slot: Slot) {
    const r = look.items.find((i) => i.slot === slot)
    if (r?.locked) {
      announce('先解锁这件衣服，再从本套移除。', 'info')
      return
    }
    const next = look.items.filter((i) => i.slot !== slot)
    if (!next.length) change({ look: blank(), base: null, editing: null })
    else patch({ items: next })
    if (focus === slot) setFocus(null)
    if (target === slot) setTarget(null)
  }
  const pin = (slot: Slot) => {
    patch({ items: look.items.map((i) => (i.slot === slot ? { ...i, locked: !i.locked } : i)) })
    if (target === slot) setTarget(null)
  }
  const markBase = () => {
    change({ ...draft, base: plain(look) })
    announce('当前版本已留作对照。接下来可以换一件看看。')
  }
  function switchSource(personal: boolean) {
    setPersonalBoard(personal)
    setFilter('all')
    setBoardQuery('')
    setTarget(null)
  }
  function startBlank() {
    change({ look: blank(), base: null, editing: null })
    setConfig(null)
    selectSlot(null)
    switchSource(data.pieces.length > 0)
    setPage('board')
    show(null)
    announce('已新建空白搭配。撤销可回到上一套。', 'info')
  }
  function openLook(item: Look, id: string | null = null) {
    const snapshot = plain(item)
    change({ look: snapshot, base: snapshot, editing: id })
    switchSource(!sampleOnly(item))
    selectSlot(null)
    show(null)
    setPage('board')
    setConfig(null)
  }
  function showExample() {
    change(starter(data.samples))
    setConfig(null)
    selectSlot(null)
    setFilter('outer')
    setBoardQuery('')
    setPersonalBoard(false)
    setPage('board')
    show(null)
  }
  function startSelected(items: Piece[]) {
    if (!items.length) return
    if (look.items.length || items.length > 1 || items[0].category === 'other') {
      show({ kind: 'assemble', pieces: items })
      return
    }
    const first = items[0]
    const next = putPiece(blank(), first, proposedSlot(blank(), first, null)).look
    change({ look: next, base: null, editing: null })
    setConfig(null)
    selectSlot(null)
    switchSource(!isDemo(first))
    setPage('board')
    show(null)
  }
  async function saveLook(next: Look, overwrite = false) {
    const saved = await call<Saved>('looks.save', {
      look: next,
      id: overwrite ? editing?.id : null,
      revision: overwrite ? editing?.revision : null,
    })
    const value = plain(saved)
    change({ base: value, look: value, editing: saved.id }, 'reset')
    await refresh()
    show(null)
    setActiveShelf('saved')
    announce('已保存「' + saved.name + '」。在搭配册可以再次打开。')
  }
  function toJob(job: string | null, res: string | null = null) {
    setJobId(job)
    setResultId(res)
    setPage('history')
    show(null)
  }
  async function reuse(j?: Job, sceneFirst = false) {
    const isSample = j && j.items.every((i) => i.sampleId)
    if (
      !isSample &&
      !(await confirm(
        '取回当时的衣物',
        '将这次用到的衣物图复制到本机衣橱，已有单品不被覆盖，搭配台使用当时的版本。人物与结果留在原档案里。',
        '取回并搭配',
      ))
    )
      return
    const pieces = await call<Piece[]>('job.recover', { jobId: j?.id, epoch: person.epoch })
    await refresh()
    if (j?.studio) {
      const items = pieces.map((p, i) => ({ ...j.items[i].layout!, piece: p, slot: j.items[i].slot! }))
      const l = { ...blank(), name: j.name, items, paper: j.paper, wear: j.wear! }
      openLook(l)
      setConfig(j.settings)
      if (sceneFirst && j.settings) {
        const samePerson =
          j.settings.source === 'photo'
            ? person.quick?.asset === j.person
            : person.views[j.angle] === j.person
        show({ kind: 'handoff', config: j.settings, sceneFirst: samePerson })
        if (!samePerson) announce('当前人物与原任务不同，请先核对参考照片。', 'info')
        return
      }
    } else {
      startSelected(pieces)
      setShowSamples(false)
      announce('已取回当时的单品。请选择穿着位置或继续搭配。')
      return
    }
    setShowSamples(false)
    announce('衣物已放回搭配台。历史试穿记录保持原样。')
  }
  async function persistPerson(asNew = false) {
    const p = data.person
    const op = p.canSave && !asNew ? 'person.save' : 'person.saveAs'
    const name = p.alias || p.filename.replace(/\.(fitlogic|veylfit|veylfit-person)$/i, '') || '映衣间-人物'
    const ctx = await personCall(op, {}, name + (!p.canSave && p.filename ? '-工作室' : ''))
    if (ctx) announce('已保存 ' + ctx.person.filename)
    return Boolean(ctx)
  }
  async function leaveForm() {
    if (!protectForm) return true
    const yes = await confirm(
      '离开当前建档步骤？',
      '尚未保存的表单和照片标记会丢失。可先取消，点“保存草稿”再离开。',
      '放弃改动',
      true,
    )
    if (yes) setProtectForm(false)
    return yes
  }
  async function protectPerson() {
    if (!(await leaveForm())) return false
    if (!person.dirty) return true
    const choice = await ask(
      '保存人物与试穿记录？',
      '本机衣橱和搭配已单独保留。还未保存到档案的人物更改和试穿记录，离开后将丢失。',
      '保存档案',
      false,
      '不保存',
    )
    return choice === 'alt' || (choice === 'yes' && (await persistPerson()))
  }
  async function changeShortcut(remove = false) {
    const shortcut = person.shortcut
    if (remove) {
      if (
        !shortcut ||
        !(await confirm(
          '取消固定这份档案？',
          '只清除本机记住的文件位置。原档案和试穿记录都保留。',
          '取消固定',
        ))
      )
        return
    } else {
      if (!person.canSave) {
        announce('先保存人物档案，再把它固定到菜单。', 'info')
        return
      }
      if (
        !(await confirm(
          '把「' + person.filename + '」设为常用档案？',
          '这台电脑会记住文件位置，在人物菜单和试穿入口显示文件名。只有你点击时才会打开。' +
            (shortcut ? '这会替换先前的常用入口。' : ''),
          '设为常用',
        ))
      )
        return
    }
    await personCall(remove ? 'person.unpin' : 'person.pin', { id: shortcut?.id, confirm: true })
    announce(remove ? '已取消固定。' : '已固定到人物菜单，下次可以直接打开。')
  }
  async function openPerson(create = false, resume?: 'handoff' | 'photoBoard' | 'history', pinned = false) {
    const pendingForm = protectForm
    if (opening || !(await protectPerson())) return
    setOpening(true)
    let ctx: ContextData | null
    try {
      ctx = pinned
        ? await personCall('person.openShortcut', { id: person.shortcut?.id })
        : await personCall(create ? 'person.new' : 'person.open')
      if (!ctx && pendingForm) setProtectForm(true)
    } catch (e) {
      if (pendingForm) setProtectForm(true)
      throw e
    } finally {
      setOpening(false)
    }
    if (!ctx) return
    const ready = ctx.person.status === 'ready' || !!ctx.person.quick
    show(null)
    if (resume === 'history') {
      setReturnToTry(false)
      setReturnToPhoto(false)
      setPage('history')
    } else if ((returnToTry || resume) && ready) {
      const kind = resume ?? (returnToPhoto ? 'photoBoard' : 'handoff')
      setReturnToTry(false)
      setReturnToPhoto(false)
      setPage('board')
      show({ kind })
    } else {
      if (resume) {
        setReturnToTry(true)
        setReturnToPhoto(resume === 'photoBoard')
      }
      setPage('person')
      setPersonTab('overview')
    }
    if (!create)
      announce('已打开 ' + ctx.person.filename + (ready ? '，可以继续试穿。' : '，可继续补充资料。'))
  }
  function prepare(config?: Config) {
    if (!look.items.length) {
      announce('请先选择想试的衣物。', 'info')
      return
    }
    show({ kind: 'handoff', config })
  }
  function needPerson(tab: PersonTab = 'overview', photo = false) {
    setReturnToPhoto(photo)
    setReturnToTry(true)
    setPersonTab(tab)
    show(null)
    setPage('person')
  }
  async function go(route: Route) {
    if (opening || (page !== route && !(await leaveForm()))) return false
    show(null)
    setPage(route)
    if (route !== 'person') {
      setReturnToTry(false)
      setReturnToPhoto(false)
    }
    return true
  }
  async function requestClose() {
    if (prompt) return
    if (busy || opening) {
      announce('请等当前操作完成后再退出。', 'info')
      return
    }
    if (
      overlay &&
      ['import', 'piece', 'save', 'handoff', 'schedule', 'retry', 'photoBoard', 'assemble'].includes(
        overlay.kind,
      )
    ) {
      if (
        !(await confirm(
          '退出当前编辑？',
          '正在填写的内容尚未提交。确定要结束这次编辑并退出吗？',
          '继续退出',
          true,
        ))
      )
        return
    }
    try {
      await flushDraft()
    } catch (err) {
      if (
        !(await confirm('搭配草稿未保存', message(err) + ' 确定放弃本次草稿并退出吗？', '放弃草稿', true))
      )
        return
    }
    if (await protectPerson()) void call('host.close')
  }
  function afterRestore(lib: LibraryData) {
    patchData(lib)
    if (lib.draft && !dirtyDraft.current && !revision && (!data.pieces.length || !look.items.length)) {
      change(lib.draft, 'reset')
      switchSource(!sampleOnly(lib.draft.look))
    }
    setShowSamples(false)
    setActiveShelf('saved')
  }
  useEffect(() => {
    const close = () => void run(requestClose)
    const onKey = (e: KeyboardEvent) => {
      if (prompt || overlay || busy || opening) return
      const editingText =
        e.target instanceof HTMLElement &&
        (e.target.matches('input,textarea,select') || e.target.isContentEditable)
      const key = e.key.toLowerCase()
      if (e.ctrlKey && !e.altKey) {
        if (key === 's') {
          e.preventDefault()
          if (page === 'person' && personTab === 'input')
            window.dispatchEvent(new Event('veylfit-save-form'))
          else if (page === 'person' || page === 'history' || e.shiftKey) void run(() => persistPerson())
          else if (look.items.length) show({ kind: 'save' })
          else announce('先把衣服放到搭配台。', 'info')
        } else if (key === 'o') {
          e.preventDefault()
          void run(() => openPerson())
        } else if (!editingText && key === 'i' && ['board', 'closet'].includes(page)) {
          e.preventDefault()
          show({ kind: 'import' })
        } else if (!editingText && page === 'board' && ['z', 'y'].includes(key)) {
          e.preventDefault()
          undo(key === 'y' || e.shiftKey)
        }
      } else if (!editingText && key === 'escape' && page === 'board') {
        selectSlot(null)
      } else if (!editingText && key === 'f1') {
        e.preventDefault()
        show({ kind: 'help' })
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('veylfit-close', close)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('veylfit-close', close)
    }
  })
  return {
    ...data,
    patchData,
    page,
    go,
    personTab,
    setPersonTab,
    overlay,
    show,
    focus,
    selectSlot,
    target,
    setTarget,
    notice,
    setNotice,
    prompt,
    finishPrompt,
    announce,
    ask,
    confirm,
    busy,
    setBusy,
    opening,
    run,
    personCall,
    refresh,
    look,
    draft,
    editing,
    change,
    update,
    patch,
    choose,
    remove,
    pin,
    markBase,
    undo,
    canUndo: !!undoStack.current.length,
    canRedo: !!redoStack.current.length,
    writeState,
    flushDraft,
    startBlank,
    openLook,
    showExample,
    startSelected,
    saveLook,
    sampleSets,
    activeShelf,
    setActiveShelf,
    showSamples,
    setShowSamples,
    wardrobeQuery,
    filterBy,
    boardQuery,
    setBoardQuery,
    personalBoard,
    switchSource,
    filter,
    setFilter,
    jobId,
    setJobId,
    resultId,
    setResultId,
    currentJob,
    currentResult,
    toJob,
    reuse,
    persistPerson,
    openPerson,
    changeShortcut,
    config,
    setConfig,
    needPerson,
    returnToTry,
    setReturnToTry,
    returnToPhoto,
    setReturnToPhoto,
    prepare,
    protectForm,
    setProtectForm,
    leaveForm,
    afterRestore,
    closetSize,
    setClosetSize,
    revision,
  }
}

type Studio = ReturnType<typeof useController>
const StudioContext = createContext<Studio | null>(null)
export function Provider({ initial, children }: { initial: Initial; children: ReactNode }) {
  const value = useController(initial)
  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}
export function useStudio() {
  const value = useContext(StudioContext)
  if (!value) throw new Error('工作区尚未打开。')
  return value
}
