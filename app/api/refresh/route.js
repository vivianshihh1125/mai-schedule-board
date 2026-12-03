import { handleRefresh } from '../../../server/webApi.mjs'

export async function POST(request) {
  return handleRefresh(request)
}