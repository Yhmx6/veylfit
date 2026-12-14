import type { Size, Source } from './types'

interface Reply {
  id: number
  ok: boolean
  result: unknown
  cancelled?: boolean
  error?: string
  event?: string
}
interface Host {
  postMessage(request: [number, string, string, string]): void
  addEventListener(type: 'message', fn: (event: MessageEvent<Reply>) => void): void
}
const host = (window as unknown as { chrome?: { webview?: Host } }).chrome?.webview
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (err: Error) => void }>()
let sequence = 0
host?.addEventListener('message', ({ data }) => {
  if (data.event === 'request-close') {
    window.dispatchEvent(new Event('veylfit-close'))
    return
  }
  const task = pending.get(data.id)
  if (!task) return
  pending.delete(data.id)
  if (data.ok) task.resolve(data.cancelled ? null : data.result)
  else task.reject(new Error(data.error || '操作未完成，请重试。'))
})

export function call<T = boolean>(op: string, args: unknown = {}, filename = ''): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (!host) {
      reject(new Error('请从映衣间 Windows 应用打开工作区。'))
      return
    }
    const id = ++sequence
    pending.set(id, { resolve: (v) => resolve(v as T), reject })
    try {
      host.postMessage([id, op, JSON.stringify(args), filename.slice(0, 100)])
    } catch (err) {
      pending.delete(id)
      reject(err)
    }
  })
}

export function readPhoto(file: File): Promise<string> {
  if (!file.size || file.size > 30 * 1024 * 1024)
    return Promise.reject(new Error('图片为空或超过 30 MiB。'))
  if (
    !/\.(?:png|jpeg|jpg|webp)$/iu.test(file.name) &&
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
  )
    return Promise.reject(new Error('请选择 JPG、PNG 或 WebP 图片。'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('无法读取这张图片。请换一个文件。'))
    reader.readAsDataURL(file)
  })
}

const cache = new Map<string, Promise<string>>()
// The standalone getting-started guide loads only published sample artwork.
export function provideExamples(sources: Record<string, string>) {
  for (const [key, url] of Object.entries(sources))
    for (const size of [128, 320, 640, 960, 1600, 2400])
      cache.set('closet/' + size + '/' + key, Promise.resolve(url))
}
export function asset(space: Source, key: string, size: Size = 320) {
  const name = space + '/' + size + '/' + key
  const saved = cache.get(name)
  if (saved) return saved
  const next = call<string>('media.get', { space, key, size }).catch((err) => {
    cache.delete(name)
    throw err
  })
  cache.set(name, next)
  if (cache.size > 160) cache.delete(cache.keys().next().value!)
  return next
}
export function clearCache() {
  cache.clear()
}
export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片预览失效，请重新选择。'))
    img.src = src
  })
}
export const fileTypes = 'image/png,image/jpeg,image/webp,.jpg,.jpeg,.png,.webp'
export const cnDate = (raw: string, withTime = false) => {
  if (!raw || raw === 'example') return '示例'
  const time = new Date(raw)
  if (!Number.isFinite(time.valueOf())) return raw.slice(0, 10)
  return (
    time.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }) +
    (withTime
      ? ' ' + time.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
      : '')
  )
}
export const dayString = (d = new Date()) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((v, i) => (i ? String(v).padStart(2, '0') : String(v)))
    .join('-')
export const serial = (v: number) => String(v).padStart(2, '0')
export const message = (err: unknown) => (err instanceof Error ? err.message : '操作没有完成，请重试。')
export const usefulName = (value: string) => value.trim() || '未命名搭配'
export const parseTags = (s: string) =>
  Array.from(
    new Set(
      s
        .split(/[\s,，、#]+/gu)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  )
export const pngLabel = (n: string) => n.replace(/[\\/:*?"<>|]/g, '-').slice(0, 66)
