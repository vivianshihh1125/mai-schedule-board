#!/usr/bin/env node
/**
 * Production server for Cursor publish-app / Node hosting.
 * Serves dist/ + the same /api/* routes (auth + schedule sync).
 * Secrets: BOARD_ACCESS_PASSWORD, MAI_ADMIN_*, BOARD_SESSION_SECRET (optional)
 * Does not use Cursor agent tokens — only process.env on the hosting server.
 */

import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, extname, dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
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

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DIST = join(ROOT, 'dist')
const PORT = Number(process.env.PORT || 3000)

loadEnvFile()

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(JSON.stringify(body))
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
    console.warn('[prod] sync failed, using mock:', err?.message || err)
    return buildMockCache()
  }
}

function requireAuth(req, res) {
  // Fail closed: unset BOARD_ACCESS_PASSWORD never authorizes schedule/refresh.
  if (!isGateEnabled()) {
    sendJson(res, 503, {
      ok: false,
      error: '访问密码未配置',
      code: 'GATE_MISCONFIGURED',
    })
    return false
  }
  if (readSession(req).ok) return true
  sendJson(res, 401, { ok: false, error: '未授权', code: 'UNAUTHORIZED' })
  return false
}

async function handleApi(req, res, url) {
  if (url === '/api/auth/status' && req.method === 'GET') {
    // Password gate is always required for schedule data (fail closed).
    return sendJson(res, 200, {
      ok: true,
      required: true,
      authenticated: readSession(req).ok,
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
    return sendJson(res, 200, { ok: true, authenticated: true }, { 'Set-Cookie': header })
  }
  if (url === '/api/auth/logout' && req.method === 'POST') {
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() })
  }
  if (url === '/api/schedule' && req.method === 'GET') {
    if (!requireAuth(req, res)) return
    const cache = await resolveCache()
    return sendJson(res, 200, cache)
  }
  if (url === '/api/refresh' && req.method === 'POST') {
    if (!requireAuth(req, res)) return
    try {
      const cache = await syncSchedule()
      return sendJson(res, 200, {
        ok: true,
        syncedAt: cache.syncedAt,
        appointmentCount: cache.appointments.length,
        therapistCount: cache.therapists.length,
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
  return false
}

function serveStatic(req, res, urlPath) {
  let decoded
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    res.writeHead(400)
    res.end('Bad path')
    return
  }
  // Reject null bytes and ".." segments before joining (path traversal).
  if (decoded.includes('\0') || decoded.split('/').includes('..')) {
    res.writeHead(400)
    res.end('Bad path')
    return
  }

  const distRoot = resolve(DIST)
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '')
  let file = resolve(distRoot, rel)

  // Resolved path must stay inside dist/ (handles absolute / encoded escapes).
  if (file !== distRoot && !file.startsWith(distRoot + sep)) {
    res.writeHead(403)
    res.end('Forbidden')
    return
  }

  // SPA fallback — only to a file that is still under dist/
  if (!existsSync(file) || !statSync(file).isFile()) {
    file = join(distRoot, 'index.html')
  }
  if (!existsSync(file)) {
    res.writeHead(404)
    res.end('Not built. Run npm run build.')
    return
  }
  const ext = extname(file)
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
  res.end(readFileSync(file))
}

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0]
  try {
    if (url.startsWith('/api/')) {
      const handled = await handleApi(req, res, url)
      if (handled === false) {
        sendJson(res, 404, { ok: false, error: 'Not found' })
      }
      return
    }
    serveStatic(req, res, url)
  } catch (err) {
    sendJson(res, 500, { ok: false, error: String(err?.message || err) })
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[schedule-board] listening on http://0.0.0.0:${PORT}`)
  console.log(
    `[schedule-board] gate=${isGateEnabled() ? 'on' : 'MISCONFIGURED (BOARD_ACCESS_PASSWORD required)'}`,
  )
})
