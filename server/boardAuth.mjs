/**
 * Board share-password auth (server-only).
 * Env: BOARD_ACCESS_PASSWORD (required — fail closed when unset)
 * Optional: BOARD_SESSION_SECRET (HMAC key; defaults derived from password)
 *
 * Never import this from client code.
 */

import { createHmac, timingSafeEqual, randomBytes, createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const COOKIE_NAME = 'board_session'
const MAX_AGE_SEC = 60 * 60 * 24 * 14 // 14 days

export function loadEnvFile() {
  for (const name of ['.env.local', '.env']) {
    const p = join(ROOT, name)
    if (!existsSync(p)) continue
    const text = readFileSync(p, 'utf8')
    for (const line of text.split('\n')) {
      const t = line.trim()
      if (!t || t.startsWith('#')) continue
      const i = t.indexOf('=')
      if (i < 0) continue
      const key = t.slice(0, i).trim()
      let val = t.slice(i + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (process.env[key] === undefined) process.env[key] = val
    }
  }
}

function accessPassword() {
  loadEnvFile()
  return process.env.BOARD_ACCESS_PASSWORD || ''
}

function sessionSecret() {
  loadEnvFile()
  if (process.env.BOARD_SESSION_SECRET) return process.env.BOARD_SESSION_SECRET
  const pw = accessPassword()
  // No open-board fallback: without a password we never mint/accept sessions.
  if (!pw) return createHash('sha256').update('mai-board-session:unconfigured').digest('hex')
  return createHash('sha256').update(`mai-board-session:${pw}`).digest('hex')
}

/** True when BOARD_ACCESS_PASSWORD is configured (gate can issue sessions). */
export function isGateEnabled() {
  return Boolean(accessPassword())
}

function sign(payload) {
  return createHmac('sha256', sessionSecret()).update(payload).digest('base64url')
}

function safeEqualStr(a, b) {
  const ba = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  if (ba.length !== bb.length) {
    // still run a compare to reduce timing signal on length mismatch paths
    timingSafeEqual(ba, ba)
    return false
  }
  return timingSafeEqual(ba, bb)
}

export function verifyPassword(input) {
  const expected = accessPassword()
  // Fail closed: empty password never authenticates.
  if (!expected) return false
  return safeEqualStr(String(input ?? ''), expected)
}

export function mintSessionCookie() {
  if (!isGateEnabled()) {
    throw new Error('BOARD_ACCESS_PASSWORD is required to mint a session')
  }
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SEC
  const nonce = randomBytes(8).toString('base64url')
  const payload = `v1.${exp}.${nonce}`
  const sig = sign(payload)
  const value = `${payload}.${sig}`
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return {
    header: `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SEC}${secure}`,
    value,
  }
}

export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
}

function headerCookie(req) {
  // Web Request (Headers) or Node IncomingMessage (plain object)
  const h = req?.headers
  if (!h) return ''
  if (typeof h.get === 'function') return h.get('cookie') || ''
  const raw = h.cookie
  return Array.isArray(raw) ? raw.join('; ') : raw || ''
}

function parseCookies(req) {
  const raw = headerCookie(req)
  const out = {}
  for (const part of raw.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    try {
      out[k] = decodeURIComponent(v)
    } catch {
      out[k] = v
    }
  }
  return out
}

/**
 * Fail closed: unset BOARD_ACCESS_PASSWORD → never ok.
 * Valid HttpOnly signed cookie required when password is configured.
 */
export function readSession(req) {
  if (!isGateEnabled()) {
    return { ok: false, misconfigured: true }
  }
  const cookies = parseCookies(req)
  const token = cookies[COOKIE_NAME]
  if (!token) return { ok: false }
  const parts = token.split('.')
  if (parts.length !== 4) return { ok: false }
  const [ver, expStr, nonce, sig] = parts
  if (ver !== 'v1' || !expStr || !nonce || !sig) return { ok: false }
  const payload = `${ver}.${expStr}.${nonce}`
  const expect = sign(payload)
  if (!safeEqualStr(sig, expect)) return { ok: false }
  const exp = Number(expStr)
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return { ok: false }
  return { ok: true, open: false, exp }
}

export async function readJsonBody(req) {
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

export { COOKIE_NAME, MAX_AGE_SEC }
