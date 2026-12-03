/**
 * Shared Web Request/Response API handlers for Cursor publish-app functions
 * and the local Node prod server. Secrets stay in process.env only.
 */

import { syncSchedule, readCache } from './adminClient.mjs'
import { buildMockCache } from './mockCache.mjs'
import {
  clearSessionCookie,
  isGateEnabled,
  loadEnvFile,
  mintSessionCookie,
  readSession,
  verifyPassword,
} from './boardAuth.mjs'

loadEnvFile()

const NO_STORE = { 'Cache-Control': 'no-store' }

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...NO_STORE,
      ...headers,
    },
  })
}

async function resolveCache({ force = false } = {}) {
  if (!force) {
    const existing = readCache()
    if (existing) return existing
  }
  try {
    return await syncSchedule()
  } catch (err) {
    const existing = readCache()
    if (existing) return existing
    if (process.env.MAI_ADMIN_USER && process.env.MAI_ADMIN_PASSWORD) {
      throw err
    }
    console.warn('[api] sync failed, using mock:', err?.message || err)
    return buildMockCache()
  }
}

function requireAuth(request) {
  if (!isGateEnabled()) {
    return json(503, {
      ok: false,
      error: '访问密码未配置',
      code: 'GATE_MISCONFIGURED',
    })
  }
  if (readSession(request).ok) return null
  return json(401, { ok: false, error: '未授权', code: 'UNAUTHORIZED' })
}

export async function handleAuthStatus(request) {
  return json(200, {
    ok: true,
    required: true,
    authenticated: readSession(request).ok,
    configured: isGateEnabled(),
  })
}

export async function handleAuthLogin(request) {
  let body = {}
  try {
    const text = await request.text()
    if (text.length > 4096) {
      return json(413, { ok: false, error: '请求过大' })
    }
    body = text ? JSON.parse(text) : {}
  } catch {
    body = {}
  }
  if (!isGateEnabled()) {
    return json(503, {
      ok: false,
      error: '访问密码未配置',
      code: 'GATE_MISCONFIGURED',
    })
  }
  if (!verifyPassword(body.password)) {
    return json(401, { ok: false, error: '密码错误' })
  }
  const { header } = mintSessionCookie()
  return json(200, { ok: true, authenticated: true }, { 'Set-Cookie': header })
}

export async function handleAuthLogout() {
  return json(200, { ok: true }, { 'Set-Cookie': clearSessionCookie() })
}

export async function handleSchedule(request) {
  const denied = requireAuth(request)
  if (denied) return denied
  try {
    const cache = await resolveCache()
    return json(200, cache)
  } catch (err) {
    return json(502, {
      ok: false,
      error: String(err?.message || err),
      code: 'SYNC_FAILED',
    })
  }
}

export async function handleRefresh(request) {
  const denied = requireAuth(request)
  if (denied) return denied
  let body = {}
  try {
    const text = await request.text()
    if (text.length > 4096) {
      return json(413, { ok: false, error: '请求过大' })
    }
    body = text ? JSON.parse(text) : {}
  } catch {
    body = {}
  }
  const storeId =
    typeof body.storeId === 'string' && body.storeId.trim()
      ? body.storeId.trim()
      : undefined
  const day =
    body.day === 'today' || body.day === 'tomorrow' ? body.day : undefined
  try {
    // Store-scoped refresh; day=today still pulls today+tomorrow make_date
    // so early clock-ins for 明日预约 are included.
    const cache = await syncSchedule({ storeId, day })
    return json(200, {
      ok: true,
      syncedAt: cache.syncedAt,
      appointmentCount: cache.appointments.length,
      therapistCount: cache.therapists.length,
      scoped: { storeId: storeId || null, day: day || null },
      cache,
    })
  } catch (err) {
    const msg = String(err?.message || err)
    // Prefer last real API cache over mock when admin sync fails.
    const existing = readCache()
    if (existing?.source === 'api') {
      return json(200, {
        ok: true,
        warning: msg,
        syncedAt: existing.syncedAt,
        appointmentCount: existing.appointments.length,
        therapistCount: existing.therapists.length,
        cache: existing,
      })
    }
    // Do not silently succeed with demo data when admin secrets are configured.
    if (process.env.MAI_ADMIN_USER && process.env.MAI_ADMIN_PASSWORD) {
      return json(502, {
        ok: false,
        error: msg,
        code: 'SYNC_FAILED',
      })
    }
    const fallback = buildMockCache()
    return json(200, {
      ok: true,
      warning: msg,
      syncedAt: fallback.syncedAt,
      appointmentCount: fallback.appointments.length,
      therapistCount: fallback.therapists.length,
      cache: fallback,
    })
  }
}
