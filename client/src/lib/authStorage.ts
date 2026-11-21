const REFRESH_TOKEN_KEY = 'rouli.refresh_token'

/** Access token lives in memory only; the refresh token survives reloads. */
let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function getRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setTokens(access: string, refresh: string): void {
  accessToken = access
  try {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refresh)
  } catch {
    // Storage can be unavailable (private mode); the in-memory token still works.
  }
}

export function clearTokens(): void {
  accessToken = null
  try {
    window.localStorage.removeItem(REFRESH_TOKEN_KEY)
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}
