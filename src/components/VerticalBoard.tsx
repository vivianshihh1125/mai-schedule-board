import type { Appointment, Therapist } from '../types'
import { formatClock } from '../lib/time'
import { statusStyle, toDisplayStatus } from '../lib/status'

interface Props {
  therapists: Therapist[]
  appointments: Appointment[]
}

function AppointmentRow({ a }: { a: Appointment }) {
  const display = toDisplayStatus(a.status)
  const colors = statusStyle(a.status)
  const phone = a.customerPhoneMasked
  const sched = `${formatClock(a.scheduledStartAt)}–${formatClock(a.scheduledEndAt)}`
  const actual = a.actualStartAt
    ? `${formatClock(a.actualStartAt)}${a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : ' · 进行中'}`
    : null

  return (
    <article className="appt-row" aria-label={`${a.serviceName} ${display.label}`}>
      <div className="appt-rail" aria-hidden>
        <span className="appt-dot" style={{ background: colors.border }} />
        <span className="appt-line" />
      </div>

      <div
        className="appt-card"
        style={{ borderLeftColor: colors.border, background: colors.bg === '#2563EB' ? '#EFF6FF' : '#FFFFFF' }}
      >
        <div className="appt-card-top">
          <time className="appt-time">{sched}</time>
          <span
            className="status-badge"
            style={{
              background: colors.bg,
              color: colors.fg,
              borderColor: colors.border,
            }}
          >
            {display.label}
          </span>
        </div>

        <h3 className="appt-service">{a.serviceName}</h3>

        <div className="appt-meta">
          {a.scheduledArrivalAt ? (
            <span>到店预约 {formatClock(a.scheduledArrivalAt)}</span>
          ) : null}
          {actual ? (
            <span className="appt-actual">实际 {actual}</span>
          ) : (
            <span className="appt-actual muted">尚未起钟</span>
          )}
          {phone ? <span>{phone}</span> : null}
          {a.customerNickname ? <span>{a.customerNickname}</span> : null}
        </div>
      </div>
    </article>
  )
}

export function VerticalBoard({ therapists, appointments }: Props) {
  const byTherapist = new Map<string, Appointment[]>()
  for (const a of appointments) {
    const list = byTherapist.get(a.therapistId) || []
    list.push(a)
    byTherapist.set(a.therapistId, list)
  }
  for (const list of byTherapist.values()) {
    list.sort((x, y) => x.scheduledStartAt.getTime() - y.scheduledStartAt.getTime())
  }

  const rows =
    therapists.length > 0
      ? therapists
      : [{ id: '_empty', name: '暂无排钟', storeId: '' }]

  return (
    <div className="vboard" role="list" aria-label="养生师纵向排钟">
      {rows.map((t) => {
        const items = byTherapist.get(t.id) || []
        return (
          <section className="therapist-block" role="listitem" key={t.id}>
            <header className="therapist-head">
              <div>
                <h2 className="therapist-name">{t.name}</h2>
                {t.workName ? (
                  <p className="therapist-sub">{t.workName}</p>
                ) : null}
              </div>
              <span className="therapist-count">{items.length} 单</span>
            </header>

            {items.length === 0 ? (
              <p className="therapist-empty">该养生师本日暂无可见订单</p>
            ) : (
              <div className="appt-stack">
                {items.map((a) => (
                  <AppointmentRow key={a.id} a={a} />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
