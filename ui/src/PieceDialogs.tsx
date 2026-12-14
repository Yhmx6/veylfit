import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Plus,
  Crop,
  ArrowRight,
  ArchiveRestore,
  Archive,
  Trash2,
  Layers,
  X,
  ImagePlus,
  Pencil,
  Eye,
  RotateCcw,
  ChevronRight,
  Expand,
  ChevronDown,
} from 'lucide-react'
import { call, parseTags, readPhoto, message } from './bridge'
import {
  Art,
  DropArea,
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
  UploadButton,
  useTask,
} from './shared'
import { useStudio } from './state'
import { LinkedTryons } from './LinkedTryons'
import { PieceEditor } from './EditImage'
import { SplitPhoto } from './SplitPhoto'
import { ScanLine, Shuffle } from 'lucide-react'
import type { Category, Piece, PieceFields, Staged } from './types'
import { categoryNames, isDemo, wearDays, slotNames } from './model'

const seasonNames = ['春', '夏', '秋', '冬']
const colors: Record<string, string> = {
  '#242529': '黑色',
  '#f3f1e9': '白色',
  '#aea9a2': '灰色',
  '#deceb0': '米色',
  '#79462e': '棕色',
  '#892e3d': '酒红',
  '#c57b63': '砖红',
  '#ebba54': '黄色',
  '#5d7858': '绿色',
  '#436285': '蓝色',
  '#785886': '紫色',
}
const types = { flat: '单件平铺或商品图', person: '模特图，只取指定衣物', other: '其他参考' }
export function PieceFieldsForm({
  piece: p,
  patch,
  more = false,
}: {
  piece: PieceFields
  patch: (value: Partial<PieceFields>) => void
  more?: boolean
}) {
  const [detail, setDetail] = useState(more)
  const [tagText, tagsTo] = useState(p.tags.join('、'))
  const s = useStudio()
  const add = async (files: File[]) => {
    const additions: string[] = []
    for (const f of files.slice(0, 3 - p.details.length)) {
      const data = await readPhoto(f)
      const r = await call<Staged>('closet.stage', { data, name: f.name, cut: false })
      const key = r.piece.original
      if ([p.original, p.asset, ...p.details, ...additions].includes(key))
        throw new Error('这张图已在当前单品中。')
      additions.push(key)
    }
    patch({ details: [...p.details, ...additions] })
  }
  return (
    <div className="stack piece-fields">
      <InputField
        label="单品名称"
        value={p.name}
        max={80}
        placeholder="例如，深蓝直筒裤"
        onChange={(name) => patch({ name })}
      />
      <div className="grid-two">
        <SelectField
          title="品类"
          value={p.category}
          items={categoryNames}
          onChange={(category) => patch({ category })}
        />
        <SelectField
          title="状态"
          value={p.ownership as 'owned' | 'wish'}
          items={{ owned: '已拥有', wish: '想买' }}
          onChange={(ownership) => patch({ ownership })}
        />
      </div>
      <div className="field">
        <span>
          主要颜色 <small>只用于查找和参考</small>
        </span>
        <div className="row color-input wrap">
          {Object.entries(colors).map(([v, name]) => (
            <button
              type="button"
              key={v}
              aria-label={name}
              className="swatch"
              aria-pressed={p.color === v}
              style={{ background: v }}
              title={name}
              onClick={() => patch({ color: v })}
            />
          ))}
          <label className="custom-color" title="自选颜色" style={{ background: p.color }}>
            <input
              type="color"
              aria-label="自选颜色"
              value={p.color}
              onChange={(e) => patch({ color: e.target.value })}
            />
            <Pencil size={13} />
          </label>
        </div>
      </div>
      <label className="field">
        <span>
          季节 <small>可多选</small>
        </span>
        <span className="row seasons">
          {seasonNames.map((k) => (
            <button
              key={k}
              type="button"
              className="button small"
              aria-pressed={p.seasons.includes(k)}
              onClick={() =>
                patch({
                  seasons: p.seasons.includes(k) ? p.seasons.filter((x) => k !== x) : [...p.seasons, k],
                })
              }
            >
              {k}
            </button>
          ))}
        </span>
      </label>
      <InputField
        label="标签"
        placeholder="通勤、周末、亚麻"
        value={tagText}
        max={160}
        onChange={(text) => {
          tagsTo(text)
          patch({ tags: parseTags(text) })
        }}
      />
      <TextField
        label="试穿时要保留的细节"
        value={p.note}
        onChange={(note) => patch({ note })}
        max={800}
        rows={2}
        placeholder="例如，灯芯绒领口、袖口纽扣、裤腿弧形明线"
        hint="会写入试穿要求，请勿填写私人信息。"
      />
      <button
        type="button"
        className="text-action more-details"
        aria-expanded={detail}
        onClick={() => setDetail(!detail)}
      >
        {detail ? '收起其他资料' : '照片类型、品牌、尺码与细节图'}
        <ChevronDown size={16} />
      </button>
      {detail && (
        <>
          <SelectField
            title="主图内容"
            items={types}
            value={p.sourceType}
            onChange={(sourceType) => patch({ sourceType })}
          />
          <div className="grid-two">
            <InputField label="品牌" value={p.brand} max={60} onChange={(brand) => patch({ brand })} />
            <InputField
              label="标注尺码"
              value={p.labelSize}
              max={32}
              onChange={(labelSize) => patch({ labelSize })}
            />
          </div>
          <InputField
            label="购入日期（选填）"
            type="date"
            value={p.purchase}
            onChange={(purchase) => patch({ purchase })}
          />
          <div className="field">
            <span>
              同件衣物的细节 <small>{p.details.length} / 3</small>
            </span>
            <div className="detail-strip">
              {p.details.map((hash, i) => (
                <div className="detail-thumb" key={hash}>
                  <Art idKey={hash} alt={'补充参考 ' + (i + 1)} />
                  <IconButton
                    label="移除此细节图"
                    onClick={() => patch({ details: p.details.filter((k) => k !== hash) })}
                  >
                    <X />
                  </IconButton>
                </div>
              ))}
              {p.details.length < 3 && (
                <UploadButton
                  className="add-detail"
                  multiple
                  onPick={(files) => s.run(() => add(files), '添加细节图…')}
                >
                  <Plus size={20} />
                  补充图片
                </UploadButton>
              )}
            </div>
            <small>可以补背面、领口、图案。其他衣物从“导入单品”添加。</small>
          </div>
        </>
      )}
    </div>
  )
}

