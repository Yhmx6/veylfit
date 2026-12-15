import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { App } from './App'
import { Provider } from './state'
import type { Initial } from './types'
import { call, message } from './bridge'

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch(error: Error) {
    console.error('界面更新未完成', error.name)
  }
  render() {
    if (this.state.error)
      return (
        <main className="startup">
          <h1>工作区显示遇到问题</h1>
          <p>点击下方按钮重新读取本机内容，不会更改已保存的档案。</p>
          <button className="button primary" onClick={() => this.setState({ error: false })}>
            重新打开工作区
          </button>
        </main>
      )
    return this.props.children
  }
}
function Start() {
  const [initial, setInitial] = useState<Initial | null>(null)
  const [error, fail] = useState('')
  function read() {
    fail('')
    void call<Initial>('bootstrap')
      .then(setInitial)
      .catch((e) => fail(message(e)))
  }
  useEffect(read, [])
  return initial ? (
    <Provider initial={initial}>
      <App />
    </Provider>
  ) : (
    <main className="startup">
      <h1>映衣间</h1>
      {error ? (
        <>
          <p>{error}</p>
          <button className="button" onClick={read}>
            重试
          </button>
        </>
      ) : (
        <p role="status">正在打开本机衣橱…</p>
      )}
    </main>
  )
}
document.addEventListener('dragover', (e) => e.preventDefault())
document.addEventListener('drop', (e) => e.preventDefault())
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Start />
  </ErrorBoundary>,
)
