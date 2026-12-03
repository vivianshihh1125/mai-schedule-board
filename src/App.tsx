import { useEffect, useMemo, useState } from 'react'
import { GanttBoard } from './components/GanttBoard'
import { Legend } from './components/Legend'
import { OrderDetailModal } from './components/OrderDetailModal'
import { PasswordGate } from './components/PasswordGate'
import { loadScheduleWithFallback } from './data/adapter'
import { STORES } from './data/stores'
import type { Appointment, DayKey, ScheduleSnapshot } from './types'
import { formatUpdatedAt } from './lib/time'
import { isVisibleStatus } from './lib/status'
import { AuthRequiredError, fetchAuthStatus, logoutBoard } from './lib/auth'
import './App.css'

type AuthPhase = 'checking' | 'gate' | 'ready'

const DEFAULT_STORE_ID =
  STORES.find((s) => s.id === 'luoxiu')?.id ?? STORES[0]?.id ?? 'luoxiu'

export default function App() {
  const [authPhase, setAuthPhase] = useState<AuthPhase>('checking')
  const [day, setDay] = useState<DayKey>('today')
  const [storeId, setStoreId] = useState<string>(DEFAULT_STORE_ID)
  const [snap, setSnap] = useState<ScheduleSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Appointment | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const status = await fetchAuthStatus()
        if (cancelled) return
        if (status.required && !status.authenticated) {
          setAuthPhase('gate')
        } else {
          setAuthPhase('ready')
        }
      } catch {
        if (!cancelled) setAuthPhase('ready')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function load(opts?: { refresh?: boolean }) {
    setLoading(true)
    setError(null)
    try {
      const next = await loadScheduleWithFallback({
        day,
        storeIds: [storeId],
        refresh: opts?.refresh,
      })
      setSnap(next)
    } catch (e) {
      if (e instanceof AuthRequiredError) {
        setAuthPhase('gate')
        setSnap(null)
        return
      }
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authPhase !== 'ready') return
    setSelected(null)
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, storeId, authPhase])

  const visible = useMemo(() => {
    if (!snap) return null
    const appointments = snap.appointments.filter((a) =>
      isVisibleStatus(a.status),
    )
    const ids = new Set(appointments.map((a) => a.therapistId))
    let therapists = snap.therapists.filter((t) => ids.has(t.id))
    if (therapists.length === 0) {
      therapists = snap.therapists
    }
    return { ...snap, appointments, therapists }
  }, [snap])

  const sourceLabel =
    snap?.source === 'api' || snap?.source === 'cache'
      ? '后台缓存'
      : snap?.source === 'mock'
        ? '演示数据'
        : ''

  const storeName = STORES.find((s) => s.id === storeId)?.name ?? ''

  if (authPhase === 'checking') {
    return (
      <div className="gate">
        <p className="gate-checking">正在检查访问权限…</p>
      </div>
    )
  }

  if (authPhase === 'gate') {
    return (
      <PasswordGate
        onSuccess={() => {
          setAuthPhase('ready')
        }}
      />
    )
  }

  return (
    <div className="app">
      <header className="sticky-bar">
        <div className="brand-row">
          <div className="brand-block">
            <p className="brand">麦悠悠</p>
            <h1 className="title">养生师排钟看板</h1>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn-refresh"
              disabled={loading}
              onClick={() => void load({ refresh: true })}
            >
              {loading ? '加载中' : '刷新'}
            </button>
            <button
              type="button"
              className="btn-logout"
              onClick={() => {
                void logoutBoard().then(() => {
                  setSnap(null)
                  setAuthPhase('gate')
                })
              }}
            >
              退出
            </button>
          </div>
        </div>

        <div className="filters">
          <label className="field">
            <span className="field-label">门店</span>
            <select
              className="store-select"
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              aria-label="选择门店"
            >
              {STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="day-tabs" role="tablist" aria-label="日期">
            <button
              type="button"
              role="tab"
              aria-selected={day === 'today'}
              className={`tab${day === 'today' ? ' active' : ''}`}
              onClick={() => setDay('today')}
            >
              今日
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={day === 'tomorrow'}
              className={`tab${day === 'tomorrow' ? ' active' : ''}`}
              onClick={() => setDay('tomorrow')}
            >
              明日
            </button>
          </div>
        </div>

        <p className="updated">
          {storeName}
          {visible ? ` · ${visible.dateLabel}` : ''}
          {snap
            ? ` · 更新于 ${formatUpdatedAt(snap.loadedAt)} · ${sourceLabel}`
            : ' · 尚未加载'}
        </p>
      </header>

      <Legend />

      {error ? <div className="banner error">{error}</div> : null}

      <main className="main">
        <div className="board-heading">
          <h2>
            {day === 'today' ? '今日' : '明日'}
            {visible ? ` · ${visible.dateLabel}` : ''}
          </h2>
          <span className="count">
            {visible
              ? `${visible.appointments.length} 单 · ${visible.therapists.length} 位养生师`
              : loading
                ? '加载中'
                : '—'}
          </span>
        </div>

        {visible ? (
          visible.appointments.length === 0 ? (
            <div className="empty">
              {loading ? '正在拉取排钟…' : '该日暂无可见预约'}
            </div>
          ) : (
            <GanttBoard
              therapists={visible.therapists}
              appointments={visible.appointments}
              onSelectAppointment={setSelected}
            />
          )
        ) : (
          <div className="empty">{loading ? '正在拉取排钟…' : '暂无数据'}</div>
        )}
      </main>

      <footer className="foot">
        <span>营业参考 10:30–24:00</span>
        <span>只读看板 · 账号仅服务端同步</span>
      </footer>

      {selected ? (
        <OrderDetailModal
          appointment={selected}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  )
}
