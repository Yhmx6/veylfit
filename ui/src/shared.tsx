import {
  useEffect,
  useState,
  useRef,
  useId,
  type ReactNode,
  type ButtonHTMLAttributes,
  type ComponentType,
  type ImgHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Check,
  Search,
  AlertCircle,
  FileImage,
  ChevronDown,
  Info,
  Heart,
  LoaderCircle,
} from 'lucide-react'
import { asset, call, fileTypes, message } from './bridge'
import { useStudio } from './state'
import type { Size, Source } from './types'

export type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>
export function IconButton({
  label,
  children,
  className = '',
  ...props
}: { label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={'icon-button ' + className}
      title={label}
      aria-label={label}
    >
      {children}
    </button>
  )
}
export function Favorite({
  active,
  toggle,
  what = '',
}: {
  active: boolean
  toggle: () => void
  what?: string
}) {
  return (
    <IconButton
      className={'heart' + (active ? ' loved' : '')}
      label={(active ? '取消收藏' : '收藏') + what}
      aria-pressed={active}
      onClick={toggle}
    >
      <Heart size={18} fill={active ? 'currentColor' : 'none'} />
    </IconButton>
  )
}
type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  idKey?: string | null
  space?: Source
  size?: Size
  alt: string
  scaleLazy?: boolean
}
export function Art({
  idKey,
  space = 'closet',
  size = 320,
  alt,
  className,
  scaleLazy = false,
  ...props
}: ImageProps) {
  const [ready, setReady] = useState<{ id: string; src: string; failed?: boolean }>()
  const ref = useRef<HTMLImageElement>(null)
  const id = space + '-' + idKey + '-' + size
  useEffect(() => {
    if (!idKey) return
    let active = true
    let observer: IntersectionObserver | undefined
    const request = () => {
      void asset(space, idKey, size).then(
        (src) => {
          if (active) setReady({ id, src })
        },
        () => {
          if (active) setReady({ id, src: '', failed: true })
        },
      )
    }
    if (scaleLazy && ref.current && window.IntersectionObserver) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect()
            request()
          }
        },
        { rootMargin: '280px' },
      )
      observer.observe(ref.current)
    } else request()
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [id, space, idKey, size, scaleLazy])
  if (ready?.id === id && ready.failed)
    return (
      <span className="missing-art" role="img" aria-label={alt + '预览不可用'}>
        <FileImage size={23} />
        暂时无法预览
      </span>
    )
  const src = ready?.id === id ? ready.src : undefined
  return (
    <img
      {...props}
      ref={ref}
      className={(className || '') + (src ? '' : ' pending-art')}
      src={src}
      alt={alt}
      draggable={false}
    />
  )
}

export function SearchBox({
  value,
  onChange,
  placeholder = '搜索名称、颜色或标签',
  className = '',
}: {
  value: string
  onChange: (q: string) => void
  placeholder?: string
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className={'search ' + className}>
      <Search size={17} />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value && (
        <IconButton
          label="清空搜索"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <X size={16} />
        </IconButton>
      )}
    </div>
  )
}