function EditPreview({
  piece: p,
  patch,
}: {
  piece: PieceFields
  patch: (delta: Partial<PieceFields>) => void
}) {
  const [editing, edit] = useState(false)
  const [original, viewOriginal] = useState(false)
  return (
    <div className="edit-preview">
      <div className="edit-main-art" key={p.asset + (original ? 'o' : 'e')}>
        <Art idKey={original ? p.original : p.asset} size={960} alt={p.name} />
        {p.original !== p.asset && (
          <button
            className="button small original-check"
            aria-pressed={original}
            onClick={() => viewOriginal(!original)}
          >
            <Eye />
            {original ? '回到处理后' : '查看原图'}
          </button>
        )}
      </div>
      <div className="row center wrap">
        <button className="button small" onClick={() => edit(true)}>
          <Crop />
          裁切与抠图
        </button>
        {p.original !== p.asset && (
          <button
            className="button small quiet"
            onClick={() => {
              viewOriginal(false)
              patch({ asset: p.original })
            }}
          >
            <RotateCcw />
            恢复原图
          </button>
        )}
      </div>
      {editing && (
        <PieceEditor
          original={p.original}
          assetKey={p.asset}
          close={() => edit(false)}
          onDone={(value) => {
            viewOriginal(false)
            patch(value)
          }}
        />
      )}
    </div>
  )
}

