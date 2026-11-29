import { toast } from '@/lib/notify'
import * as api from '@/api'
import type { LoginInput, SignupInput } from '@/contracts'
import { toApiError } from '@/lib/api-error'
import { onSessionExpired } from '@/lib/http'
import { queryClient, queryKeys } from '@/lib/query-client'
import { dropSession, getAuth, getGuestCartId, markExpiredOnBoot, rotateGuestCartId, storeSession } from './session-store'

/**
 * Remove do cache tudo que pertence a um usuário (ou visitante) antes de a
 * identidade mudar: dados privados de uma sessão nunca vazam para a próxima.
 */
async function clearPrivateCache(): Promise<void> {
  await queryClient.cancelQueries({ queryKey: ['me'] })
  await queryClient.cancelQueries({ queryKey: queryKeys.cartRoot })
  queryClient.removeQueries({ queryKey: ['me'] })
  queryClient.removeQueries({ queryKey: queryKeys.cartRoot })
}

/** Recupera a sessão após refresh, validando o token guardado na API. */
export async function bootstrapSession(): Promise<void> {
  if (!getAuth().token) return
  try {
    storeSession(await api.fetchSession())
  } catch (error) {
    // Token inválido/expirado: segue como visitante. Falha de rede: mantém o token para a próxima carga.
    const apiError = toApiError(error)
    if (apiError.status === 401) {
      if (apiError.code === 'SESSION_EXPIRED') markExpiredOnBoot()
      dropSession()
    }
  }
}

export async function signIn(input: LoginInput): Promise<void> {
  const session = await api.login(input, getGuestCartId())
  await clearPrivateCache()
  rotateGuestCartId()
  storeSession(session)
}

export async function signUp(input: SignupInput): Promise<void> {
  const session = await api.signup(input, getGuestCartId())
  await clearPrivateCache()
  rotateGuestCartId()
  storeSession(session)
}

export async function signOut(): Promise<void> {
  const userId = getAuth().user?.id
  try {
    await api.logout()
  } catch {
    // O logout local acontece mesmo se a API estiver indisponível.
  }
  if (userId) sessionStorage.removeItem(`jm:checkout:${userId}`)
  dropSession()
  rotateGuestCartId()
  await clearPrivateCache()
}

/**
 * Expiração detectada em qualquer chamada: encerra a sessão local, limpa o
 * cache privado e delega à aplicação o redirecionamento com retomada.
 * O rascunho do checkout (sessionStorage) é preservado de propósito.
 */
export function installSessionExpiryHandler(onExpired: () => void): () => void {
  return onSessionExpired(() => {
    if (getAuth().status !== 'authenticated') return
    dropSession()
    void clearPrivateCache()
    toast.warning('Sua sessão expirou. Entre novamente para continuar.')
    onExpired()
  })
}