export function Segmented<K extends string>({
  items,
  value,
  onChange,
  label,
  className = '',
  disabled = false,
}: {
  items: Record<K, string>
  value: K
  onChange: (value: K) => void
  label: string
  className?: string
  disabled?: boolean
}) {
  return (
    <div className={'segmented ' + className} role="group" aria-label={label}>
      {(Object.keys(items) as K[]).map((key) => (
        <button
          key={key}
          type="button"
          disabled={disabled}
          onClick={() => onChange(key)}
          aria-pressed={value === key}
        >
          {items[key]}
        </button>
      ))}
    </div>
  )
}
export function SelectField<K extends string>({
  title,
  value,
  items,
  onChange,
  disabled = false,
  className = '',
  hiddenTitle = false,
}: {
  title: string
  value: K
  items: Record<K, string>
  onChange: (k: K) => void
  disabled?: boolean
  className?: string
  hiddenTitle?: boolean
}) {
  return (
    <label className={'field ' + className}>
      <span className={hiddenTitle ? 'visually-hidden' : ''}>{title}</span>
      <span className="select">
        <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value as K)}>
          {(Object.keys(items) as K[]).map((k) => (
            <option key={k} value={k}>
              {items[k]}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </span>
    </label>
  )
}
export function InputField({
  label,
  value,
  onChange,
  placeholder,
  max = 80,
  autoFocus = false,
  type = 'text',
  hint = '',
  className = '',
  inputMode,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (s: string) => void
  placeholder?: string
  max?: number
  autoFocus?: boolean
  type?: string
  hint?: string
  className?: string
  inputMode?: 'decimal' | 'numeric'
  disabled?: boolean
}) {
  return (
    <label className={'field ' + className}>
      <span>{label}</span>
      <input
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type={type}
        placeholder={placeholder}
        maxLength={max}
        inputMode={inputMode}
      />
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  max = 500,
  rows = 3,
  hint = '',
}: {
  label: string
  value: string
  onChange: (s: string) => void
  placeholder?: string
  max?: number
  rows?: number
  hint?: string
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={max}
        placeholder={placeholder}
        rows={rows}
      />
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function Toggle({
  value,
  onChange,
  children,
  disabled = false,
}: {
  value: boolean
  onChange: (v: boolean) => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <label className={'check' + (disabled ? ' dim' : '')}>
      <input
        type="checkbox"
        disabled={disabled}
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{children}</span>
    </label>
  )
}
export function UploadButton({
  onPick,
  children,
  className = 'button',
  multiple = false,
  disabled = false,
  accept = fileTypes,
}: {
  onPick: (files: File[]) => void
  children: ReactNode
  className?: string
  multiple?: boolean
  disabled?: boolean
  accept?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => ref.current?.click()}>
        {children}
      </button>
      <input
        ref={ref}
        hidden
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const items = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (items.length) onPick(items)
        }}
      />
    </>
  )
}
export function DropArea({
  onFiles,
  children,
  className = '',
}: {
  onFiles: (f: File[]) => void
  children: ReactNode
  className?: string
}) {
  const [hover, setHover] = useState(false)
  return (
    <div
      className={'drop-zone ' + className + (hover ? ' over' : '')}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          e.stopPropagation()
          setHover(true)
          e.dataTransfer.dropEffect = 'copy'
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHover(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setHover(false)
        const files = Array.from(e.dataTransfer.files)
        if (files.length) onFiles(files)
      }}
    >
      {children}
    </div>
  )
}
export function InlineIssue({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (children) ref.current?.focus({ preventScroll: false })
  }, [children])
  if (!children) return null
  return (
    <div className="issue" role="alert" tabIndex={-1} ref={ref}>
      <AlertCircle size={18} />
      <span>{children}</span>
    </div>
  )
}
export function Hint({ children, kind = 'hint' }: { children: ReactNode; kind?: string }) {
  return (
    <div className={'hint ' + kind}>
      <Info size={17} />
      <span>{children}</span>
    </div>
  )
}

