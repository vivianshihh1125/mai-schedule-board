import { handleAuthLogin } from '../../../../server/webApi.mjs'

export async function POST(request) {
  return handleAuthLogin(request)
}
