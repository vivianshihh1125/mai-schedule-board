/**
 * Server-only FastAdmin client. Credentials from env — never import from client code.
 *
 * Env:
 *   MAI_ADMIN_BASE   (default https://wxapp.maimassage.com)
 *   MAI_ADMIN_USER
 *   MAI_ADMIN_PASSWORD
 */

import {
  writeFileSync,
  readFileSync,
  mkdirSync,
  existsSync,
  accessSync,
  constants as fsConstants,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { STORE_MAP } from './stores.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

/**
 * Serverless hosts (Vercel/Cursor Apps) ship a read-only `/var/task`.
 * Prefer a writable cache dir under /tmp, fall back to repo data/cache locally.
 */
function resolveCacheDir() {
  const candidates = []
  if (process.env.MAI_CACHE_DIR) candidates.push(process.env.MAI_CACHE_DIR)
  // Always allow /tmp on Lambda/Vercel-style runtimes
  if (
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.CURSOR_APP_ID ||
    process.cwd().startsWith('/var/task')
  ) {
    candidates.push(join(tmpdir(), 'mai-schedule-board'))
  }
  candidates.push(join(ROOT, 'data', 'cache'))
  candidates.push(join(tmpdir(), 'mai-schedule-board'))

  for (const dir of candidates) {
    try {
      mkdirSync(dir, { recursive: true })
      accessSync(dir, fsConstants.W_OK)
      return dir
    } catch {
      // try next
    }
  }
  return join(tmpdir(), 'mai-schedule-board')
}

let CACHE_DIR = resolveCacheDir()
let CACHE_PATH = join(CACHE_DIR, 'schedule.json')
let COOKIE_PATH = join(CACHE_DIR, '.session-cookies')

/** In-memory jar for the current isolate (survives warm serverless invocations). */
let memoryJar = null
/** Last successful sync payload when disk cache cannot be written. */
let memoryCache = null

function refreshPaths() {
  CACHE_DIR = resolveCacheDir()
  CACHE_PATH = join(CACHE_DIR, 'schedule.json')
  COOKIE_PATH = join(CACHE_DIR, '.session-cookies')
}

const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const STATUS_LABELS = {
  [-1]: '待支付',
  0: '待到店',
  1: '待起钟',
  2: '服务中',
  3: '已完成',
  4: '退款中',
  5: '已退款',
  6: '待评价',
  7: '已评价',
  8: '已取消',
  9: '已关闭',
  10: '投诉待处理',
  11: '投诉已处理',
  12: '挂单',
}

function loadEnvFile() {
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

/** Business day rolls at 02:00 Asia/Shanghai (not calendar midnight). */
const BUSINESS_DAY_ROLLOVER_HOUR = 2

function shanghaiDateString(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/** Before 02:00 Shanghai still belongs to the previous calendar day. */
function shanghaiBusinessDateString(d = new Date()) {
  const shifted = new Date(
    d.getTime() - BUSINESS_DAY_ROLLOVER_HOUR * 60 * 60 * 1000,
  )
  return shanghaiDateString(shifted)
}

function nextShanghaiDate(dateStr) {
  const anchor = new Date(`${dateStr}T12:00:00+08:00`)
  const next = new Date(anchor.getTime() + 24 * 60 * 60 * 1000)
  return shanghaiDateString(next)
}

function parseCookieJar(text) {
  const map = new Map()
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue
    const parts = line.split('\t')
    if (parts.length < 7) continue
    map.set(parts[5], parts[6])
  }
  return map
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
}

function applySetCookie(jar, headers) {
  const raw = headers.getSetCookie?.() ?? []
  const list = raw.length
    ? raw
    : headers.get('set-cookie')
      ? [headers.get('set-cookie')]
      : []
  for (const c of list) {
    if (!c) continue
    const [pair] = c.split(';')
    const eq = pair.indexOf('=')
    if (eq < 0) continue
    jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim())
  }
}

function saveJar(jar) {
  memoryJar = jar
  refreshPaths()
  try {
    mkdirSync(dirname(COOKIE_PATH), { recursive: true })
    const lines = ['# Netscape HTTP Cookie File']
    for (const [k, v] of jar) {
      lines.push(`wxapp.maimassage.com\tFALSE\t/\tFALSE\t0\t${k}\t${v}`)
    }
    writeFileSync(COOKIE_PATH, lines.join('\n') + '\n')
  } catch (err) {
    // Read-only bundle FS (EROFS) must not abort a successful admin login.
    console.warn('[admin] cookie jar not persisted:', err?.message || err)
  }
}

function loadJar() {
  if (memoryJar && memoryJar.size > 0) return new Map(memoryJar)
  refreshPaths()
  try {
    if (!existsSync(COOKIE_PATH)) return new Map()
    return parseCookieJar(readFileSync(COOKIE_PATH, 'utf8'))
  } catch {
    return new Map()
  }
}

async function adminFetch(base, jar, path, { method = 'GET', body, headers = {} } = {}) {
  const url = path.startsWith('http') ? path : `${base}${path}`
  const res = await fetch(url, {
    method,
    redirect: 'manual',
    headers: {
      'User-Agent': UA,
      Cookie: cookieHeader(jar),
      ...headers,
    },
    body,
  })
  applySetCookie(jar, res.headers)
  return res
}

async function ensureLogin(base, jar, user, password) {
  // Probe: order index should JSON when authed
  const probe = await adminFetch(
    base,
    jar,
    '/back.php/order/project/index?offset=0&limit=1',
    {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
        Referer: `${base}/back.php/order/project?addtabs=1`,
      },
    },
  )
  const probeText = await probe.text()
  try {
    const j = JSON.parse(probeText)
    if (typeof j.total === 'number' && Array.isArray(j.rows)) {
      saveJar(jar)
      return
    }
  } catch {
    // need login
  }

  const loginPage = await adminFetch(base, jar, '/back.php/index/login')
  const html = await loginPage.text()
  const tokenMatch = html.match(/name="__token__"\s+value="([^"]+)"/)
  if (!tokenMatch) {
    // Already redirected / logged in without token form
    if (html.includes('controllername":"index"') || jar.has('keeplogin')) {
      saveJar(jar)
      return
    }
    throw new Error('Login page missing CSRF token')
  }
  const body = new URLSearchParams({
    __token__: tokenMatch[1],
    username: user,
    password,
    keeplogin: '1',
  })
  const loginRes = await adminFetch(base, jar, '/back.php/index/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json, text/javascript, */*; q=0.01',
    },
    body,
  })
  const loginJson = JSON.parse(await loginRes.text())
  if (loginJson.code !== 1) {
    throw new Error(`Admin login failed: ${loginJson.msg || 'unknown'}`)
  }
  saveJar(jar)
}