export function Empty({
  title,
  note,
  icon: Icon = FileImage,
  children,
}: {
  title: string
  note: string
  icon?: IconType
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <Icon size={38} strokeWidth={1.3} />
      <h3>{title}</h3>
      <p>{note}</p>
      {children && <div className="row wrap center">{children}</div>}
    </div>
  )
}
export function Modal({
  title,
  subtitle,
  children,
  footer,
  onClose,
  className = '',
  closeLabel = '关闭',
  layout = 'dialog',
  hideX = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  className?: string
  closeLabel?: string
  layout?: 'dialog' | 'drawer' | 'wide' | 'lightbox'
  hideX?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null),
    name = useId()
  useEffect(() => {
    const el = ref.current!
    const prior = document.activeElement as HTMLElement | null
    el.showModal()
    const focus = el.querySelector<HTMLElement>('[autofocus], [data-initial-focus]')
    if (focus) focus.focus()
    return () => {
      el.close()
      if (prior?.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'modal ' + layout + ' ' + className}
      aria-labelledby={name}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-main">
        <header className="dialog-head">
          <div>
            <h2 id={name}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {!hideX && (
            <IconButton label={closeLabel} onClick={onClose}>
              <X size={21} />
            </IconButton>
          )}
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-actions">{footer}</footer>}
      </div>
    </dialog>
  )
}
export function GlobalMessages() {
  const s = useStudio(),
    { prompt, notice } = s
  // A modal makes everything outside it inert, including an overlaid notice.
  // Keep its close button in the same top layer as the action being reported.
  const [layer, setLayer] = useState<HTMLElement>(document.body)
  useEffect(() => {
    if (!notice && !s.busy) return
    const sync = () =>
      setLayer(
        Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1) ?? document.body,
      )
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    return () => observer.disconnect()
  }, [notice, s.busy, s.overlay, prompt])
  return (
    <>
      {s.opening && (
        <Modal title="正在打开人物档案" hideX onClose={() => {}} className="prompt">
          <p className="row">
            <LoaderCircle className="spin" size={18} />
            正在本机读取，请稍候…
          </p>
        </Modal>
      )}
      {prompt && (
        <Modal
          title={prompt.title}
          onClose={() => s.finishPrompt('no')}
          className="prompt"
          footer={
            <>
              {prompt.alternative && (
                <button
                  type="button"
                  className="button quiet danger-text left"
                  onClick={() => s.finishPrompt('alt')}
                >
                  {prompt.alternative}
                </button>
              )}
              <button
                type="button"
                data-initial-focus={prompt.danger || undefined}
                className="button"
                onClick={() => s.finishPrompt('no')}
              >
                取消
              </button>
              <button
                type="button"
                className={'button ' + (prompt.danger ? 'danger' : 'primary')}
                onClick={() => s.finishPrompt('yes')}
              >
                {prompt.ok}
              </button>
            </>
          }
        >
          <p>{prompt.body}</p>
        </Modal>
      )}
      {(s.busy || notice) &&
        createPortal(
          <div className="messages" aria-live="polite" aria-atomic="true">
            {s.busy ? (
              <div className="toast">
                <LoaderCircle className="spin" size={18} />
                {s.busy}
              </div>
            ) : notice ? (
              <div
                className={'toast ' + notice.tone}
                key={notice.id}
                role={notice.tone === 'error' ? 'alert' : 'status'}
              >
                {notice.tone === 'error' ? (
                  <AlertCircle size={18} />
                ) : notice.tone === 'ok' ? (
                  <Check size={18} />
                ) : (
                  <Info size={18} />
                )}
                <span>{notice.text}</span>
                <IconButton label="关闭提示" onClick={() => s.setNotice(null)}>
                  <X size={17} />
                </IconButton>
              </div>
            ) : null}
          </div>,
          layer.isConnected ? layer : document.body,
        )}
    </>
  )
}
export function useTask() {
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const lock = useRef(false)
  const work = async <T,>(f: () => Promise<T>) => {
    if (lock.current) return
    lock.current = true
    setRunning(true)
    setError('')
    try {
      return await f()
    } catch (err) {
      setError(message(err))
      return undefined
    } finally {
      lock.current = false
      setRunning(false)
    }
  }
  return { work, running, error, setError }
}
export function CopyButton({
  text,
  children = '复制文字',
  className = 'button',
}: {
  text: string
  children?: ReactNode
  className?: string
}) {
  const s = useStudio()
  return (
    <button
      type="button"
      className={className}
      disabled={!text}
      onClick={() =>
        s.run(async () => {
          await call('host.copy', text)
          s.announce('已复制到系统剪贴板。')
        })
      }
    >
      {children}
    </button>
  )
}
