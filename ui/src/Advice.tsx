import { useEffect, useState } from 'react'
import { ArrowRight, Check, ChevronDown, Copy, Download, FileInput, MessageCircle } from 'lucide-react'
import { Art, CopyButton, Hint, InlineIssue, Modal, TextField, UploadButton, useTask } from './shared'
import { useStudio } from './state'
import { call, message } from './bridge'
import type { Advice, Config, Handoff, Look } from './types'
import { hasLayer } from './model'

type Consultation = { files: Handoff['files']; ticket: string; prompt: string; template: object }
export function AdviceControl({
  look,
  config,
  change,
}: {
  look: Look
  config: Config
  change: (v: Partial<Config>) => void
}) {
  const [editing, open] = useState(false),
    s = useStudio()
  const a = config.advice
  const advice = []
  if (hasLayer(look, 'outer') && (hasLayer(look, 'mid') || hasLayer(look, 'top')))
    advice.push('对照肩线和袖笼，检查内搭会不会在腋下堆叠。')
  if (look.wear.coat === 'closed' && hasLayer(look, 'outer'))
    advice.push('留意门襟有没有横向拉扯。即使画面能合上，也不能确认实际松紧。')
  if (hasLayer(look, 'bottom') && look.wear.tuck === 'tucked' && hasLayer(look, 'top'))
    advice.push('比较塞进腰头后，衣摆是否自然，有没有丢掉裤腰细节。')
  if (hasLayer(look, 'bag')) advice.push('包带和手部可能遮住衣服，确认关键图案仍可见。')
  if (config.pose === 'seat') advice.push('坐着时面料有自然褶皱，不应把腹部压平。')
  if (!advice.length) advice.push('观察肩、腰、下摆附近的面料是否自然。衣物轮廓不等于身体轮廓。')
  return (
    <div className="advice">
      {a && (
        <div className="advice-used">
          <strong>已参考文字建议 · {s.choices.fits[a.recommended]}</strong>
          <p>{a.reason}</p>
          <button className="text-action" onClick={() => change({ advice: undefined, fit: 'regular' })}>
            移除本次建议
          </button>
        </div>
      )}
      <button className="text-action quiet" onClick={() => open(true)}>
        <MessageCircle size={16} />
        松量怎么看，或导入文字建议
        <ChevronDown size={14} />
      </button>
      {editing && (
        <AdviceDialog
          tips={advice}
          look={look}
          config={config}
          close={() => open(false)}
          apply={(value) => {
            change({ advice: value, fit: value.recommended })
            open(false)
          }}
        />
      )}
    </div>
  )
}

function AdviceDialog({
  look,
  config,
  tips,
  close,
  apply,
}: {
  look: Look
  config: Config
  tips: string[]
  close: () => void
  apply: (a: Advice) => void
}) {
  const s = useStudio(),
    task = useTask()
  const [direction, transfer] = useState<'local' | 'export' | 'import'>('local')
  const [input, type] = useState('')
  const [offer, setOffer] = useState<Advice>()
  const [bundle, set] = useState<Consultation>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (direction !== 'export') return
    let current = true
    setError('')
    void call<Consultation>('advice.preview', { look, config, epoch: s.person.epoch })
      .then((x) => {
        if (current) set(x)
      })
      .catch((e) => {
        if (current) setError(message(e))
      })
    return () => {
      current = false
    }
  }, [direction, look, config, s.person.epoch])
  async function exportBundle() {
    if (!bundle) return
    if (
      await call(
        'advice.export',
        { look, config, ticket: bundle.ticket, epoch: s.person.epoch },
        '映衣间-松量判断',
      )
    ) {
      s.announce('已保存判断素材。需要时请自行交给工具作文字分析。')
      transfer('import')
    }
  }
  const request = bundle ? bundle.prompt + '\n\n返回格式\n' + JSON.stringify(bundle.template, null, 2) : ''
  function write(text: string) {
    setOffer(undefined)
    type(text)
    task.setError('')
  }
  return (
    <Modal
      title="松量参考"
      subtitle="松量指衣服和身体之间留出的空间。这里帮助观察穿着观感，不推断品牌尺码。"
      onClose={close}
      className="text-modal"
      footer={
        <>
          <button className="button quiet left" onClick={close}>
            返回穿法
          </button>
          {direction === 'local' && (
            <button className="button primary" onClick={close}>
              <Check />
              按自己的偏好继续
            </button>
          )}
          {direction === 'export' && (
            <>
              <CopyButton text={request}>
                <Copy />
                复制要求
              </CopyButton>
              <button
                className="button primary"
                disabled={!bundle || task.running}
                onClick={() => task.work(exportBundle)}
              >
                <Download />
                导出判断包
              </button>
            </>
          )}
          {direction === 'import' && (
            <button
              className="button primary"
              disabled={task.running || !input.trim()}
              onClick={() =>
                task.work(async () => {
                  if (offer) apply(offer)
                  else
                    setOffer(
                      await call<Advice>('advice.import', {
                        look,
                        config,
                        json: input,
                        epoch: s.person.epoch,
                      }),
                    )
                })
              }
            >
              {offer ? '采用建议' : '核对返回内容'}
              <ArrowRight />
            </button>
          )}
        </>
      }
    >
      <div className="stack">
        <nav className="page-tabs" aria-label="建议方式">
          {(['local', 'export', 'import'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={direction === k}
              onClick={() => {
                transfer(k)
                task.setError('')
                setError('')
              }}
            >
              {{ local: '看这套', export: '导出判断包', import: '导入文字建议' }[k]}
            </button>
          ))}
        </nav>
        <InlineIssue>{task.error || error}</InlineIssue>
        {direction === 'local' ? (
          <>
            <div className="strip scroll retry-images">
              {look.items.map((i) => (
                <Art key={i.slot} alt={i.piece.name} idKey={i.piece.asset} size={128} />
              ))}
            </div>
            <h3>这套可以留意的地方</h3>
            <ul className="advice-tips">
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <Hint>
              以上是根据穿法列出的本机提示。若需要额外分析，可手动导出文字判断包，没有这一步也能继续。
            </Hint>
          </>
        ) : direction === 'export' ? (
          <>
            <Hint kind="warn">
              判断包只带选定的人物照、各件主图、判断要求和返回格式。自行决定是否交给外部工具。
            </Hint>
            <div className="strip scroll retry-images">
              {bundle?.files.map((f) => (
                <Art key={f.name} idKey={f.asset} alt={f.title} space={f.space} size={128} />
              ))}
            </div>
            <pre>{request || '正在组织判断要求…'}</pre>
          </>
        ) : (
          <>
            <UploadButton
              className="button"
              accept=".json,application/json"
              onPick={(files) =>
                task.work(async () => {
                  if (files[0].size > 32000)
                    throw new Error('文字建议文件过大，请只导入判断包对应的 JSON。')
                  write(await files[0].text())
                })
              }
            >
              <FileInput />
              读取 JSON 文件
            </UploadButton>
            <TextField
              label="也可粘贴当前判断包对应的返回内容"
              value={input}
              onChange={write}
              max={16000}
              rows={6}
              placeholder="保留 JSON 中的版本、用途和对应标识。"
            />
            {offer && (
              <div className="stack small-gap">
                <h3>建议 · {s.choices.fits[offer.recommended]}</h3>
                <p>{offer.reason}</p>
                <p>{offer.construction}</p>
                <small className="muted">
                  采用后仍可手动改选松量。
                  {config.mode === 'faithful'
                    ? '实物模式只参考偏好，不采用改版要求。'
                    : '服装建议会写入试穿要求，身体与配色授权优先。'}
                </small>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
