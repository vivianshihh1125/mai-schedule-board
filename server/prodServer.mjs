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
import {
  handleAuthLogin,
  handleAuthLogout,
  handleAuthStatus,
  handleRefresh,
  handleSchedule,
} from './webApi.mjs'
import { isGateEnabled, loadEnvFile } from './boardAuth.mjs'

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

async function nodeReqToWebRequest(req, url) {
  const host = req.headers.host || `127.0.0.1:${PORT}`
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) {
    if (v == null) continue
    headers.set(k, Array.isArray(v) ? v.join(', ') : String(v))
  }
  const init = { method: req.method || 'GET', headers }
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = []
    for await (const c of req) chunks.push(c)
    init.body = Buffer.concat(chunks)
  }
  return new Request(`http://${host}${url}`, init)
}

async function writeWebResponse(res, response) {
  const headers = {}
  response.headers.forEach((v, k) => {
    headers[k] = v
  })
  const buf = Buffer.from(await response.arrayBuffer())
  res.writeHead(response.status, headers)
  res.end(buf)
}

async function handleApi(req, res, url) {
  const request = await nodeReqToWebRequest(req, url)
  let response
  if (url === '/api/auth/status' && req.method === 'GET') {
    response = await handleAuthStatus(request)
  } else if (url === '/api/auth/login' && req.method === 'POST') {
    response = await handleAuthLogin(request)
  } else if (url === '/api/auth/logout' && req.method === 'POST') {
    response = await handleAuthLogout()
  } else if (url === '/api/schedule' && req.method === 'GET') {
    response = await handleSchedule(request)
  } else if (url === '/api/refresh' && req.method === 'POST') {
    response = await handleRefresh(request)
  } else {
    return false
  }
  await writeWebResponse(res, response)
  return true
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
