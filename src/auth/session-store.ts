import { useSyncExternalStore } from 'react'
import type { Session, User } from '@/contracts'

/**
 * Estado de sessão do cliente.
 *
 * O token (opaco, emitido pela API) fica em localStorage para recuperar a
 * sessão após refresh; a senha nunca é armazenada. Os dados do usuário vivem
 * apenas em memória e são revalidados em `GET /auth/session` a cada carga.
 */
export interface AuthState {
  status: 'guest' | 'authenticated'
  user: User | null
  token: string | null
}

const TOKEN_KEY = 'jm:session-token'
const GUEST_CART_KEY = 'jm:guest-cart-id'

let state: AuthState = { status: 'guest', user: null, token: localStorage.getItem(TOKEN_KEY) }
const listeners = new Set<() => void>()

function set(next: AuthState) {
  state = next
  listeners.forEach((listener) => listener())
}

export function getAuth(): AuthState {
  return state
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribeAuth, getAuth)
}

export function storeSession(session: Session): void {
  localStorage.setItem(TOKEN_KEY, session.token)
  set({ status: 'authenticated', user: session.user, token: session.token })
}

export function updateStoredUser(user: User): void {
  if (state.status === 'authenticated') set({ ...state, user })
}

export function dropSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  set({ status: 'guest', user: null, token: null })
}

/** Identidade do carrinho de visitante, enviada em `X-Cart-Id`. */
export function getGuestCartId(): string {
  let id = localStorage.getItem(GUEST_CART_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(GUEST_CART_KEY, id)
  }
  return id
}

/** Após login/logout o visitante passa a ter um carrinho novo e vazio. */
export function rotateGuestCartId(): void {
  localStorage.setItem(GUEST_CART_KEY, crypto.randomUUID())
}

/** Sinaliza que a sessão guardada estava expirada ao carregar a página. */
let expiredOnBoot = false
export function markExpiredOnBoot(): void {
  expiredOnBoot = true
}
export function consumeExpiredOnBoot(): boolean {
  const value = expiredOnBoot
  expiredOnBoot = false
  return value
}
