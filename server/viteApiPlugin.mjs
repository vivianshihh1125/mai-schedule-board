import { syncSchedule, readCache } from './adminClient.mjs'
import { buildMockCache } from './mockCache.mjs'
import {
  clearSessionCookie,
  isGateEnabled,
  loadEnvFile,
  mintSessionCookie,
  readJsonBody,
  readSession,
  verifyPassword,
} from './boardAuth.mjs'

function sendJson(res, status, body, extraHeaders = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v)
  }
  res.end(JSON.stringify(body))
}

async function resolveCache({ force = false } = {}) {
  loadEnvFile()
  if (!force) {
    const existing = readCache()
    if (existing) return existing
  }
  try {
    return await syncSchedule()
  } catch (err) {
    const existing = readCache()
    if (existing) {
      return {
        ...existing,
        meta: {
          ...(existing.meta || {}),
          syncWarning: String(err?.message || err),
        },
      }
    }
    return buildMockCache()
  }
}

function requireBoardAuth(req, res) {
  // Fail closed: unset BOARD_ACCESS_PASSWORD never authorizes schedule/refresh.
  if (!isGateEnabled()) {
    sendJson(res, 503, {
      ok: false,
      error: '访问密码未配置',
      code: 'GATE_MISCONFIGURED',
    })
    return false
  }
  const session = readSession(req)
  if (session.ok) return true
  sendJson(res, 401, { ok: false, error: '未授权', code: 'UNAUTHORIZED' })
  return false
}

function attachApi(middlewares) {
  middlewares.use(async (req, res, next) => {
    try {
      const url = req.url?.split('?')[0]

      if (url === '/api/auth/status' && req.method === 'GET') {
        const session = readSession(req)
        return sendJson(res, 200, {
          ok: true,
          required: true,
          authenticated: session.ok,
          configured: isGateEnabled(),
        })
      }

      if (url === '/api/auth/login' && req.method === 'POST') {
        const body = await readJsonBody(req)
        if (!isGateEnabled()) {
          return sendJson(res, 503, {
            ok: false,
            error: '访问密码未配置',
            code: 'GATE_MISCONFIGURED',
          })
        }
        if (!verifyPassword(body.password)) {
          return sendJson(res, 401, { ok: false, error: '密码错误' })
        }
        const { header } = mintSessionCookie()
        return sendJson(
          res,
          200,
          { ok: true, authenticated: true },
          { 'Set-Cookie': header },
        )
      }

      if (url === '/api/auth/logout' && req.method === 'POST') {
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': clearSessionCookie() },
        )
      }

      if (url === '/api/schedule' && req.method === 'GET') {
        if (!requireBoardAuth(req, res)) return
        const cache = await resolveCache({ force: false })
        return sendJson(res, 200, cache)
      }

      if (url === '/api/refresh' && req.method === 'POST') {
        if (!requireBoardAuth(req, res)) return
        const body = await readJsonBody(req)
        const storeId =
          typeof body.storeId === 'string' && body.storeId.trim()
            ? body.storeId.trim()
            : undefined
        const day =
          body.day === 'today' || body.day === 'tomorrow' ? body.day : undefined
        try {
          const cache = await syncSchedule({ storeId, day })
          return sendJson(res, 200, {
            ok: true,
            syncedAt: cache.syncedAt,
            appointmentCount: cache.appointments.length,
            therapistCount: cache.therapists.length,
            scoped: { storeId: storeId || null, day: day || null },
            cache,
          })
        } catch (err) {
          const fallback = readCache() || buildMockCache()
          return sendJson(res, 200, {
            ok: true,
            warning: String(err?.message || err),
            syncedAt: fallback.syncedAt,
            appointmentCount: fallback.appointments.length,
            therapistCount: fallback.therapists.length,
            cache: fallback,
          })
        }
      }
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: String(err?.message || err),
      })
    }
    next()
  })
}

/**
 * Dev/preview middleware:
 *   GET  /api/auth/status
 *   POST /api/auth/login | /api/auth/logout
 *   GET  /api/schedule   (auth)
 *   POST /api/refresh    (auth; admin secrets server-side)
 */
export function scheduleApiPlugin() {
  return {
    name: 'mai-schedule-api',
    configureServer(server) {
      attachApi(server.middlewares)
    },
    configurePreviewServer(server) {
      attachApi(server.middlewares)
    },
  }
}
