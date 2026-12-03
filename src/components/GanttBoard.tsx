import type { Appointment, Therapist } from '../types'
import { GANTT_CLOSE_MINUTES, GANTT_OPEN_MINUTES } from '../data/stores'
import {
  formatClock,
  formatMinutes,
  hourTicks,
  minutesOfDay,
} from '../lib/time'
import { statusStyle } from '../lib/status'

const LABEL_WIDTH = 112

interface Props {
  therapists: Therapist[]
  appointments: Appointment[]
  now?: Date
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function rangeStyle(start: Date, end: Date) {
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const s = clamp(minutesOfDay(start), GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
  const e = clamp(minutesOfDay(end), GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
  const left = ((s - GANTT_OPEN_MINUTES) / span) * 100
  const width = Math.max(((e - s) / span) * 100, 0.8)
  return { left: `${left}%`, width: `${width}%` }
}

function markerStyle(at: Date) {
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const m = clamp(minutesOfDay(at), GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
  const left = ((m - GANTT_OPEN_MINUTES) / span) * 100
  return { left: `${left}%` }
}

function AppointmentLane({ items }: { items: Appointment[] }) {
  return (
    <div className="gantt-lane">
      {items.map((a) => {
        const colors = statusStyle(a.status)
        const scheduled = rangeStyle(a.scheduledStartAt, a.scheduledEndAt)
        const actualEnd =
          a.actualEndAt ||
          (a.actualStartAt
            ? new Date(
                a.actualStartAt.getTime() +
                  Math.max(
                    15 * 60_000,
                    a.scheduledEndAt.getTime() - a.scheduledStartAt.getTime(),
                  ),
              )
            : undefined)
        const actual =
          a.actualStartAt && actualEnd
            ? rangeStyle(a.actualStartAt, actualEnd)
            : null
        const phone = a.customerPhoneMasked
        const title = [
          a.serviceName,
          `预约 ${formatClock(a.scheduledStartAt)}–${formatClock(a.scheduledEndAt)}`,
          a.scheduledArrivalAt
            ? `到店预约 ${formatClock(a.scheduledArrivalAt)}`
            : null,
          a.actualStartAt
            ? `实际 ${formatClock(a.actualStartAt)}${a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : '（未下钟）'}`
            : '尚未起钟',
          phone ? `客户 ${phone}` : null,
          a.statusLabel,
          a.orderProjectSn || a.orderSn,
        ]
          .filter(Boolean)
          .join('\n')

        return (
          <div key={a.id} className="apt-group" title={title}>
            <div
              className="apt-bar apt-scheduled"
              style={scheduled}
              aria-hidden
            />
            {a.scheduledArrivalAt ? (
              <div
                className="apt-arrival"
                style={markerStyle(a.scheduledArrivalAt)}
                aria-hidden
              />
            ) : null}
            {actual ? (
              <div
                className={`apt-bar apt-actual${a.actualEndAt ? '' : ' apt-actual-open'}`}
                style={{
                  ...actual,
                  background: colors.bg,
                  borderColor: colors.border,
                  color: colors.fg,
                }}
              >
                <span className="apt-label">
                  <strong>{a.serviceName}</strong>
                  <span>
                    {formatClock(a.actualStartAt!)}
                    {a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : '·进行中'}
                    {' · '}
                    {a.statusLabel}
                    {phone ? ` · ${phone}` : ''}
                  </span>
                </span>
              </div>
            ) : (
              <div
                className="apt-bar apt-planned-fill"
                style={{
                  ...scheduled,
                  background: colors.bg,
                  borderColor: colors.border,
                  color: colors.fg,
                  opacity: 0.92,
                }}
              >
                <span className="apt-label">
                  <strong>{a.serviceName}</strong>
                  <span>
                    {formatClock(a.scheduledStartAt)}–{formatClock(a.scheduledEndAt)}
                    {' · '}
                    {a.statusLabel}
                    {phone ? ` · ${phone}` : ''}
                  </span>
                </span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function GanttBoard({ therapists, appointments, now = new Date() }: Props) {
  const ticks = hourTicks(GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const nowMin = minutesOfDay(now)
  const showNow =
    nowMin >= GANTT_OPEN_MINUTES && nowMin <= GANTT_CLOSE_MINUTES
  const nowLeft = ((nowMin - GANTT_OPEN_MINUTES) / span) * 100

  const byTherapist = new Map<string, Appointment[]>()
  for (const a of appointments) {
    const list = byTherapist.get(a.therapistId) || []
    list.push(a)
    byTherapist.set(a.therapistId, list)
  }
  for (const list of byTherapist.values()) {
    list.sort((a, b) => a.scheduledStartAt.getTime() - b.scheduledStartAt.getTime())
  }

  const rows =
    therapists.length > 0
      ? therapists
      : [{ id: '_empty', name: '暂无排钟', storeId: '' }]

  return (
    <div className="gantt" role="table" aria-label="养生师排钟甘特图">
      <div className="gantt-scroll">
        <div className="gantt-head" role="row">
          <div className="gantt-corner" style={{ width: LABEL_WIDTH }}>
            养生师
          </div>
          <div className="gantt-timeline-head">
            {ticks.map((m) => (
              <span
                key={m}
                className="tick"
                style={{
                  left: `${((m - GANTT_OPEN_MINUTES) / span) * 100}%`,
                }}
              >
                {formatMinutes(m)}
              </span>
            ))}
          </div>
        </div>

        <div className="gantt-body">
          {showNow ? (
            <div className="now-line" style={{ left: `calc(${LABEL_WIDTH}px + (100% - ${LABEL_WIDTH}px) * ${nowLeft / 100})` }} />
          ) : null}

          {rows.map((t) => (
            <div className="gantt-row" role="row" key={t.id}>
              <div className="gantt-label" style={{ width: LABEL_WIDTH }}>
                <span className="therapist-name">{t.name}</span>
                {t.workName ? (
                  <span className="therapist-meta">{t.workName}</span>
                ) : null}
              </div>
              <div className="gantt-track">
                {ticks.map((m) => (
                  <span
                    key={m}
                    className="grid-line"
                    style={{
                      left: `${((m - GANTT_OPEN_MINUTES) / span) * 100}%`,
                    }}
                  />
                ))}
                <AppointmentLane items={byTherapist.get(t.id) || []} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
