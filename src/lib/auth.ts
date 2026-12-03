export class AuthRequiredError extends Error {
  constructor(message = '需要密码') {
    super(message)
    this.name = 'AuthRequiredError'
  }
}

export interface AuthStatus {
  required: boolean
  authenticated: boolean
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await fetch('/api/auth/status', { credentials: 'include' })
  if (!res.ok) {
    // If auth API missing, treat as open (older deploys)
    return { required: false, authenticated: true }
  }
  const body = await res.json()
  return {
    required: Boolean(body.required),
    authenticated: Boolean(body.authenticated),
  }
}

export async function loginWithPassword(password: string): Promise<void> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || body?.ok === false) {
    throw new Error(body?.error || '密码错误')
  }
}

export async function logoutBoard(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
}