export function ImportDialog({ initial }: { initial?: File[] }) {
  const s = useStudio(),
    task = useTask()
  const [rows, setRows] = useState<Staged[]>([])
  const [index, pick] = useState(0)
  const [bad, errors] = useState<string[]>([])
  const [auto, setAuto] = useState(true)
  const [progress, setProgress] = useState('')
  const [batchCategory, setBatchCategory] = useState<Category | 'keep'>('keep')
  const [batchOwn, setBatchOwn] = useState<'owned' | 'wish'>('owned')
  const [batch, setBatch] = useState(false)
  const [split, setSplit] = useState(false)
  const starting = useRef(false)
  const abort = useRef(false)
  const selected = rows[index]
  const apply = (value: Partial<Staged>) =>
    setRows((all) => all.map((r, n) => (n === index ? { ...r, ...value } : r)))
  const patch = (value: Partial<PieceFields>) => apply({ piece: { ...selected.piece, ...value } })
  const count = rows.filter((r) => !r.skip).length
  async function importFiles(raw: File[]) {
    if (!raw.length || task.running) return
    abort.current = false
    const files = raw.slice(0, Math.max(0, 50 - rows.length))
    if (files.length !== raw.length) s.announce('一次可整理 50 件，请保存后再添加剩余图片。', 'info')
    const staged = [...rows],
      failed = [...bad]
    let first = true
    try {
      for (let i = 0; i < files.length; i++) {
        if (abort.current) break
        const f = files[i]
        setProgress('整理 ' + (i + 1) + ' / ' + files.length)
        try {
          const prepared = await call<Staged>('closet.stage', {
            data: await readPhoto(f),
            name: f.name,
            cut: auto,
          })
          prepared.file = f.name
          prepared.piece.ownership = batchOwn
          if (batchCategory !== 'keep') prepared.piece.category = batchCategory
          else if (s.filter !== 'all' && s.personalBoard && prepared.piece.category === 'other')
            prepared.piece.category = s.filter
          if (staged.some((e) => e.piece.original === prepared.piece.original))
            prepared.duplicate = 'staged'
          if (prepared.duplicate) prepared.skip = true
          staged.push(prepared)
          if (first) {
            pick(staged.length - 1)
            first = false
          }
          setRows([...staged])
        } catch (err) {
          failed.push(f.name + '　' + message(err))
          errors([...failed])
        }
      }
    } finally {
      setProgress('')
    }
  }
  useEffect(() => {
    if (!starting.current && initial?.length) {
      starting.current = true
      void task.work(() => importFiles(initial))
    }
    return () => {
      abort.current = true
    }
  }, [])
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? [])
      if (files.length && !task.running) {
        e.preventDefault()
        void task.work(() => importFiles(files))
      }
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  })
  async function exit() {
    if (task.running) {
      abort.current = true
      return
    }
    if (
      rows.length &&
      count &&
      !(await s.confirm(
        '结束这次导入？',
        '这批还未保存的衣物会从预览中移除，磁盘上的原图不受影响。',
        '放弃导入',
        true,
      ))
    )
      return
    await call('closet.cancel')
    s.show(null)
  }
  async function save(andWear: boolean) {
    const invalid = rows.findIndex((r) => !r.skip && !r.piece.name.trim())
    if (invalid >= 0) {
      pick(invalid)
      throw new Error('请为这件衣物填写名称。')
    }
    const items = rows
      .filter((r) => !r.skip)
      .map((r) => ({ ...r.piece, allowDuplicate: !!r.allowDuplicate }))
    const result = await call<Piece[]>('closet.save', { pieces: items })
    await s.refresh()
    s.setShowSamples(false)
    s.switchSource(true)
    s.filterBy('')
    s.show(null)
    if (andWear) s.startSelected(result)
    if (!andWear || (!s.look.items.length && result.length === 1 && result[0].category !== 'other'))
      s.announce('已添加 ' + result.length + ' 件到我的衣橱。')
  }
  const control = (
    <UploadButton
      className={'button ' + (rows.length ? '' : 'primary')}
      onPick={(files) => task.work(() => importFiles(files))}
      disabled={task.running || rows.length >= 50}
      multiple
    >
      <ImagePlus />
      {rows.length ? '再选几张' : '选择衣物照片'}
    </UploadButton>
  )
  return (
    <Modal
      layout="wide"
      title="导入单品"
      className="import-dialog"
      onClose={() => void exit()}
      subtitle="一张图可以拆成多件。一件衣服的背面、领口等补充图，在该件资料里添加。"
      footer={
        <>
          <div className="row left">
            {progress ? (
              <>
                <span className="muted">{progress}</span>
                <button
                  className="text-action"
                  onClick={() => {
                    abort.current = true
                  }}
                >
                  停止
                </button>
              </>
            ) : (
              <Toggle value={auto} onChange={setAuto}>
                新照片自动抠图
              </Toggle>
            )}
          </div>
          {rows.length > 0 ? (
            <>
              <button
                type="button"
                className="button"
                disabled={!count || task.running}
                onClick={() => task.work(() => save(false))}
              >
                只存入衣橱
              </button>
              <button
                type="button"
                className="button primary"
                disabled={!count || task.running}
                onClick={() => task.work(() => save(true))}
              >
                保存 {count} 件并搭配
                <ArrowRight />
              </button>
            </>
          ) : (
            <button className="button" onClick={() => void exit()}>
              取消
            </button>
          )}
        </>
      }
    >
      <DropArea onFiles={(files) => task.work(() => importFiles(files))} className="import-view">
        <InlineIssue>{task.error}</InlineIssue>
        {bad.length > 0 && (
          <div className="import-errors scroll">
            {bad.map((e, i) => (
              <p key={i}>{e}</p>
            ))}
          </div>
        )}
        {!rows.length ? (
          <div className="import-empty">
            <div className="illustration-trio">
              {['counter-jacket', 'counter-tee', 'counter-pants'].map((k) => (
                <Art key={k} idKey={s.samples.find((x) => x.id === 'example-' + k)?.asset} alt="" />
              ))}
            </div>
            <h3>{task.running ? '正在整理衣物…' : '把衣物照片拖到这里'}</h3>
            <p>支持 JPG、PNG 和 WebP，每张不超过 30 MiB。也可以粘贴截图。</p>
            {control}
            <small>照片只在本机处理，软件不会自动上传。</small>
          </div>
        ) : (
          <>
            <div className="import-toolbar row wrap">
              {control}
              <button
                className="button"
                disabled={task.running || rows.length >= 50}
                onClick={() => setSplit(true)}
              >
                <ScanLine />
                同图拆件
              </button>
              <button
                className="button quiet"
                aria-pressed={batch}
                disabled={task.running}
                onClick={() => setBatch(!batch)}
              >
                <Layers />
                统一设置
              </button>
              <span className="muted small-text right">
                已选 {count} / {rows.length} 件
              </span>
            </div>
            {batch && (
              <div className="row wrap batch-apply">
                <SelectField
                  title="所有品类"
                  hiddenTitle
                  value={batchCategory}
                  items={{ keep: '保留各自品类', ...categoryNames }}
                  onChange={setBatchCategory}
                />
                <Segmented
                  items={{ owned: '已拥有', wish: '想买' }}
                  value={batchOwn}
                  onChange={setBatchOwn}
                  label="统一归属"
                />
                <button
                  className="button small"
                  onClick={() =>
                    setRows(
                      rows.map((r) =>
                        r.skip
                          ? r
                          : {
                              ...r,
                              piece: {
                                ...r.piece,
                                category: batchCategory === 'keep' ? r.piece.category : batchCategory,
                                ownership: batchOwn,
                              },
                            },
                      ),
                    )
                  }
                >
                  应用到已选单品
                </button>
              </div>
            )}
            <div className="strip scroll">
              {rows.map((r, i) => (
                <button
                  className={'strip-item ' + (r.skip ? 'skipped' : '')}
                  key={i}
                  aria-label={'检查 ' + r.piece.name}
                  aria-pressed={i === index}
                  onClick={() => pick(i)}
                >
                  <Art idKey={r.piece.asset} size={128} alt="" />
                  {r.skip ? <span>跳过</span> : i === index ? <Check size={14} /> : null}
                </button>
              ))}
            </div>
            {selected && (
              <fieldset
                disabled={task.running}
                className="image-pair"
                key={index + '-' + selected.piece.original + '-' + String(selected.allowDuplicate)}
              >
                <div className="sticky-photo">
                  <EditPreview piece={selected.piece} patch={patch} />
                  {selected.duplicate ? (
                    <Hint kind="warn">
                      {selected.duplicate === 'staged'
                        ? '这批里已有同一张图，默认跳过。'
                        : '衣橱中已有相同的图片，默认跳过。'}
                      {selected.duplicate !== 'staged' && (
                        <button
                          className="text-action"
                          onClick={() => {
                            const old = s.pieces.find((p) => p.id === selected.duplicate)
                            if (old)
                              void s.run(async () => {
                                if (
                                  count &&
                                  !(await s.confirm(
                                    '查看已有单品？',
                                    '退出后未保存的导入预览会关闭。',
                                    '查看单品',
                                  ))
                                )
                                  return
                                await call('closet.cancel')
                                s.show({ kind: 'piece', piece: old })
                              })
                          }}
                        >
                          查看已有单品
                        </button>
                      )}
                    </Hint>
                  ) : (
                    <small className="muted">{selected.notice || '照片已在本机准备好。'}</small>
                  )}
                  <Toggle
                    value={!selected.skip}
                    onChange={(v) => apply({ skip: !v, allowDuplicate: !!selected.duplicate && v })}
                  >
                    {selected.duplicate ? '将这张图作为另一件保存' : '把这件加入衣橱'}
                  </Toggle>
                </div>
                <PieceFieldsForm piece={selected.piece} patch={patch} />
              </fieldset>
            )}
          </>
        )}
      </DropArea>
      {split && selected && (
        <SplitPhoto
          row={selected}
          close={() => setSplit(false)}
          save={(pieces) => {
            if (rows.length - 1 + pieces.length > 50)
              throw new Error('这批最多可保存 50 件。请减少选区后再试。')
            setRows((current) => [...current.slice(0, index), ...pieces, ...current.slice(index + 1)])
            setSplit(false)
            s.announce('已经拆成 ' + pieces.length + ' 件。请逐件检查缩略图。')
          }}
        />
      )}
    </Modal>
  )
}

