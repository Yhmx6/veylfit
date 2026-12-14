import { useEffect, useRef, useState } from 'react'
import {
  RotateCcw,
  UserRound,
  ImagePlus,
  Eye,
  EyeOff,
  ArrowRight,
  Scan,
  Undo2,
  Save,
  Download,
  ArrowLeftRight,
  BookOpen,
  LockKeyhole,
  Pin,
  Repeat,
} from 'lucide-react'
import { Art, Empty, Hint, IconButton, Modal, Segmented, SelectField } from './shared'
import { asset, call, loadImage, message, usefulName } from './bridge'
import { useStudio } from './state'
import { checkDifference, plain, sampleOnly, slotName } from './model'
import { ItemTools, Paper } from './Paper'
import { PhotoShelf } from './PhotoShelf'
import {
  defaultPositions,
  dimensions,
  onPhoto,
  renderOverlay,
  type Anchors,
  type Placement,
} from './photoLayout'
import type { Look, Piece, Slot, View } from './types'

type Photo = { id: string; ratio: number; src: string; origin: Placement; auto: boolean }
type Arrangement = { positions: Placement; opacity: number }
type Wardrobe = { look: Look; reference: Look | null; editing: string | null }

// Only the adopted outfit is sent back to the flat lay. Photo coordinates
// and opacity belong to the photo, never to a garment or the shared wardrobe.
export function PhotoBoard({ initialView }: { initialView?: View }) {
  const s = useStudio()
  const photos = { ...s.person.views, ...(s.person.quick ? { photo: s.person.quick.asset } : {}) }
  const preferred = initialView ?? s.config?.angle
  const [key, setKey] = useState<View>(
    preferred && photos[preferred]
      ? preferred
      : photos.front
        ? 'front'
        : photos.photo
          ? 'photo'
          : (Object.keys(photos)[0] as View) || 'photo',
  )
  const [image, setImage] = useState<Photo>()
  const [mode, display] = useState<'one' | 'pair' | 'original'>('one')
  const [rack, browse] = useState<Slot | 'all' | null>(null)
  const [focus, pick] = useState<Slot | null>(null)
  const [hidden, toggle] = useState<Slot[]>([])
  const [error, warn] = useState('')
  const [current, dress] = useState<Wardrobe>(() => ({
    look: s.look,
    reference: s.draft.base && checkDifference(s.draft.base, s.look).length ? s.draft.base : null,
    editing: s.draft.editing,
  }))
  const [arrangement, align] = useState<Arrangement>()
  const setups = useRef(new Map<string, Arrangement>())
  const history = useRef<Arrangement[]>([])
  const outfitHistory = useRef<Wardrobe[]>([])
  const id = photos[key]
  const saved = id ? s.person.alignment[id] : null
  const { look, reference } = current
  const changed = look !== s.look
  const left = mode === 'pair',
    original = mode === 'original'
  const diff = reference ? checkDifference(reference, look) : []
  const oneChange = diff.length === 1 ? diff[0] : null

  useEffect(() => {
    if (!id) return
    let active = true
    setImage(undefined)
    warn('')
    void (async () => {
      const src = await asset('person', id, 1600)
      const img = await loadImage(src)
      const ratio = img.naturalWidth / img.naturalHeight
      const anchors = await call<Anchors | null>('person.anchors', { key: id, epoch: s.person.epoch })
      if (!active) return
      const origin = defaultPositions(anchors, ratio)
      history.current = []
      setImage({ id, src, ratio, origin, auto: !!anchors })
      align(
        setups.current.get(id) ?? {
          positions: { ...origin, ...saved?.positions },
          opacity: saved?.opacity ?? 91,
        },
      )
      pick(null)
    })().catch((e) => {
      if (active) warn(message(e))
    })
    return () => {
      active = false
    }
  }, [id])

  const changePositions = (next: Arrangement, step = true) => {
    if (!id || !arrangement) return
    if (step) history.current = [...history.current.slice(-24), arrangement]
    setups.current.set(id, next)
    align(next)
  }
  const update = (next: Look) => {
    if (!arrangement) return
    const positions = { ...arrangement.positions }
    for (const item of next.items) positions[item.slot] = { ...dimensions(item), locked: item.locked }
    changePositions({ ...arrangement, positions })
  }
  const positions = arrangement?.positions
  const opacity = arrangement?.opacity ?? 91
  const visible = positions ? onPhoto(look, positions, hidden) : look
  const opposite = reference && positions ? onPhoto(reference, positions, hidden) : { ...look, items: [] }
  const focused = visible.items.find((i) => i.slot === focus)
  const edit = {
    active: focus,
    pick,
    commit: update,
    onPhoto: true,
    remove: (slot: Slot) => {
      pick(null)
      toggle((list) => [...list, slot])
    },
    toggle: (slot: Slot) =>
      update({
        ...visible,
        items: visible.items.map((r) => (r.slot === slot ? { ...r, locked: !r.locked } : r)),
      }),
    help: (t: string) => s.announce(t, 'info'),
  }
  const changeLook = (item: Look, editing: string | null, ref = reference ?? look) => {
    if (item === look) return
    outfitHistory.current = [...outfitHistory.current.slice(-25), current]
    dress({ look: item, editing, reference: ref })
    pick(null)
    toggle([])
    display('pair')
  }
  function usePiece(p: Piece) {
    const row = look.items.find((i) => i.slot === rack)
    if (!row || row.locked || (row.piece.id === p.id && row.piece.revision === p.revision)) return
    const items = look.items.map((i) => (i.slot === row.slot ? { ...i, piece: p } : i))
    changeLook({ ...look, items }, current.editing)
  }
  function useLook(item: Look) {
    changeLook(item, s.looks.find((l) => l === item)?.id ?? null)
  }
  function undoLook() {
    const last = outfitHistory.current.pop()
    if (!last) return
    dress(last)
    toggle([])
    pick(null)
    if (rack && rack !== 'all' && !last.look.items.some((i) => i.slot === rack && !i.locked)) browse(null)
  }
  function browseRack(slot: Slot | 'all') {
    if (original) display('one')
    pick(null)
    browse(slot)
  }
  function adopt(tryOn = false) {
    if (changed) {
      s.change({ look: plain(look), base: plain(reference ?? s.look), editing: current.editing })
      s.selectSlot(null)
      s.switchSource(!sampleOnly(look))
      s.setConfig(
        s.config ? { ...s.config, advice: undefined, includeFace: false, color: 'preserve' } : null,
      )
      if (!tryOn) s.announce('已带回搭配台。可保存为新搭配，也可以撤销。')
    }
    s.show(tryOn ? { kind: 'handoff', reference: key } : null)
  }
  async function cancel() {
    if (rack) {
      browse(null)
      return
    }
    if (
      changed &&
      !(await s.confirm(
        '放弃刚试的搭配？',
        '搭配台仍保留进入比色前的衣物。想带回刚选的款式，请选择“采用这套”。',
        '放弃换款',
        true,
      ))
    )
      return
    s.show(null)
  }
  async function remember() {
    if (!positions) return
    const rows = onPhoto(look, positions, []).items.map((i) => ({ ...dimensions(i), slot: i.slot }))
    await s.personCall('person.align', { key: id, positions: rows, opacity })
    s.announce('已记住这张照片的摆放位置。记得再保存一次人物档案。')
  }
  async function saveCard() {
    if (!id || !image || !visible.items.length) return
    const note = left ? '保存左右两张含本人照片的平面比色对照。' : '保存当前含本人照片的平面比色图。'
    if (
      !(await s.confirm(
        '保存含本人照片的图片？',
        note + '图片会注明平面比色，隐藏的图层不会导出。请选择私人保存位置。',
        '另存图片',
      ))
    )
      return
    const data = await renderOverlay(image.src, left ? [opposite, visible] : [visible], opacity)
    if (await call('board.image', { data }, usefulName(look.name) + (left ? '-并排比色' : '-平面比色')))
      s.announce('比色示意已保存。')
  }
  const onView = (v: typeof mode) => {
    display(v)
    pick(null)
    if (v === 'original') browse(null)
  }
  const ready = image && image.id === id && arrangement
  const photosList = Object.fromEntries(
    Object.keys(photos).map((k) => [k, s.choices.angles[k as View]]),
  ) as Record<View, string>
  return (
    <Modal
      title="在照片上比色"
      layout="lightbox"
      className="photo-board"
      subtitle="可以换单件，也能换整套。平面比色只看颜色与构图，无法判断实际合身程度。"
      onClose={() => void cancel()}
      footer={
        <>
          {!rack && (
            <button className="button quiet left" onClick={() => void cancel()}>
              {changed ? '放弃换款' : '回到平铺图'}
            </button>
          )}
          {ready && (
            <button
              className="button"
              disabled={original || !visible.items.length}
              onClick={() => s.run(saveCard)}
            >
              <Download />
              {left ? '导出比色对照' : '导出比色图'}
            </button>
          )}
          {ready && changed && (
            <button className="button" onClick={() => adopt()}>
              采用这套
            </button>
          )}
          {ready && (
            <button className="button primary" onClick={() => adopt(true)}>
              {changed ? '采用并准备试穿' : '准备正式试穿'}
              <ArrowRight />
            </button>
          )}
        </>
      }
    >
      {!id ? (
        <Empty
          title="先选一张本人照片"
          note="用一张获准使用的全身照，就能在本机预览、换款、并排比色。照片不会自动上传。"
          icon={UserRound}
        >
          <button className="button primary" onClick={() => s.needPerson('quick', true)}>
            <ImagePlus />
            选择全身照
          </button>
          {s.person.shortcut && !s.person.shortcut.active && (
            <button className="button" onClick={() => s.run(() => s.openPerson(false, 'photoBoard', true))}>
              <span className="clip">常用 · {s.person.shortcut.filename}</span>
            </button>
          )}
          <button
            className="button"
            onClick={() =>
              s.run(async () => {
                await s.openPerson(false, 'photoBoard')
              })
            }
          >
            打开档案
          </button>
        </Empty>
      ) : !ready ? (
        <Empty
          icon={Scan}
          title={error ? '这张照片未能打开' : '正在本机定位肩部和腰部'}
          note={error || '如果未能定位，可以自行放置衣物。'}
        >
          {error && Object.keys(photos).length > 1 && (
            <SelectField title="更换人物照" items={photosList} value={key} onChange={setKey} />
          )}
        </Empty>
      ) : (
        <div className="photo-composition">
          <section className="photo-main">
            <div className="row photo-toolbar">
              <Segmented
                label="比色视图"
                value={mode}
                items={{ one: '当前搭配', pair: '并排看', original: '人物原照' }}
                onChange={onView}
              />
              <div className="row tight right">
                <IconButton
                  label="撤销上次换款"
                  disabled={!outfitHistory.current.length}
                  onClick={undoLook}
                >
                  <Undo2 />
                </IconButton>
                {left && reference && (
                  <button
                    className="button small"
                    title="交换 A 和 B"
                    onClick={() => {
                      browse(null)
                      changeLook(reference, null, look)
                    }}
                  >
                    <Repeat />
                    交换
                  </button>
                )}
                <button
                  className="button small"
                  onClick={() => {
                    dress({ ...current, reference: look })
                    display('pair')
                    pick(null)
                    s.announce('已留在左侧。换款后可以和它对照。')
                  }}
                >
                  <Pin />
                  留作对照
                </button>
              </div>
            </div>
            <div className={'paper-wrap' + (left ? ' photo-pair' : '')}>
              {left && (
                <div className="photo-column">
                  <h3 className="clip">
                    <i>A</i>
                    {oneChange?.before?.name ?? (reference ? usefulName(reference.name) : '人物原照')}
                  </h3>
                  <Paper
                    look={opposite}
                    size={960}
                    underlay={image.src}
                    ratio={image.ratio}
                    fade={opacity / 100}
                    shadow={false}
                  />
                </div>
              )}
              <div className="photo-column">
                {left && (
                  <h3 className="clip">
                    <i>B</i>
                    {oneChange?.after?.name ?? usefulName(look.name)} <small>当前</small>
                  </h3>
                )}
                <Paper
                  look={original ? { ...look, items: [] } : visible}
                  size={960}
                  edit={original ? undefined : edit}
                  underlay={image.src}
                  ratio={image.ratio}
                  fade={opacity / 100}
                  shadow={false}
                />
              </div>
              {focused && !original && <ItemTools item={focused} edit={edit} look={visible} />}
            </div>
            {hidden.length ? (
              <p className="photo-warning">
                暂时隐藏了 {hidden.length} 层。正式试穿仍会使用整套清单。
                <button className="text-action" onClick={() => toggle([])}>
                  全部显示
                </button>
              </p>
            ) : (
              <p className="muted small-text photo-help">
                {left
                  ? '两边按相同位置叠放。拖动右侧衣物可以同步调整。'
                  : '拖动衣物调整位置，点选后可缩放、旋转或改图层。'}
                换款只在采用后带回搭配台。
              </p>
            )}
          </section>
          {rack ? (
            <PhotoShelf
              slot={rack}
              look={look}
              close={() => browse(null)}
              replace={usePiece}
              open={useLook}
            />
          ) : (
            <aside className="stack scroll photo-basics">
              <div className="row between">
                <h3>
                  本套清单 <small>{look.items.length} 件</small>
                </h3>
                <button className="button small" onClick={() => browseRack('all')}>
                  <BookOpen />
                  换整套
                </button>
              </div>
              {Object.keys(photos).length > 1 && (
                <SelectField title="人物照" items={photosList} value={key} onChange={setKey} />
              )}
              <div className="photo-layers">
                {look.items.map((row) => (
                  <div key={row.slot} className={'row tight' + (row.slot === focus ? ' active' : '')}>
                    <button
                      className="grow"
                      disabled={hidden.includes(row.slot)}
                      onClick={() => {
                        if (original) display('one')
                        pick(row.slot)
                      }}
                    >
                      <Art idKey={row.piece.asset} size={128} alt="" />
                      <span className="clip">{row.piece.name}</span>
                    </button>
                    {row.locked ? (
                      <IconButton
                        label={row.piece.name + '已固定，点此解锁换款'}
                        onClick={() => {
                          changeLook(
                            {
                              ...look,
                              items: look.items.map((i) =>
                                i.slot === row.slot ? { ...i, locked: false } : i,
                              ),
                            },
                            current.editing,
                          )
                          browseRack(row.slot)
                        }}
                      >
                        <LockKeyhole />
                      </IconButton>
                    ) : (
                      <IconButton
                        label={'换' + slotName(row.slot, look) + '款式'}
                        onClick={() => browseRack(row.slot)}
                      >
                        <ArrowLeftRight />
                      </IconButton>
                    )}
                    <IconButton
                      label={(hidden.includes(row.slot) ? '显示' : '隐藏') + row.piece.name}
                      onClick={() => {
                        toggle((old) =>
                          old.includes(row.slot) ? old.filter((x) => x !== row.slot) : [...old, row.slot],
                        )
                        pick(null)
                      }}
                    >
                      {hidden.includes(row.slot) ? <EyeOff /> : <Eye />}
                    </IconButton>
                  </div>
                ))}
              </div>
              <label className="field">
                <span>衣物不透明度 · {opacity}%</span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={opacity}
                  onChange={(e) =>
                    changePositions({ ...arrangement, opacity: Number(e.target.value) }, false)
                  }
                />
              </label>
              <div className="row between">
                <button
                  className="button small"
                  disabled={!history.current.length}
                  onClick={() => {
                    const last = history.current.pop()
                    if (last) changePositions(last, false)
                  }}
                >
                  <Undo2 />
                  撤销位置
                </button>
                <button
                  className="button small"
                  onClick={() => {
                    changePositions({ positions: image.origin, opacity: 91 })
                    toggle([])
                    pick(null)
                  }}
                >
                  <RotateCcw />
                  重新排好
                </button>
              </div>
              <button type="button" className="button" onClick={() => s.run(remember)}>
                <Save />
                为这张照片记住位置
              </button>
              <Hint>
                {saved
                  ? '可沿用已保存的位置。'
                  : image.auto
                    ? '已按肩、髋和脚踝的大致位置摆放。'
                    : '未能清晰定位身体，已按常见位置摆放。'}
                位置随人物档案保存，不影响平铺排版。
              </Hint>
              {saved && (
                <button
                  className="text-action quiet"
                  onClick={() =>
                    s.run(async () => {
                      await s.personCall('person.align', { key: id, positions: null })
                      changePositions({ positions: image.origin, opacity: 91 })
                      toggle([])
                      pick(null)
                      s.announce('已清除记住的位置。')
                    })
                  }
                >
                  清除这张照片的摆放记录
                </button>
              )}
            </aside>
          )}
        </div>
      )}
    </Modal>
  )
}
