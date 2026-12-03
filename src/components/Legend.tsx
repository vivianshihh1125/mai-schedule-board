import { LEGEND_STATUSES, statusStyle } from '../lib/status'
import { ORDER_DO_STATUS_LABELS } from '../types'

export function Legend() {
  return (
    <section className="legend" aria-label="图例">
      <div className="legend-block">
        <span className="legend-title">时间条</span>
        <div className="legend-items">
          <span className="legend-item">
            <span className="swatch swatch-scheduled" aria-hidden />
            预约排钟（计划）
          </span>
          <span className="legend-item">
            <span className="swatch swatch-actual" aria-hidden />
            实际起/下钟
          </span>
          <span className="legend-item">
            <span className="swatch swatch-arrival" aria-hidden />
            预约到店
          </span>
        </div>
      </div>
      <div className="legend-block">
        <span className="legend-title">订单状态</span>
        <div className="legend-items legend-statuses">
          {LEGEND_STATUSES.map((s) => {
            const c = statusStyle(s)
            return (
              <span className="legend-item" key={s}>
                <span
                  className="swatch"
                  style={{ background: c.bg, borderColor: c.border }}
                  aria-hidden
                />
                {ORDER_DO_STATUS_LABELS[s]}
              </span>
            )
          })}
        </div>
      </div>
    </section>
  )
}
