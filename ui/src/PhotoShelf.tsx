import { useState } from 'react'
import { ArrowLeft, Check, Shirt } from 'lucide-react'
import { Art, Empty, SearchBox, Segmented } from './shared'
import { useStudio } from './state'
import { allowedSlots, includesLook, includesPiece, isDemo, sampleOnly, slotName } from './model'
import { Paper } from './Paper'
import type { Look, Piece, Slot } from './types'

export function PhotoShelf({
  slot,
  look,
  close,
  replace,
  open,
}: {
  slot: Slot | 'all'
  look: Look
  close: () => void
  replace: (p: Piece) => void
  open: (item: Look) => void
}) {
  const s = useStudio()
  const row = look.items.find((i) => i.slot === slot)
  const single = !!row
  const [origin, setOrigin] = useState<'personal' | 'example'>(
    (
      row
        ? isDemo(row.piece) || !s.pieces.some((p) => !p.archived && allowedSlots(p).includes(row.slot))
        : !s.looks.length
    )
      ? 'example'
      : 'personal',
  )
  const [query, search] = useState('')
  const demo = origin === 'example'
  const list = (demo ? s.sampleSets : s.looks).filter((item) => includesLook(item, query))
  const picks = row
    ? (demo ? s.samples : s.pieces)
        .filter(
          (p) =>
            !p.archived &&
            p.category !== 'other' &&
            allowedSlots(p).includes(row.slot) &&
            !look.items.some((i) => i.slot !== row.slot && i.piece.id === p.id) &&
            includesPiece(p, query),
        )
        .sort(
          (a, b) => Number(b.category === row.piece.category) - Number(a.category === row.piece.category),
        )
    : []
  const count = single ? picks.length : list.length
  return (
    <aside className="photo-picker" aria-label="照片比色换款">
      <div className="stack small-gap">
        <div className="row between">
          <button className="text-action quiet" onClick={close}>
            <ArrowLeft size={16} />
            返回清单
          </button>
          <h3>{row ? '换' + slotName(row.slot, look) : '换整套'}</h3>
        </div>
        <Segmented
          label="款式来源"
          items={{ personal: single ? '我的衣橱' : '我的搭配', example: single ? '示例单品' : '示例搭配' }}
          value={origin}
          onChange={(x) => {
            setOrigin(x)
            search('')
          }}
        />
        <SearchBox
          value={query}
          onChange={search}
          placeholder={single ? '查衣物、颜色或标签' : '查搭配、衣物或标签'}
        />
        <p className="muted small-text">
          {single ? '点选即预览。新款会沿用这一层的位置。' : '整套切换会带上它自己的固定项和穿法。'}
          确认采用前，搭配台保持原样。
        </p>
      </div>
      {count ? (
        <div className="photo-shelf-grid scroll" key={origin}>
          {row
            ? picks.map((p) => {
                const active = row.piece.id === p.id && row.piece.revision === p.revision
                return (
                  <button
                    key={p.id}
                    aria-pressed={active}
                    title={p.name}
                    onClick={() => replace(p)}
                    aria-label={'比色换为' + p.name}
                  >
                    <span className="photo-tile">
                      <Art idKey={p.asset} alt="" scaleLazy />
                      {active ? (
                        <span className="check-mark">
                          <Check size={13} />
                        </span>
                      ) : p.ownership === 'wish' ? (
                        <span className="mini-note">想买</span>
                      ) : null}
                    </span>
                    <span className="clip">{p.name}</span>
                  </button>
                )
              })
            : list.map((item) => (
                <button
                  key={item.id}
                  onClick={() => open(item)}
                  aria-label={'比色试试' + item.name}
                  aria-pressed={look === item}
                >
                  <Paper look={item} lazy size={128} />
                  <span className="clip">{item.name}</span>
                  <small>
                    {item.items.length} 件{sampleOnly(item) ? ' · 示例' : ''}
                  </small>
                </button>
              ))}
        </div>
      ) : (
        <Empty
          icon={Shirt}
          title={query ? '没有搜索结果' : single ? '没有同位置的单品' : '还没有保存的搭配'}
          note={
            query
              ? '换一个关键词试试。'
              : single
                ? '可换用示例，或先将新衣服存入我的衣橱。'
                : '可以从示例中挑一套试试。'
          }
        >
          {query ? (
            <button className="button" onClick={() => search('')}>
              清除搜索
            </button>
          ) : (
            !demo && (
              <button className="button" onClick={() => setOrigin('example')}>
                看看示例
              </button>
            )
          )}
        </Empty>
      )}
      <button className="button" onClick={close}>
        完成选择
      </button>
    </aside>
  )
}
