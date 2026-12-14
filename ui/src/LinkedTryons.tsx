import { useState } from 'react'
import { ChevronRight, Check, Clock3 } from 'lucide-react'
import { Art } from './shared'
import { cnDate } from './bridge'
import { useStudio } from './state'
import type { Job, JobItem, Look, Piece } from './types'

// Match identities and placement, never search by title. This section is
// derived at display time from the open archive only, never saved to a look.
const samePiece = (piece: Piece, item: JobItem) =>
  item.pieceId === piece.id ||
  item.sampleId === piece.id ||
  (!!item.sourceKey && item.sourceKey === piece.asset)

export function sameSet(look: Look, job: Job) {
  return (
    job.studio &&
    look.items.length === job.items.length &&
    look.items.every((r) => job.items.some((t) => r.slot === t.slot && samePiece(r.piece, t)))
  )
}

export function LinkedTryons({ piece, look }: { piece?: Piece; look?: Look }) {
  const s = useStudio()
  const [expanded, more] = useState(false)
  const all = s.jobs.filter((job) =>
    piece ? job.items.some((i) => samePiece(piece, i)) : look && sameSet(look, job),
  )
  if (!all.length) return null
  return (
    <section className="stack small-gap linked-tryons">
      <div className="row between wrap">
        <h3>
          {piece ? '用它试过' : '同一组衣物的试穿'} · {all.length}
        </h3>
        <small className="muted">当前人物档案</small>
      </div>
      {(expanded ? all : all.slice(0, 3)).map((job) => {
        const chosen = [...job.results].reverse().find((r) => r.status === 'accepted') ?? job.results.at(-1)
        const old = job.items.some((i) => {
          const p = piece ?? look?.items.find((r) => r.slot === i.slot)?.piece
          return p && samePiece(p, i) && i.revision != null && p.revision !== i.revision
        })
        const item = (piece && job.items.find((i) => samePiece(piece, i))) || job.items[0]
        return (
          <button
            key={job.id}
            type="button"
            className="linked-job"
            onClick={() => s.toJob(job.id, chosen?.id ?? null)}
          >
            <Art space="person" idKey={item.asset} size={128} alt="" scaleLazy />
            <div className="grow">
              <strong className="clip">
                {job.settings ? s.choices.scenes[job.settings.scene].label : job.name} ·{' '}
                {s.choices.angles[job.angle]}
              </strong>
              <small className="clip">
                {cnDate(job.created)}
                {old ? ' · 单品版本有变化' : ''}
              </small>
            </div>
            <span className={'row tight' + (chosen?.status === 'accepted' ? ' green' : ' muted')}>
              {chosen?.status === 'accepted' ? <Check size={15} /> : <Clock3 size={14} />}
              {chosen ? job.results.length + ' 张' : '待导回'}
            </span>
            <ChevronRight size={14} />
          </button>
        )
      })}
      {all.length > 3 && (
        <button className="text-action" onClick={() => more(!expanded)}>
          {expanded ? '收起' : '显示其余 ' + (all.length - 3) + ' 条'}
        </button>
      )}
    </section>
  )
}
