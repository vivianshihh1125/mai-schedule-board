import { useEffect, useState } from 'react'
import {
  DISPLAY_STATUS_COLORS,
  DISPLAY_STATUS_LABELS,
  LEGEND_DISPLAY,
} from '../lib/status'

const NARROW_MQ = '(max-width: 768px)'

export function Legend() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia(NARROW_MQ)
    const apply = () => setOpen(!mq.matches) // collapsed on mobile/narrow; expanded on desktop
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  return (
    <section className={`legend${open ? ' is-open' : ' is-collapsed'}`}>
      <button
        type="button"
        className="legend-toggle"
        aria-expanded={open}
        aria-controls="legend-panel"
        onClick={() => setOpen((v) => !v)}
      >
        <span>图例说明</span>
        <span className="legend-toggle-hint" aria-hidden>
          {open ? '收起' : '展开'}
        </span>
      </button>

      <div
        id="legend-panel"
        className="legend-panel"
        hidden={!open}
        aria-hidden={!open}
      >
        <div className="legend-block">
          <span className="legend-title">时间</span>
          <div className="legend-items">
            <span className="legend-item">
              <span className="swatch swatch-sched" aria-hidden />
              预约排钟（描边）
            </span>
            <span className="legend-item">
              <span className="swatch swatch-actual" aria-hidden />
              实际起/下钟（填充）
            </span>
            <span className="legend-item">
              <span className="swatch swatch-arrival" aria-hidden />
              预约到店
            </span>
          </div>
        </div>
        <div className="legend-block">
          <span className="legend-title">状态</span>
          <div className="legend-items legend-statuses">
            {LEGEND_DISPLAY.map((key) => {
              const c = DISPLAY_STATUS_COLORS[key]
              return (
                <span className="legend-item" key={key}>
                  <span
                    className="swatch"
                    style={{ background: c.bg, borderColor: c.border }}
                    aria-hidden
                  />
                  {DISPLAY_STATUS_LABELS[key]}
                </span>
              )
            })}
          </div>
        </div>
        <p className="legend-note">
          已完成含原「已完成 / 待评价 / 已评价」；不展示待支付、退款中、已退款、已取消、已关闭
        </p>
      </div>
    </section>
  )
}
