import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './authStorage'
import type { AuthTokens, FieldErrors } from '../types'

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly fields: FieldErrors

  constructor(status: number, message: string, fields: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

interface RequestOptions {
  method?: HttpMethod
  body?: unknown
  signal?: AbortSignal
  /** Attach the access token and allow a single refresh-and-retry on 401. */
  auth?: boolean
}

let refreshPromise: Promise<string> | null = null
let authExpiredHandler: (() => void) | null = null

/** Registered by AuthProvider so an expired session can redirect to /login. */
export function setAuthExpiredHandler(handler: (() => void) | null): void {
  authExpiredHandler = handler
}

function notifyAuthExpired(): void {
  authExpiredHandler?.()
}

function send(
  path: string,
  method: HttpMethod,
  body: unknown,
  access: string | null,
  signal?: AbortSignal,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (access) headers.Authorization = `Bearer ${access}`

  return fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
}

/** Shared by concurrent callers: one refresh request, one rotated token pair. */
export function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

async function performRefresh(): Promise<string> {
  const refresh = getRefreshToken()
  if (!refresh) throw new ApiError(401, 'Session expirée. Veuillez vous reconnecter.')

  const response = await send('/auth/refresh/', 'POST', { refresh }, null)
  if (!response.ok) {
    clearTokens()
    throw new ApiError(response.status, 'Session expirée. Veuillez vous reconnecter.')
  }

  const tokens = await parseResponse<AuthTokens>(response)
  // Do not resurrect the session if logout cleared the token while refreshing.
  if (getRefreshToken() !== refresh) {
    throw new ApiError(401, 'Session expirée. Veuillez vous reconnecter.')
  }
  setTokens(tokens.access, tokens.refresh)
  return tokens.access
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, auth = true } = options
  const access = auth ? getAccessToken() : null
  const response = await send(path, method, body, access, signal)

  if (response.status !== 401 || !access) {
    return parseResponse<T>(response)
  }

  let nextAccess: string
  try {
    nextAccess = await refreshAccessToken()
  } catch (error) {
    if (!signal?.aborted) {
      clearTokens()
      notifyAuthExpired()
    }
    throw error
  }

  const retried = await send(path, method, body, nextAccess, signal)
  if (retried.status === 401 && !signal?.aborted) {
    clearTokens()
    notifyAuthExpired()
  }
  return parseResponse<T>(retried)
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T

  const contentType = response.headers.get('content-type') ?? ''
  const text = await response.text()

  if (!response.ok) {
    const payload = readJson(text)
    const fields = extractFieldErrors(payload)
    const detail =
      readDetail(payload) ??
      firstFieldError(fields) ??
      `L’API a répondu ${response.status} ${response.statusText}`.trim()
    throw new ApiError(response.status, detail, fields)
  }

  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(
      `Réponse API inattendue (${contentType || 'type de contenu inconnu'}). Vérifiez la configuration de l’API.`,
    )
  }
  if (!text) return undefined as T

  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('La réponse de l’API contient un JSON invalide.')
  }
}

function readJson(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function extractFieldErrors(payload: unknown): FieldErrors {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {}

  const fields: FieldErrors = {}
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      fields[key] = value as string[]
    }
  }
  return fields
}

function readDetail(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const detail = (payload as Record<string, unknown>).detail
  return typeof detail === 'string' ? detail : null
}

function firstFieldError(fields: FieldErrors): string | null {
  for (const messages of Object.values(fields)) {
    if (messages.length > 0) return messages[0]
  }
  return null
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Une erreur inattendue est survenue.'
}