export function PieceDialog({ item, editImmediately = false }: { item: Piece; editImmediately?: boolean }) {
  const s = useStudio(),
    task = useTask()
  const live = s.pieces.find((p) => p.id === item.id)
  const fromHistory = !!live && item.revision !== live.revision
  const [editing, setEditing] = useState(editImmediately && !!live && !isDemo(item))
  const [p, setP] = useState<Piece>({ ...item, ...((!fromHistory && live) || {}) })
  const [picture, view] = useState(p.asset)
  const [zoom, setZoom] = useState(false)
  const update = (value: Partial<PieceFields>) => setP((old) => ({ ...old, ...value }))
  const related = s.looks.filter((l) => l.items.some((row) => row.piece.id === p.id))
  const relatedDemo = isDemo(p)
    ? s.sampleSets.filter((l) => l.items.some((row) => row.piece.id === p.id))
    : []
  const inUse = s.look.items.find((r) => r.piece.id === p.id)
  const active = live ?? p
  const exit = async () => {
    if (
      editing &&
      JSON.stringify(p) !== JSON.stringify(item) &&
      !(await s.confirm('放弃还没保存的单品资料？', '关闭后将保留衣橱中的原版本。', '放弃改动', true))
    )
      return
    if (editing) await call('closet.cancel')
    s.show(null)
  }
  async function save() {
    const [saved] = await call<Piece[]>('closet.save', { pieces: [p] })
    setP(saved)
    view(saved.asset)
    setEditing(false)
    await s.refresh()
    s.announce('单品已更新。之前保存的搭配与试穿记录仍保留当时版本。')
  }
  async function patch(changes: Partial<Piece>) {
    await call('closet.change', { ids: [p.id], changes })
    await s.refresh()
    if (changes.archived !== undefined) {
      s.show(null)
      s.announce(changes.archived ? '已归档，可从已归档中恢复。' : '已移回衣橱。')
    }
  }
  async function remove() {
    if (
      !(await s.confirm(
        '从衣橱彻底删除？',
        '不会删除磁盘原件。搭配、穿着安排、草稿及人物档案中引用的副本会保留。',
        '删除单品',
        true,
      ))
    )
      return
    const kept = await call<{ keptByLook: boolean }>('closet.delete', {
      kind: 'piece',
      id: p.id,
      confirm: true,
    })
    s.show(null)
    await s.refresh()
    s.announce(kept.keptByLook ? '已从衣橱移除，现有搭配仍在使用当时的图片。' : '已从衣橱删除。')
  }
  if (editing)
    return (
      <Modal
        layout="wide"
        title="编辑单品"
        subtitle="修改只影响衣橱，之前的搭配和试穿不会被覆盖。"
        onClose={() => void exit()}
        footer={
          <>
            <button className="button" onClick={() => void exit()}>
              取消
            </button>
            <button className="button primary" disabled={task.running} onClick={() => task.work(save)}>
              保存修改
            </button>
          </>
        }
      >
        <InlineIssue>{task.error}</InlineIssue>
        <div className="image-pair">
          <div className="sticky-photo">
            <EditPreview piece={p} patch={update} />
            <UploadButton
              className="text-action"
              onPick={(files) =>
                task.work(async () => {
                  const res = await call<Staged>('closet.stage', {
                    data: await readPhoto(files[0]),
                    name: files[0].name,
                    cut: true,
                  })
                  update({ asset: res.piece.asset, original: res.piece.original, color: res.piece.color })
                })
              }
            >
              <ImagePlus size={16} />
              更换主图
            </UploadButton>
          </div>
          <PieceFieldsForm piece={p} patch={update} more />
        </div>
      </Modal>
    )
  return (
    <Modal
      title={p.name}
      layout="drawer"
      className="piece-sheet"
      subtitle={
        isDemo(p)
          ? '示例单品 · 不计入个人衣橱'
          : p.archived
            ? '已归档'
            : p.ownership === 'wish'
              ? '想买'
              : '已拥有'
      }
      onClose={() => void exit()}
      footer={
        <>
          {live && !fromHistory && (
            <button
              className="button"
              onClick={() => {
                setP(live)
                setEditing(true)
              }}
            >
              <Pencil />
              编辑资料
            </button>
          )}
          {live?.archived ? (
            <button className="button primary" onClick={() => task.work(() => patch({ archived: false }))}>
              <ArchiveRestore />
              恢复
            </button>
          ) : (
            <button
              className="button primary"
              onClick={() =>
                task.work(async () => {
                  if (await s.choose(p, undefined, !!inUse && inUse.piece.revision !== p.revision)) {
                    s.switchSource(!isDemo(p))
                    s.show(null)
                    await s.go('board')
                  }
                })
              }
            >
              {!inUse && p.category === 'other'
                ? '选择穿着品类'
                : inUse && inUse.piece.revision === p.revision
                  ? '回到这套搭配'
                  : inUse
                    ? '用这一版搭配'
                    : s.target
                      ? '替换当前单品'
                      : '加入搭配'}
              <ArrowRight />
            </button>
          )}
        </>
      }
    >
      <div className="stack">
        <InlineIssue>{task.error}</InlineIssue>
        {fromHistory && (
          <Hint>
            正在查看当时的版本。
            <button className="text-action" onClick={() => s.show({ kind: 'piece', piece: active })}>
              打开衣橱新版
            </button>
          </Hint>
        )}
        <button className="detail-photo" onClick={() => setZoom(true)} aria-label="放大衣物">
          <Art idKey={picture} alt={p.name} size={960} />
          <Expand size={18} />
        </button>
        {(p.details.length > 0 || p.original !== p.asset) && (
          <div className="strip scroll">
            {Array.from(new Set([p.asset, p.original, ...p.details])).map((key, i) => (
              <button
                className="strip-item"
                key={key}
                aria-pressed={key === picture}
                onClick={() => view(key)}
              >
                <Art
                  idKey={key}
                  size={128}
                  alt={i === 0 ? '主图' : key === p.original ? '原图' : '细节图'}
                />
              </button>
            ))}
          </div>
        )}
        <div className="row between">
          <h3 className="row">
            <i className="color-dot" style={{ background: p.color }} />
            {p.tone} · {categoryNames[p.category]}
          </h3>
          {live && (
            <Favorite
              active={live.favorite}
              toggle={() => void task.work(() => patch({ favorite: !live.favorite }))}
            />
          )}
        </div>
        <div className="piece-info">
          <div>
            <span>照片</span>
            <strong>{types[p.sourceType]}</strong>
          </div>
          {!!p.seasons.length && (
            <div>
              <span>适合季节</span>
              <strong>{p.seasons.join(' · ')}</strong>
            </div>
          )}
          {p.brand && (
            <div>
              <span>品牌</span>
              <strong>{p.brand}</strong>
            </div>
          )}
          {p.labelSize && (
            <div>
              <span>标注尺码</span>
              <strong>{p.labelSize}</strong>
            </div>
          )}
          {p.purchase && (
            <div>
              <span>购入日期</span>
              <strong>{p.purchase}</strong>
            </div>
          )}
          {!isDemo(p) && (
            <div>
              <span>已记录穿着</span>
              <strong>{wearDays(s.plans, p.id)} 天</strong>
            </div>
          )}
          {!!p.tags.length && (
            <div>
              <span>标签</span>
              <strong>{p.tags.join(' · ')}</strong>
            </div>
          )}
        </div>
        {p.note && (
          <div className="stack tiny-gap">
            <h4>试穿时要保留</h4>
            <p className="muted small-text">{p.note}</p>
          </div>
        )}
        <section className="stack small-gap">
          <div className="row between wrap">
            <h3>用过它的搭配 · {related.length + relatedDemo.length}</h3>
            {!active.archived && p.category !== 'other' && (
              <button className="text-action" onClick={() => s.show({ kind: 'suggest', anchor: p })}>
                <Shuffle size={16} />
                一衣多搭
              </button>
            )}
          </div>
          {!related.length && !relatedDemo.length ? (
            <p className="muted small-text">用这件保存一套搭配后，就会出现在这里。</p>
          ) : (
            [...related, ...relatedDemo].map((l) => (
              <button className="related-look" key={l.id} onClick={() => s.show({ kind: 'look', look: l })}>
                <span>{l.name}</span>
                <span className="related-strip">
                  {l.items.map((i) => (
                    <Art key={i.slot} alt="" size={128} idKey={i.piece.asset} />
                  ))}
                </span>
                <ChevronRight size={16} />
              </button>
            ))
          )}
        </section>
        <LinkedTryons piece={p} />
        {live && (
          <div className="row between">
            {live.archived ? (
              <button className="text-action danger-text" onClick={() => task.work(remove)}>
                <Trash2 size={16} />
                从衣橱删除
              </button>
            ) : (
              <button
                className="text-action quiet"
                onClick={() => task.work(() => patch({ archived: true }))}
              >
                <Archive size={16} />
                归档单品
              </button>
            )}
            {live.ownership === 'wish' && (
              <button
                className="text-action"
                onClick={() =>
                  task.work(async () => {
                    await patch({ ownership: 'owned' })
                    update({ ownership: 'owned' })
                  })
                }
              >
                标为已拥有
              </button>
            )}
          </div>
        )}
      </div>
      {zoom && (
        <Modal title={p.name} layout="lightbox" onClose={() => setZoom(false)} className="solo-image">
          <Art idKey={picture} size={1600} alt={p.name} />
        </Modal>
      )}
    </Modal>
  )
}

