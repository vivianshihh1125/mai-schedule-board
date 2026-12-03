import { handleAuthStatus } from '../../../../server/webApi.mjs'

export async function GET(request) {
  return handleAuthStatus(request)
}
