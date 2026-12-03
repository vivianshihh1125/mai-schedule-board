#!/usr/bin/env node
import { syncSchedule } from './adminClient.mjs'

const force = process.argv.includes('--force-login')

try {
  const cache = await syncSchedule({ forceLogin: force })
  console.log(
    JSON.stringify(
      {
        ok: true,
        syncedAt: cache.syncedAt,
        rangeStart: cache.rangeStart,
        rangeEnd: cache.rangeEnd,
        therapists: cache.therapists.length,
        appointments: cache.appointments.length,
        meta: cache.meta,
      },
      null,
      2,
    ),
  )
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: String(err?.message || err) }))
  process.exit(1)
}