export function SlotDialog({ piece }: { piece: Piece }) {
  const s = useStudio(),
    task = useTask()
  const [remember, enable] = useState(true)
  const types = ['top', 'outer', 'mid', 'bottom', 'dress', 'shoes', 'bag', 'extra', 'set'] as const
  const apply = async (slot: (typeof types)[number]) => {
    let item = piece
    if (remember) {
      const category = slot === 'mid' ? 'top' : slot
      const saved = await call<Piece[]>('closet.save', { pieces: [{ ...piece, category }] })
      item = saved[0]
      await s.refresh()
    }
    if (await s.choose(item, slot)) {
      s.switchSource(true)
      s.show(null)
      await s.go('board')
    } else if (remember) {
      s.show(null)
    }
  }
  return (
    <Modal
      title="这件穿在哪里？"
      subtitle="这张照片还没有品类。选好位置，就能放进当前搭配。"
      onClose={() => s.show(null)}
    >
      <div className="stack">
        <InlineIssue>{task.error}</InlineIssue>
        <div className="row">
          <Art idKey={piece.asset} alt="" className="slot-thumb" size={128} />
          <strong>{piece.name}</strong>
        </div>
        <div className="grid-three slot-buttons">
          {types.map((key) => {
            const old = s.look.items.find((row) => row.slot === key)
            return (
              <button
                key={key}
                className="button"
                disabled={old?.locked || task.running}
                onClick={() => task.work(() => apply(key))}
              >
                <span>{slotNames[key]}</span>
                {old && <small>{old.locked ? '已固定' : '替换本套同类'}</small>}
              </button>
            )
          })}
        </div>
        <Toggle value={remember} onChange={enable}>
          同时更新这件衣服在衣橱里的品类
        </Toggle>
      </div>
    </Modal>
  )
}
