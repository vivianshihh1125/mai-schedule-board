import { useEffect, useState } from 'react'
import { GanttBoard } from './components/GanttBoard'
import { Legend } from './components/Legend'
import { loadScheduleWithFallback } from './data/adapter'
import { STORES } from './data/stores'
import type { DayKey, ScheduleSnapshot } from './types'
import { formatUpdatedAt } from './lib/time'
import './App.css'

export default function App() {
  const [day, setDay] = useState<DayKey>('today')
  const [storeIds, setStoreIds] = useState<string[]>(STORES.map((s) => s.id))
  const [snap, setSnap] = useState<ScheduleSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sideBySide, setSideBySide] = useState(false)
  const [tomorrowSnap, setTomorrowSnap] = useState<ScheduleSnapshot | null>(null)

  async function load(opts?: { refresh?: boolean }) {
    setLoading(true)
    setError(null)
    try {
      if (sideBySide) {
        const [today, tomorrow] = await Promise.all([
          loadScheduleWithFallback({
            day: 'today',
            storeIds,
            refresh: opts?.refresh,
          }),
          loadScheduleWithFallback({ day: 'tomorrow', storeIds }),
        ])
        setSnap(today)
        setTomorrowSnap(tomorrow)
      } else {
        const next = await loadScheduleWithFallback({
          day,
          storeIds,
          refresh: opts?.refresh,
        })
        setSnap(next)
        setTomorrowSnap(null)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, storeIds.join(','), sideBySide])

  function toggleStore(id: string) {
    setStoreIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev
        return prev.filter((x) => x !== id)
      }
      return [...prev, id]
    })
  }

  const sourceLabel =
    snap?.source === 'api' || snap?.source === 'cache'
      ? '后台缓存'
      : snap?.source === 'mock'
        ? '演示数据'
        : ''

  return (
    <div className="app">
      <header className="top">
        <div className="brand-block">
          <p className="brand">麦悠悠</p>
          <h1 className="title">养生师排钟看板</h1>
          <p className="subtitle">今日 / 明日 · 罗秀创邑店 · 华理美乐源</p>
        </div>

        <div className="controls">
          <div className="control-group" role="group" aria-label="门店">
            {STORES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip${storeIds.includes(s.id) ? ' active' : ''}`}
                onClick={() => toggleStore(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>

          <div className="control-group" role="group" aria-label="日期">
            <button
              type="button"
              className={`chip${!sideBySide && day === 'today' ? ' active' : ''}`}
              onClick={() => {
                setSideBySide(false)
                setDay('today')
              }}
            >
              今日
            </button>
            <button
              type="button"
              className={`chip${!sideBySide && day === 'tomorrow' ? ' active' : ''}`}
              onClick={() => {
                setSideBySide(false)
                setDay('tomorrow')
              }}
            >
              明日
            </button>
            <button
              type="button"
              className={`chip${sideBySide ? ' active' : ''}`}
              onClick={() => setSideBySide(true)}
            >
              并排
            </button>
          </div>

          <div className="refresh-block">
            <button
              type="button"
              className="btn-refresh"
              disabled={loading}
              onClick={() => void load({ refresh: true })}
            >
              {loading ? '加载中…' : '刷新'}
            </button>
            <span className="updated">
              {snap
                ? `更新于 ${formatUpdatedAt(snap.loadedAt)} · ${sourceLabel}`
                : '尚未加载'}
            </span>
          </div>
        </div>
      </header>

      <Legend />

      {error ? <div className="banner error">{error}</div> : null}

      <main className={`boards${sideBySide ? ' side-by-side' : ''}`}>
        {sideBySide ? (
          <>
            <BoardPanel
              heading={`今日 · ${snap?.dateLabel ?? ''}`}
              snap={snap}
              loading={loading}
            />
            <BoardPanel
              heading={`明日 · ${tomorrowSnap?.dateLabel ?? ''}`}
              snap={tomorrowSnap}
              loading={loading}
            />
          </>
        ) : (
          <BoardPanel
            heading={`${day === 'today' ? '今日' : '明日'} · ${snap?.dateLabel ?? ''}`}
            snap={snap}
            loading={loading}
          />
        )}
      </main>

      <footer className="foot">
        <span>营业参考 10:30–22:30</span>
        <span>只读看板 · 后台账号仅在服务端同步</span>
      </footer>
    </div>
  )
}

function BoardPanel({
  heading,
  snap,
  loading,
}: {
  heading: string
  snap: ScheduleSnapshot | null
  loading: boolean
}) {
  return (
    <section className="board-panel">
      <div className="board-heading">
        <h2>{heading}</h2>
        <span className="count">
          {snap
            ? `${snap.appointments.length} 单 · ${snap.therapists.length} 位养生师`
            : loading
              ? '加载中'
              : '—'}
        </span>
      </div>
      {snap ? (
        <GanttBoard
          therapists={snap.therapists}
          appointments={snap.appointments}
        />
      ) : (
        <div className="empty">{loading ? '正在拉取排钟…' : '暂无数据'}</div>
      )}
      {snap && snap.appointments.length === 0 ? (
        <div className="empty subtle">该日暂无预约项目单</div>
      ) : null}
    </section>
  )
}