function maskPhone(phone) {
  if (!phone) return undefined
  if (String(phone).includes('*')) return String(phone)
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length < 7) return '****'
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`
}

function toIsoShanghai(date, hm) {
  if (!date || !hm) return undefined
  const parts = String(hm).trim().split(':').map(Number)
  const pad = (n) => String(n ?? 0).padStart(2, '0')
  return `${date}T${pad(parts[0])}:${pad(parts[1] || 0)}:${pad(parts[2] || 0)}+08:00`
}

function normalizeDateTime(value, fallbackDate) {
  if (!value) return undefined
  const v = String(value).trim()
  if (!v || v === '0' || v.startsWith('0000')) return undefined
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(v)) {
    return v.replace(' ', 'T') + '+08:00'
  }
  if (/^\d{1,2}:\d{2}/.test(v) && fallbackDate) {
    return toIsoShanghai(fallbackDate, v)
  }
  return undefined
}

const CHANNEL_HINT =
  /点评|大众点评|抖音|小程序|美团|高德|快手|视频号|企微|微信|电话|线下|到店|霸王餐|口碑|饿了么|支付宝|其他/

function pickString(...vals) {
  for (const v of vals) {
    if (v == null) continue
    if (typeof v === 'string') {
      const t = v.trim()
      if (t) return t
    }
    if (typeof v === 'number' && Number.isFinite(v)) return String(v)
    if (typeof v === 'object') {
      const nested = pickString(
        v.name,
        v.title,
        v.text,
        v.label,
        v.value,
        v.platform_name,
        v.channel_name,
      )
      if (nested) return nested
    }
  }
  return undefined
}

/** Best-effort channel/source label from FastAdmin order / project row. */
function extractChannel(row, project) {
  const known = pickString(
    row.platform_text,
    row.from_text,
    row.source_text,
    row.channel_text,
    row.order_platform_text,
    row.come_from_text,
    row.sale_channel_text,
    row.type_text,
    row.order_type_text,
    row.platform_name,
    row.channel_name,
    row.from_name,
    row.platform,
    row.channel,
    row.source,
    row.from,
    row.come_from,
    row.order_from,
    row.book_from,
    row.sale_channel,
    row.order_platform,
    project?.platform_text,
    project?.from_text,
    project?.channel_text,
    project?.platform,
    project?.channel,
    project?.source,
  )
  if (known && (CHANNEL_HINT.test(known) || known.length <= 12)) return known

  for (const obj of [row, project, row.store, row.user].filter(Boolean)) {
    for (const [k, v] of Object.entries(obj)) {
      if (/status|time|date|phone|mobile|sn$|_id$|^id$/i.test(k)) continue
      if (typeof v === 'string' && CHANNEL_HINT.test(v)) return v.trim()
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const n = pickString(v.name, v.title, v.text, v.label)
        if (n && CHANNEL_HINT.test(n)) return n
      }
    }
  }
  return known || undefined
}

function fieldProbe(rows) {
  const row = rows.find((r) => r && typeof r === 'object')
  if (!row) return null
  const project = Array.isArray(row.orderproject) ? row.orderproject[0] : null
  const channelSamples = []
  for (const r of rows.slice(0, 12)) {
    const p = Array.isArray(r.orderproject) ? r.orderproject[0] : null
    const ch = extractChannel(r, p)
    if (ch) channelSamples.push(ch)
  }
  return {
    orderKeys: Object.keys(row).slice(0, 80),
    projectKeys: project ? Object.keys(project).slice(0, 80) : [],
    channelSamples: [...new Set(channelSamples)].slice(0, 12),
  }
}

function mapRows(rows) {
  const therapists = new Map()
  const appointments = []

  for (const row of rows) {
    const adminStoreId = Number(row.store_id)
    const store = STORE_MAP.find((s) => s.adminId === adminStoreId)
    if (!store) continue
    const projects = row.orderproject || []
    for (const p of projects) {
      const eid = String(p.eid ?? '')
      if (!eid || eid === '0') continue
      const therapistName = p.real_name || p.work_name || `养生师${eid}`
      if (!therapists.has(eid)) {
        therapists.set(eid, {
          id: eid,
          name: therapistName,
          storeId: store.id,
          workName: p.work_name || undefined,
          eidNumber: p.eid_number || undefined,
        })
      }
      const scheduledStart =
        normalizeDateTime(
          p.clock_date && p.start_time
            ? `${p.clock_date} ${p.start_time}`
            : null,
        ) ||
        toIsoShanghai(p.clock_date || row.make_date, p.start_time) ||
        toIsoShanghai(row.make_date, row.make_time)
      let scheduledEnd =
        normalizeDateTime(
          p.clock_end_date && p.over_time
            ? `${p.clock_end_date} ${p.over_time}`
            : null,
        ) || toIsoShanghai(p.clock_end_date || p.over_date || p.clock_date, p.over_time)
      // If admin left over_time empty, keep the row with a 60-minute default window
      // instead of dropping the appointment entirely (was a common silent drop).
      if (scheduledStart && !scheduledEnd) {
        const startMs = Date.parse(scheduledStart)
        if (Number.isFinite(startMs)) {
          const d = new Date(startMs + 60 * 60 * 1000)
          const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Shanghai',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23',
          }).formatToParts(d)
          const get = (t) => parts.find((part) => part.type === t)?.value || '00'
          scheduledEnd = `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+08:00`
        }
      }
      if (!scheduledStart || !scheduledEnd) continue

      const status = Number(p.order_do_status)
      appointments.push({
        id: String(p.id),
        orderId: String(row.id),
        orderSn: String(row.order_sn || ''),
        orderProjectSn: String(p.order_project_sn || ''),
        storeId: store.id,
        storeName: store.name,
        therapistId: eid,
        therapistName,
        serviceName: p.project_name || row.product_name || '项目',
        scheduledArrivalAt: toIsoShanghai(row.make_date, row.make_time),
        scheduledStartAt: scheduledStart,
        scheduledEndAt: scheduledEnd,
        actualStartAt: normalizeDateTime(p.actual_clock_start),
        actualEndAt: normalizeDateTime(p.actual_clock_end),
        customerNickname: row.ta_real_name || row.user_name || undefined,
        customerPhoneMasked: maskPhone(row.ta_phone || row.mobile),
        channel: extractChannel(row, p),
        status,
        statusLabel: STATUS_LABELS[status] ?? `状态${status}`,
      })
    }
  }

  return {
    therapists: [...therapists.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-CN'),
    ),
    appointments,
    fieldProbe: fieldProbe(rows),
  }
}

async function fetchOrders(base, jar, rangeStart, rangeEnd, adminStoreIds) {
  const filter = {
    store_id: adminStoreIds.join(','),
    make_data: `${rangeStart} - ${rangeEnd}`,
  }
  const op = {
    store_id: 'IN',
    make_data: 'RANGE',
  }
  const qs = new URLSearchParams({
    addtabs: '1',
    sort: 'id',
    order: 'desc',
    offset: '0',
    limit: '500',
    filter: JSON.stringify(filter),
    op: JSON.stringify(op),
  })
  const res = await adminFetch(
    base,
    jar,
    `/back.php/order/project/index?${qs}`,
    {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
        Referer: `${base}/back.php/order/project?addtabs=1`,
      },
    },
  )
  const text = await res.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`Order API returned non-JSON (HTTP ${res.status})`)
  }
  if (!Array.isArray(data.rows)) {
    throw new Error('Order API missing rows — session may be invalid')
  }
  return data
}

export function readCache() {
  if (memoryCache) return memoryCache
  refreshPaths()
  try {
    if (!existsSync(CACHE_PATH)) return null
    return JSON.parse(readFileSync(CACHE_PATH, 'utf8'))
  } catch {
    return null
  }
}

function persistCache(cache) {
  memoryCache = cache
  refreshPaths()
  try {
    mkdirSync(dirname(CACHE_PATH), { recursive: true })
    writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2))
  } catch (err) {
    console.warn('[admin] schedule cache not persisted:', err?.message || err)
  }
}

function appointmentShanghaiDate(iso) {
  if (!iso) return null
  try {
    return shanghaiDateString(new Date(iso))
  } catch {
    return null
  }
}

/**
 * Merge a scoped fetch into the existing today/tomorrow multi-store cache
 * so a single-store refresh does not wipe other shops.
 */
function dateInRange(d, rangeStart, rangeEnd) {
  return Boolean(d && d >= rangeStart && d <= rangeEnd)
}

function mergeScopedIntoCache(existing, mapped, { storeIds, rangeStart, rangeEnd, rawMeta }) {
  const storeSet = new Set(storeIds)
  const kept = (existing?.appointments || []).filter((a) => {
    if (!storeSet.has(a.storeId)) return true
    const sched = appointmentShanghaiDate(a.scheduledStartAt)
    const arrival = appointmentShanghaiDate(a.scheduledArrivalAt)
    const actual = appointmentShanghaiDate(a.actualStartAt)
    // Drop anything that could be refreshed by this make_date / actual window.
    if (dateInRange(sched, rangeStart, rangeEnd)) return false
    if (dateInRange(arrival, rangeStart, rangeEnd)) return false
    if (dateInRange(actual, rangeStart, rangeEnd)) return false
    return true
  })

  const therapistsById = new Map()
  for (const t of existing?.therapists || []) {
    if (!storeSet.has(t.storeId)) therapistsById.set(t.id, t)
  }
  for (const t of mapped.therapists) therapistsById.set(t.id, t)

  const today = shanghaiBusinessDateString()
  const tomorrow = nextShanghaiDate(today)
  const appointments = [...kept, ...mapped.appointments]

  return {
    syncedAt: new Date().toISOString(),
    source: 'api',
    rangeStart: existing?.rangeStart || today,
    rangeEnd: existing?.rangeEnd || tomorrow,
    stores: STORE_MAP,
    therapists: [...therapistsById.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-CN'),
    ),
    appointments,
    meta: {
      rawTotal: rawMeta?.rawTotal,
      rawFetched: rawMeta?.rawFetched,
      appointmentCount: appointments.length,
      cacheDir: CACHE_DIR,
      fieldProbe: mapped.fieldProbe,
      scoped: { storeIds, rangeStart, rangeEnd },
    },
  }
}

/**
 * Sync from FastAdmin.
 *
 * Options:
 * - storeId / storeIds: limit to those board store ids (default: all cooperating)
 * - day: 'today' keeps make_date window today→tomorrow (so 明日预约 + 今日起钟
 *   is not missed). 'tomorrow' = tomorrow only. omit → today+tomorrow.
 * - forceLogin: drop cookie jar and re-auth
 *
 * Scoped syncs merge into the existing cache instead of replacing it.
 */
export async function syncSchedule({
  forceLogin = false,
  storeId,
  storeIds,
  day,
} = {}) {
  loadEnvFile()
  const base = (process.env.MAI_ADMIN_BASE || 'https://wxapp.maimassage.com').replace(
    /\/$/,
    '',
  )
  const user = process.env.MAI_ADMIN_USER
  const password = process.env.MAI_ADMIN_PASSWORD
  if (!user || !password) {
    throw new Error('Missing MAI_ADMIN_USER / MAI_ADMIN_PASSWORD in env')
  }

  const requestedIds = storeIds?.length
    ? storeIds
    : storeId
      ? [storeId]
      : null
  let selectedStores = STORE_MAP
  if (requestedIds) {
    selectedStores = requestedIds
      .map((id) => STORE_MAP.find((s) => s.id === id))
      .filter(Boolean)
    if (selectedStores.length === 0) {
      throw new Error('未知门店')
    }
  }

  // Business-day「今日」(rolls at 02:00 Asia/Shanghai).
  const today = shanghaiBusinessDateString()
  let rangeStart = today
  let rangeEnd = nextShanghaiDate(today)
  // Board is today-only, but FastAdmin filters by 预约到店(make_date). Keep
  // next calendar/business day in the window so early clock-ins still sync.
  if (day === 'today' || day == null) {
    rangeStart = today
    rangeEnd = nextShanghaiDate(today)
  } else if (day === 'tomorrow') {
    rangeStart = nextShanghaiDate(today)
    rangeEnd = rangeStart
  } else {
    throw new Error('day 仅支持 today / tomorrow')
  }

  const scoped = Boolean(requestedIds)

  const jar = forceLogin ? new Map() : loadJar()
  await ensureLogin(base, jar, user, password)

  const adminIds = selectedStores.map((s) => s.adminId)
  const data = await fetchOrders(base, jar, rangeStart, rangeEnd, adminIds)
  const mapped = mapRows(data.rows)
  const rawMeta = {
    rawTotal: data.total,
    rawFetched: data.rows.length,
  }

  if (scoped) {
    const cache = mergeScopedIntoCache(readCache(), mapped, {
      storeIds: selectedStores.map((s) => s.id),
      rangeStart,
      rangeEnd,
      rawMeta,
    })
    persistCache(cache)
    return cache
  }

  const cache = {
    syncedAt: new Date().toISOString(),
    source: 'api',
    rangeStart,
    rangeEnd,
    stores: STORE_MAP,
    therapists: mapped.therapists,
    appointments: mapped.appointments,
    meta: {
      ...rawMeta,
      appointmentCount: mapped.appointments.length,
      cacheDir: CACHE_DIR,
      fieldProbe: mapped.fieldProbe,
    },
  }

  persistCache(cache)
  return cache
}

export { CACHE_PATH, STORE_MAP }
