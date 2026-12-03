import { handleSchedule } from '../../../server/webApi.mjs'

export async function GET(request) {
  return handleSchedule(request)
}
