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
import { boardDateForAppointment, resolveDayDate } from '../lib/time'
import { AuthRequiredError } from '../lib/auth'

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
    // Board day follows actual起钟 when present (early clock-in for 明日预约).
    .filter((a) => boardDateForAppointment(a) === date)

  const therapistIds = new Set(appointments.map((a) => a.therapistId))
  let therapists: Therapist[] = cache.therapists.filter(
    (t) => storeIds.includes(t.storeId) && therapistIds.has(t.id),
  )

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

async function parseApiError(res: Response): Promise<never> {
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 || body?.code === 'UNAUTHORIZED') {
    throw new AuthRequiredError(body?.error || '需要密码')
  }
  throw new Error(body?.error || `请求失败 (${res.status})`)
}

export const httpAdapter: ScheduleDataAdapter = {
  async loadSchedule(params) {
    if (params.refresh) {
      const refreshRes = await fetch('/api/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: params.storeIds[0],
          // Always today UI; server still pulls today+tomorrow make_date
          // so 明日预约 + 今日起钟 is not missed.
          day: 'today',
        }),
      })
      if (!refreshRes.ok) await parseApiError(refreshRes)
      const refreshBody = await refreshRes.json()
      if (refreshBody?.ok === false) {
        throw new Error(refreshBody?.error || '刷新失败')
      }
      if (refreshBody.cache) {
        return filterSnapshot(refreshBody.cache as ScheduleCacheFile, params)
      }
    }

    const res = await fetch('/api/schedule', { credentials: 'include' })
    if (!res.ok) await parseApiError(res)
    const cache = (await res.json()) as ScheduleCacheFile
    return filterSnapshot(cache, params)
  },
}

export async function loadScheduleWithFallback(
  params: LoadScheduleParams,
): Promise<ScheduleSnapshot> {
  try {
    return await httpAdapter.loadSchedule(params)
  } catch (err) {
    if (err instanceof AuthRequiredError) throw err
    // Never silently show mock appointments on the real board — that hides live orders.
    // Mock is only for explicit local demos via ?mock=1.
    const wantMock =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('mock') === '1'
    if (wantMock) {
      console.warn('[schedule] API unavailable, using mock (?mock=1):', err)
      const snap = await mockAdapter.loadSchedule(params)
      return { ...snap, source: 'mock' }
    }
    throw err instanceof Error
      ? err
      : new Error(String(err || '排钟接口不可用'))
  }
}
