import { useState } from 'react'
import { ImagePlus, Check, ArrowRight, LockKeyhole } from 'lucide-react'
import { useStudio } from './state'
import { Art, Hint, UploadButton, InlineIssue, DropArea, Toggle, useTask } from './shared'
import { readPhoto, loadImage } from './bridge'

export function QuickPhoto({ onDone, compact = false }: { onDone: () => void; compact?: boolean }) {
  const s = useStudio()
  const { work, error, running, setError } = useTask()
  const [preview, setPreview] = useState('')
  const [confirmed, confirm] = useState(false)
  const [permission, allow] = useState(false)
  const [aspect, ratio] = useState(0)
  async function choose(files: File[]) {
    if (files.length !== 1) throw new Error('请只选择一张本人的着装全身照。')
    const src = await readPhoto(files[0])
    const image = await loadImage(src)
    if (
      image.naturalWidth * image.naturalHeight > 25000000 ||
      Math.min(image.naturalWidth, image.naturalHeight) < 300
    )
      throw new Error('请使用短边至少 300 像素、总计不超过 2500 万像素的清晰照片。')
    ratio(image.naturalWidth / image.naturalHeight)
    setPreview(src)
    confirm(false)
    allow(false)
  }
  async function accept() {
    if (!preview || !confirmed || !permission) throw new Error('请先核对照片并确认两项说明。')
    const context = await s.personCall('person.photo', { data: preview, confirm: true })
    if (context) {
      setPreview('')
      s.announce('已确认单张参考。保存人物档案后可以下次继续。')
      onDone()
    }
  }
  const old = s.person.quick
  return (
    <div className={'quick-photo' + (compact ? ' mini' : '')}>
      <DropArea
        onFiles={(files) => work(() => choose(files))}
        className={'photo-drop' + (preview || old ? ' has-photo' : '')}
      >
        {preview ? (
          <img alt="待确认的本人照片" src={preview} />
        ) : old ? (
          <Art idKey={old.asset} alt="已确认的单张照片" space="person" size={960} />
        ) : (
          <UploadButton className="pick-photo" onPick={(files) => work(() => choose(files))}>
            <div className="person-outline" aria-hidden="true">
              <svg width="138" height="192" viewBox="0 0 138 192" fill="none">
                <path
                  d="M26 8H9v18m103-18h17v18M9 166v18h17m103-18v18h-17"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M69 21c8 0 12 6 12 13 0 6-3 12-7 14v4l17 5 8 22 6 18-8 3-16-30v30l4 28 3 38H76l-7-52-7 52H50l3-38 4-28V70l-16 30-8-3 6-18 8-22 17-5v-4c-4-2-7-8-7-14 0-7 4-13 12-13Z"
                  fill="#decec0"
                  stroke="#9e8878"
                  strokeWidth="1.55"
                />
                <path
                  d="M47 58l8 17m36-17-8 17M57 97h24m-29 59h11m12 0h11"
                  stroke="#ad9180"
                  strokeWidth="2"
                />
              </svg>
            </div>
            <strong>选择全身照</strong>
            <span>或把照片拖到这里</span>
          </UploadButton>
        )}
        {old && !preview && (
          <span className="photo-done">
            <Check size={15} />
            已确认
          </span>
        )}
      </DropArea>
      <div className="stack quick-guide">
        <div className="stack tiny-gap">
          <h3>{old && !preview ? '已选好本人照片' : '用一张全身照开始'}</h3>
          <p className="muted small-text">只用照片中的角度作为参考，没有几何估计或侧面重建。</p>
        </div>
        <InlineIssue>{error}</InlineIssue>
        {!old || preview ? (
          <ul className="photo-tips">
            <li>近期、单人，头到脚完整入镜。</li>
            <li>自然站立，双手可见，避免俯拍和遮挡。</li>
            <li>穿普通合身衣物，不用裸露或刻意收腹。</li>
          </ul>
        ) : null}
        <div className="row wrap">
          <UploadButton className="button" disabled={running} onPick={(files) => work(() => choose(files))}>
            <ImagePlus />
            {preview || old ? '换一张照片' : '选择照片'}
          </UploadButton>
          {preview && (
            <button
              className="button quiet"
              onClick={() => {
                setPreview('')
                setError('')
              }}
            >
              取消选择
            </button>
          )}
          {old && !preview && (
            <button
              className="text-action quiet"
              onClick={() =>
                work(async () => {
                  if (
                    !(await s.confirm(
                      '移除单张参考？',
                      '已使用这张照片的历史任务仍保留当时的图片。旧档案、外部导出包和磁盘原件不受影响。',
                      '移除参考',
                      true,
                    ))
                  )
                    return
                  await s.personCall('person.forget')
                  s.announce('已移除当前的单张参考。')
                })
              }
            >
              移除参考
            </button>
          )}
        </div>
        {preview && (
          <>
            {aspect > 1.2 && <Hint kind="warn">这是一张较宽的照片，请再看一下人物是否足够清晰。</Hint>}
            <Toggle value={permission} onChange={allow}>
              照片为已获使用授权的成年本人照片。
            </Toggle>
            <Toggle value={confirmed} onChange={confirm}>
              我确认人脸、身形与着装清楚，可用于本次试穿。
            </Toggle>
            <button
              className="button primary"
              disabled={!confirmed || !permission || running}
              onClick={() => work(accept)}
            >
              <Check />
              {running ? '正在本机保存…' : '确认使用这张照片'}
            </button>
          </>
        )}
        {!preview && old && !compact && (
          <button className="button primary" onClick={onDone}>
            继续搭配
            <ArrowRight />
          </button>
        )}
        <div className="privacy-line">
          <LockKeyhole size={15} />
          处理在本机完成，应用不会上传。导出前可核对要交出的照片。
        </div>
      </div>
    </div>
  )
}
