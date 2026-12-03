import { useState, type FormEvent } from 'react'

interface Props {
  onSuccess: () => void
}

export function PasswordGate({ onSuccess }: Props) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || body?.ok === false) {
        throw new Error(body?.error || '密码错误')
      }
      setPassword('')
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="gate">
      <div className="gate-card">
        <p className="brand">麦悠悠</p>
        <h1 className="gate-title">养生师排钟看板</h1>
        <p className="gate-sub">请输入访问密码后查看排钟</p>
        <form className="gate-form" onSubmit={onSubmit}>
          <label className="field">
            <span className="field-label">访问密码</span>
            <input
              className="gate-input"
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              required
              disabled={busy}
            />
          </label>
          {error ? <p className="gate-error">{error}</p> : null}
          <button type="submit" className="btn-refresh gate-submit" disabled={busy || !password}>
            {busy ? '验证中…' : '进入看板'}
          </button>
        </form>
      </div>
    </div>
  )
}
