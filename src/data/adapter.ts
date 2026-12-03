import type {
  Appointment,
  LoadScheduleParams,
  ScheduleCacheFile,
  ScheduleDataAdapter,
  ScheduleSnapshot,
  Therapist,
} from '../types'
import { GANTT_CLOSE_MINUTES, GANTT_OPEN_MINUTES } from './stores'
import { buildMockAppointments, mockDayDates, mockTherapistsForStores } from './mock'
import { resolveDayDate } from '../lib/time'

function reviveAppointment(raw: ScheduleCacheFile['appointments'][number]): Appointment {
  return {
    ...raw,
    scheduledArrivalAt: raw.scheduledArrivalAt
      ? new Date(raw.scheduledArrivalAt)
      : undefined,
    scheduledStartAt: new Date(raw.scheduledStartAt),
    scheduledEndAt: new Date(raw.scheduledEndAt),
    actualStartAt: raw.actualStartAt ? new Date(raw.actualStartAt) : undefined,
    actualEndAt: raw.actualEndAt ? new Date(raw.actualEndAt) : undefined,
  }
}

function filterSnapshot(
  cache: ScheduleCacheFile,
  params: LoadScheduleParams,
): ScheduleSnapshot {
  const { date, dateLabel } = resolveDayDate(params.day, params.now)
  const storeIds = params.storeIds

  const appointments = cache.appointments
    .map(reviveAppointment)
    .filter((a) => storeIds.includes(a.storeId))
    .filter((a) => {
      const d = a.scheduledStartAt
      const y = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d)
      return y === date
    })

  const therapistIds = new Set(appointments.map((a) => a.therapistId))
  let therapists: Therapist[] = cache.therapists.filter(
    (t) => storeIds.includes(t.storeId) && therapistIds.has(t.id),
  )

  // Keep rows for therapists with appointments; if empty day, show store therapists from cache
  if (therapists.length === 0) {
    therapists = cache.therapists.filter((t) => storeIds.includes(t.storeId))
  }

  therapists = [...therapists].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))

  return {
    day: params.day,
    date,
    dateLabel,
    storeIds,
    therapists,
    appointments,
    loadedAt: new Date(cache.syncedAt),
    source: cache.source,
    openHour: GANTT_OPEN_MINUTES / 60,
    closeHour: GANTT_CLOSE_MINUTES / 60,
  }
}

/** Mock adapter — offline / CI / no credentials. */
export const mockAdapter: ScheduleDataAdapter = {
  async loadSchedule(params) {
    const { today, tomorrow } = mockDayDates(params.now)
    const appointments = buildMockAppointments(today.date, tomorrow.date)
    const cache: ScheduleCacheFile = {
      syncedAt: new Date().toISOString(),
      source: 'mock',
      rangeStart: today.date,
      rangeEnd: tomorrow.date,
      stores: [],
      therapists: mockTherapistsForStores(['luoxiu', 'huali']),
      appointments: appointments.map((a) => ({
        ...a,
        scheduledArrivalAt: a.scheduledArrivalAt?.toISOString(),
        scheduledStartAt: a.scheduledStartAt.toISOString(),
        scheduledEndAt: a.scheduledEndAt.toISOString(),
        actualStartAt: a.actualStartAt?.toISOString(),
        actualEndAt: a.actualEndAt?.toISOString(),
      })),
    }
    return filterSnapshot(cache, params)
  },
}

/**
 * HTTP adapter — reads server cache via /api/schedule.
 * POST /api/refresh pulls from FastAdmin using server-only env credentials.
 */
export const httpAdapter: ScheduleDataAdapter = {
  async loadSchedule(params) {
    if (params.refresh) {
      const refreshRes = await fetch('/api/refresh', { method: 'POST' })
      const refreshBody = await refreshRes.json()
      if (!refreshRes.ok || refreshBody?.ok === false) {
        throw new Error(refreshBody?.error || `刷新失败 (${refreshRes.status})`)
      }
      if (refreshBody.cache) {
        return filterSnapshot(refreshBody.cache as ScheduleCacheFile, params)
      }
    }

    const res = await fetch('/api/schedule')
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body?.error || `加载失败 (${res.status})`)
    }
    const cache = (await res.json()) as ScheduleCacheFile
    return filterSnapshot(cache, params)
  },
}

/**
 * Prefer HTTP when running under Vite (API plugin present).
 * Falls back to mock if the API is unreachable.
 */
export async function loadScheduleWithFallback(
  params: LoadScheduleParams,
): Promise<ScheduleSnapshot> {
  try {
    return await httpAdapter.loadSchedule(params)
  } catch (err) {
    console.warn('[schedule] API unavailable, using mock:', err)
    const snap = await mockAdapter.loadSchedule(params)
    return { ...snap, source: 'mock' }
  }
}

/** Stub for a future dedicated sync endpoint / CSV import. */
export async function syncFromAdminStub(): Promise<never> {
  throw new Error(
    'Use POST /api/refresh (server-side). Direct browser login to admin is not supported.',
  )
}
