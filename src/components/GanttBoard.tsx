import type { Appointment, Therapist } from '../types'
import { GANTT_CLOSE_MINUTES, GANTT_OPEN_MINUTES } from '../data/stores'
import {
  formatClock,
  formatMinutes,
  hourTicks,
  minutesOfDay,
  shanghaiDateString,
} from '../lib/time'
import { statusStyle, toDisplayStatus } from '../lib/status'

/** Vertical pixels for the full shop-day span. */
const TRACK_HEIGHT = 720
const LANE_MIN_WIDTH = 112
const TIME_COL_WIDTH = 52

interface Props {
  therapists: Therapist[]
  appointments: Appointment[]
  now?: Date
  onSelectAppointment?: (appointment: Appointment) => void
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

/** Map a wall-clock onto the 10:30–24:00 track (next-day end → 24:00). */
function minutesOnTrack(d: Date, role: 'start' | 'end', start?: Date) {
  let m = minutesOfDay(d)
  if (role === 'end' && start) {
    const startDay = shanghaiDateString(start)
    const endDay = shanghaiDateString(d)
    if (endDay > startDay || m < minutesOfDay(start)) {
      m = GANTT_CLOSE_MINUTES
    }
  }
  return clamp(m, GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
}

/** Map a time range onto the vertical track (top → earlier). */
function verticalRange(start: Date, end: Date) {
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const s = minutesOnTrack(start, 'start')
  const e = minutesOnTrack(end, 'end', start)
  const top = ((s - GANTT_OPEN_MINUTES) / span) * 100
  const height = Math.max(((e - s) / span) * 100, 1.4)
  return { top: `${top}%`, height: `${height}%` }
}

function verticalMarker(at: Date) {
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const m = clamp(minutesOfDay(at), GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
  const top = ((m - GANTT_OPEN_MINUTES) / span) * 100
  return { top: `${top}%` }
}

function TherapistLane({
  therapist,
  items,
  onSelectAppointment,
}: {
  therapist: Therapist
  items: Appointment[]
  onSelectAppointment?: (appointment: Appointment) => void
}) {
  return (
    <div className="vline" style={{ minWidth: LANE_MIN_WIDTH }}>
      <div className="vline-head">
        <span className="therapist-name">{therapist.name}</span>
        {therapist.workName ? (
          <span className="therapist-meta">{therapist.workName}</span>
        ) : null}
      </div>
      <div className="vline-track" style={{ height: TRACK_HEIGHT }}>
        {hourTicks(GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES).map((m) => (
          <span
            key={m}
            className="v-grid"
            style={{
              top: `${((m - GANTT_OPEN_MINUTES) / (GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES)) * 100}%`,
            }}
          />
        ))}

        {items.map((a) => {
          const display = toDisplayStatus(a.status)
          const colors = statusStyle(a.status)
          const scheduled = verticalRange(a.scheduledStartAt, a.scheduledEndAt)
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
              ? verticalRange(a.actualStartAt, actualEnd)
              : null

          const phone = a.customerPhoneMasked
          const statusText = a.statusLabel || display.label
          const channelText = a.channel || undefined
          const title = [
            a.serviceName,
            channelText ? `渠道 ${channelText}` : null,
            `状态 ${statusText}`,
            `预约 ${formatClock(a.scheduledStartAt)}–${formatClock(a.scheduledEndAt)}`,
            a.scheduledArrivalAt
              ? `到店预约 ${formatClock(a.scheduledArrivalAt)}`
              : null,
            a.actualStartAt
              ? `实际 ${formatClock(a.actualStartAt)}${a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : '（未下钟）'}`
              : '尚未起钟',
            phone ? `客户 ${phone}` : null,
          ]
            .filter(Boolean)
            .join('\n')

          const label = (
            <span className="vbar-label">
              <strong>{a.serviceName}</strong>
              <span>
                {a.actualStartAt
                  ? `${formatClock(a.actualStartAt!)}${a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : '·进行中'}`
                  : `${formatClock(a.scheduledStartAt)}–${formatClock(a.scheduledEndAt)}`}
              </span>
              <span className="vbar-meta">
                {channelText ? <em>{channelText}</em> : null}
                <em>{statusText}</em>
              </span>
            </span>
          )

          return (
            <button
              key={a.id}
              type="button"
              className="vbar-group"
              title={title}
              aria-label={`${a.serviceName}，${statusText}`}
              onClick={() => onSelectAppointment?.(a)}
            >
              <div className="vbar vbar-scheduled" style={scheduled} aria-hidden />
              {a.scheduledArrivalAt ? (
                <div
                  className="vbar-arrival"
                  style={verticalMarker(a.scheduledArrivalAt)}
                  aria-hidden
                />
              ) : null}
              {actual ? (
                <div
                  className={`vbar vbar-actual${a.actualEndAt ? '' : ' vbar-open'}`}
                  style={{
                    ...actual,
                    background: colors.bg,
                    borderColor: colors.border,
                    color: colors.fg,
                  }}
                >
                  {label}
                </div>
              ) : (
                <div
                  className="vbar vbar-planned-fill"
                  style={{
                    ...scheduled,
                    background: colors.bg,
                    borderColor: colors.border,
                    color: colors.fg,
                  }}
                >
                  {label}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function GanttBoard({
  therapists,
  appointments,
  now = new Date(),
  onSelectAppointment,
}: Props) {
  const ticks = hourTicks(GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const nowMin = minutesOfDay(now)
  const showNow =
    nowMin >= GANTT_OPEN_MINUTES && nowMin <= GANTT_CLOSE_MINUTES
  const nowTop = ((nowMin - GANTT_OPEN_MINUTES) / span) * 100

  const byTherapist = new Map<string, Appointment[]>()
  for (const a of appointments) {
    const list = byTherapist.get(a.therapistId) || []
    list.push(a)
    byTherapist.set(a.therapistId, list)
  }
  for (const list of byTherapist.values()) {
    list.sort(
      (x, y) => x.scheduledStartAt.getTime() - y.scheduledStartAt.getTime(),
    )
  }

  const lanes =
    therapists.length > 0
      ? therapists
      : [{ id: '_empty', name: '暂无', storeId: '' }]

  return (
    <div className="vgantt" aria-label="养生师纵向时间甘特图">
      <div className="vgantt-scroll">
        <div className="vgantt-grid">
          {/* Sticky time axis column */}
          <div
            className="vtime-col"
            style={{ width: TIME_COL_WIDTH, minWidth: TIME_COL_WIDTH }}
          >
            <div className="vtime-corner">时间</div>
            <div className="vtime-track" style={{ height: TRACK_HEIGHT }}>
              {ticks.map((m) => (
                <span
                  key={m}
                  className="vtime-tick"
                  style={{
                    top: `${((m - GANTT_OPEN_MINUTES) / span) * 100}%`,
                  }}
                >
                  {formatMinutes(m)}
                </span>
              ))}
              {showNow ? (
                <span className="vnow-line" style={{ top: `${nowTop}%` }} />
              ) : null}
            </div>
          </div>

          {/* Therapist vertical swimlanes */}
          <div className="vlanes">
            {showNow ? (
              <span
                className="vnow-line vnow-across"
                style={{ top: `calc(2.6rem + ${TRACK_HEIGHT}px * ${nowTop / 100})` }}
              />
            ) : null}
            {lanes.map((t) => (
              <TherapistLane
                key={t.id}
                therapist={t}
                items={byTherapist.get(t.id) || []}
                onSelectAppointment={onSelectAppointment}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
