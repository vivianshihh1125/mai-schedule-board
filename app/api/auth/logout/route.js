import { handleAuthLogout } from '../../../../server/webApi.mjs'

export async function POST() {
  return handleAuthLogout()
}
