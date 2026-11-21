import { request } from './api'
import { setTokens } from './authStorage'
import type {
  AuthSession,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
  User,
} from '../types'

export async function login(payload: LoginPayload): Promise<User> {
  const session = await request<AuthSession>('/auth/login/', {
    method: 'POST',
    body: payload,
    auth: false,
  })
  setTokens(session.access, session.refresh)
  return session.user
}

export async function register(payload: RegisterPayload): Promise<User> {
  const session = await request<AuthSession>('/auth/register/', {
    method: 'POST',
    body: payload,
    auth: false,
  })
  setTokens(session.access, session.refresh)
  return session.user
}

export function fetchMe(signal?: AbortSignal): Promise<User> {
  return request<User>('/auth/me/', { signal })
}

export function updateMe(payload: UpdateProfilePayload): Promise<User> {
  return request<User>('/auth/me/', { method: 'PATCH', body: payload })
}

export async function logout(refresh: string): Promise<void> {
  await request<undefined>('/auth/logout/', {
    method: 'POST',
    body: { refresh },
    auth: false,
  })
}
