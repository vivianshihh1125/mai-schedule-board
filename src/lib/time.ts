import type { Appointment, DayKey } from '../types'

const SHANGHAI = 'Asia/Shanghai'

/** Business day rolls at 02:00 Asia/Shanghai (not calendar midnight). */
export const BUSINESS_DAY_ROLLOVER_HOUR = 2

export function shanghaiDateString(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SHANGHAI,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/**
 * Shop business date for an instant: before 02:00 Shanghai still counts as
 * the previous calendar day (e.g. Dec 4 01:30 → 2025-12-03).
 */
export function shanghaiBusinessDateString(d: Date = new Date()): string {
  const shifted = new Date(
    d.getTime() - BUSINESS_DAY_ROLLOVER_HOUR * 60 * 60 * 1000,
  )
  return shanghaiDateString(shifted)
}

export function nextShanghaiDate(dateStr: string): string {
  const anchor = new Date(`${dateStr}T12:00:00+08:00`)
  const next = new Date(anchor.getTime() + 24 * 60 * 60 * 1000)
  return shanghaiDateString(next)
}

/**
 * Calendar day the board should place an order on (business-day aware).
 * Prefer actual clock-in (covers 明日预约但今日提前起钟).
 */
export function boardDateForAppointment(a: Appointment): string {
  if (a.actualStartAt) return shanghaiBusinessDateString(a.actualStartAt)
  if (a.scheduledArrivalAt) return shanghaiBusinessDateString(a.scheduledArrivalAt)
  return shanghaiBusinessDateString(a.scheduledStartAt)
}

export function shanghaiDayLabel(d: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: SHANGHAI,
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).format(d)
}

export function resolveDayDate(
  day: DayKey,
  now: Date = new Date(),
): { date: string; dateLabel: string } {
  const todayStr = shanghaiBusinessDateString(now)
  const todayAnchor = new Date(`${todayStr}T12:00:00+08:00`)
  if (day === 'today') {
    return { date: todayStr, dateLabel: shanghaiDayLabel(todayAnchor) }
  }
  const next = new Date(todayAnchor.getTime() + 24 * 60 * 60 * 1000)
  return {
    date: shanghaiDateString(next),
    dateLabel: shanghaiDayLabel(next),
  }
}

export function shanghaiDateTime(date: string, hm: string): Date {
  const cleaned = hm.trim()
  const parts = cleaned.split(':').map(Number)
  const h = parts[0] ?? 0
  const min = parts[1] ?? 0
  const sec = parts[2] ?? 0
  const pad = (n: number) => String(n).padStart(2, '0')
  return new Date(
    `${date}T${pad(h)}:${pad(min)}:${pad(sec)}+08:00`,
  )
}

export function parseAdminDateTime(
  value?: string | null,
  fallbackDate?: string,
): Date | undefined {
  if (!value) return undefined
  const v = value.trim()
  if (!v || v === '0' || v.startsWith('0000')) return undefined
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(v)) {
    return new Date(v.replace(' ', 'T') + '+08:00')
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
    return new Date(v.includes('+') || v.endsWith('Z') ? v : v + '+08:00')
  }
  if (/^\d{1,2}:\d{2}/.test(v) && fallbackDate) {
    return shanghaiDateTime(fallbackDate, v)
  }
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? undefined : d
}

export function formatClock(d: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: SHANGHAI,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

export function formatUpdatedAt(d: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: SHANGHAI,
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d)
}

/** Minutes from midnight (Shanghai) for a Date. */
export function minutesOfDay(d: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SHANGHAI,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  return hour * 60 + minute
}

export function maskPhone(phone?: string | null): string | undefined {
  if (!phone) return undefined
  if (phone.includes('*')) return phone
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 7) return '****'
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`
}

export function hourTicks(openMin: number, closeMin: number): number[] {
  const first = Math.ceil(openMin / 60) * 60
  const ticks: number[] = []
  for (let m = first; m <= closeMin; m += 60) ticks.push(m)
  return ticks
}

export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60)
  const min = m % 60
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}
