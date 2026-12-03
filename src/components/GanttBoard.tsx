import type { Appointment, Therapist } from '../types'
import { GANTT_CLOSE_MINUTES, GANTT_OPEN_MINUTES } from '../data/stores'
import {
  formatClock,
  formatMinutes,
  hourTicks,
  minutesOfDay,
  shanghaiBusinessDateString,
  shanghaiDateString,
} from '../lib/time'
import { statusStyle, toDisplayStatus } from '../lib/status'

/** Vertical pixels for the full shop-day span. */
const TRACK_HEIGHT = 720
const LANE_MIN_WIDTH = 112
const TIME_COL_WIDTH = 52
/** Minimum tap target (~44px) as % of the track. */
const MIN_HIT_PCT = (44 / TRACK_HEIGHT) * 100

interface Props {
  therapists: Therapist[]
  appointments: Appointment[]
  /** Shanghai YYYY-MM-DD the board is showing (today). */
  boardDate?: string
  now?: Date
  onSelectAppointment?: (appointment: Appointment) => void
}

interface RangePct {
  top: number
  height: number
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

/**
 * Map a wall-clock onto the 10:30–24:00 track.
 * Times after calendar midnight that still belong to `boardDate` (business day
 * rolls at 02:00) sit at the end of the track.
 */
function minutesOnTrack(
  d: Date,
  role: 'start' | 'end',
  start?: Date,
  boardDate?: string,
) {
  let m = minutesOfDay(d)
  const cal = shanghaiDateString(d)
  if (boardDate && cal > boardDate) {
    m = GANTT_CLOSE_MINUTES
  } else if (role === 'end' && start) {
    const startDay = shanghaiDateString(start)
    const endDay = cal
    if (endDay > startDay || m < minutesOfDay(start)) {
      m = GANTT_CLOSE_MINUTES
    }
  }
  return clamp(m, GANTT_OPEN_MINUTES, GANTT_CLOSE_MINUTES)
}

/** Map a time range onto the vertical track (numeric % of track). */
function verticalRange(start: Date, end: Date, boardDate?: string): RangePct {
  const span = GANTT_CLOSE_MINUTES - GANTT_OPEN_MINUTES
  const s = minutesOnTrack(start, 'start', undefined, boardDate)
  const e = minutesOnTrack(end, 'end', start, boardDate)
  const top = ((s - GANTT_OPEN_MINUTES) / span) * 100
  const height = Math.max(((e - s) / span) * 100, 1.4)
  return { top, height }
}

function toStyle(r: RangePct): { top: string; height: string } {
  return { top: `${r.top}%`, height: `${r.height}%` }
}

/** Rebase a track-relative range into a parent hit-box’s local coordinates. */
function relativeTo(parent: RangePct, child: RangePct): RangePct {
  const height = Math.max((child.height / parent.height) * 100, 2)
  return {
    top: ((child.top - parent.top) / parent.height) * 100,
    height,
  }
}

function unionRanges(...ranges: RangePct[]): RangePct {
  const top = Math.min(...ranges.map((r) => r.top))
  const bottom = Math.max(...ranges.map((r) => r.top + r.height))
  return { top, height: Math.max(bottom - top, 1.4) }
}

/** Expand short bars so phones can tap them; keep within the track. */
function ensureMinHit(r: RangePct): RangePct {
  if (r.height >= MIN_HIT_PCT) return r
  const height = MIN_HIT_PCT
  let top = r.top - (height - r.height) / 2
  if (top < 0) top = 0
  if (top + height > 100) top = Math.max(0, 100 - height)
  return { top, height }
}

function AppointmentBar({
  appointment: a,
  boardDate,
  zIndex,
  onSelect,
}: {
  appointment: Appointment
  boardDate?: string
  zIndex: number
  onSelect?: (appointment: Appointment) => void
}) {
  const display = toDisplayStatus(a.status)
  const colors = statusStyle(a.status)
  const scheduledDay = shanghaiBusinessDateString(a.scheduledStartAt)
  const arrivalDay = a.scheduledArrivalAt
    ? shanghaiBusinessDateString(a.scheduledArrivalAt)
    : null
  // 下一营业日预约但本营业日起钟：甘特只按实际起钟画，避免预约时刻错落在今日轴上。
  const crossDayEarly =
    Boolean(boardDate) &&
    Boolean(a.actualStartAt) &&
    (scheduledDay !== boardDate || (arrivalDay != null && arrivalDay !== boardDate))

  const scheduled = crossDayEarly
    ? null
    : verticalRange(a.scheduledStartAt, a.scheduledEndAt, boardDate)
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
      ? verticalRange(a.actualStartAt, actualEnd, boardDate)
      : null

  const layoutRanges = [
    ...(scheduled ? [scheduled] : []),
    ...(actual ? [actual] : []),
  ]
  if (layoutRanges.length === 0) return null

  const hit = ensureMinHit(unionRanges(...layoutRanges))
  const localScheduled = scheduled ? relativeTo(hit, scheduled) : null
  const localActual = actual ? relativeTo(hit, actual) : null
  const showArrival =
    !crossDayEarly &&
    a.scheduledArrivalAt &&
    (!boardDate ||
      shanghaiBusinessDateString(a.scheduledArrivalAt) === boardDate)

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
          ? `${formatClock(a.actualStartAt)}${a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : '·进行中'}`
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
      type="button"
      className="vbar-group"
      style={{ ...toStyle(hit), zIndex }}
      title={title}
      aria-label={`${a.serviceName}，${statusText}`}
      onClick={(e) => {
        e.stopPropagation()
        onSelect?.(a)
      }}
    >
      {localScheduled ? (
        <div
          className="vbar vbar-scheduled"
          style={toStyle(localScheduled)}
          aria-hidden
        />
      ) : null}
      {showArrival && a.scheduledArrivalAt ? (
        <div
          className="vbar-arrival"
          style={{
            top: `${((verticalRange(a.scheduledArrivalAt, a.scheduledArrivalAt, boardDate).top - hit.top) / hit.height) * 100}%`,
          }}
          aria-hidden
        />
      ) : null}
      {localActual ? (
        <div
          className={`vbar vbar-actual${a.actualEndAt ? '' : ' vbar-open'}${crossDayEarly ? ' vbar-early' : ''}`}
          style={{
            ...toStyle(localActual),
            background: colors.bg,
            borderColor: colors.border,
            color: colors.fg,
          }}
        >
          {label}
        </div>
      ) : localScheduled ? (
        <div
          className="vbar vbar-planned-fill"
          style={{
            ...toStyle(localScheduled),
            background: colors.bg,
            borderColor: colors.border,
            color: colors.fg,
          }}
        >
          {label}
        </div>
      ) : null}
    </button>
  )
}

function TherapistLane({
  therapist,
  items,
  boardDate,
  onSelectAppointment,
}: {
  therapist: Therapist
  items: Appointment[]
  boardDate?: string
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

        {items.map((a, index) => (
          <AppointmentBar
            key={a.id}
            appointment={a}
            boardDate={boardDate}
            zIndex={1 + index}
            onSelect={onSelectAppointment}
          />
        ))}
      </div>
    </div>
  )
}

export function GanttBoard({
  therapists,
  appointments,
  boardDate,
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
              style={{
                top: `calc(2.6rem + ${TRACK_HEIGHT}px * ${nowTop / 100})`,
              }}
            />
          ) : null}
          {lanes.map((t) => (
            <TherapistLane
              key={t.id}
              therapist={t}
              boardDate={boardDate}
              items={byTherapist.get(t.id) || []}
              onSelectAppointment={onSelectAppointment}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
