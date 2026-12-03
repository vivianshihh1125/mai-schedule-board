import { syncSchedule, readCache } from './adminClient.mjs'

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

/**
 * Dev/preview middleware:
 *   GET  /api/schedule  → cached snapshot (syncs if missing)
 *   POST /api/refresh   → force re-sync from admin (server-side credentials)
 */
export function scheduleApiPlugin() {
  return {
    name: 'mai-schedule-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const url = req.url?.split('?')[0]
          if (url === '/api/schedule' && req.method === 'GET') {
            let cache = readCache()
            if (!cache) {
              cache = await syncSchedule()
            }
            return sendJson(res, 200, cache)
          }
          if (url === '/api/refresh' && req.method === 'POST') {
            const cache = await syncSchedule()
            return sendJson(res, 200, {
              ok: true,
              syncedAt: cache.syncedAt,
              appointmentCount: cache.appointments.length,
              therapistCount: cache.therapists.length,
              cache,
            })
          }
        } catch (err) {
          return sendJson(res, 500, {
            ok: false,
            error: String(err?.message || err),
          })
        }
        next()
      })
    },
    configurePreviewServer(server) {
      // Same routes for `vite preview`
      return this.configureServer(server)
    },
  }
}
