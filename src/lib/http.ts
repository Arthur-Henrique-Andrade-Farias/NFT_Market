import axios, { AxiosError } from 'axios'
import type { ZodType } from 'zod'
import { getAuth, getGuestCartId } from '@/auth/session-store'
import { apiErrorBodySchema } from '@/contracts'
import { env } from '@/env'
import { ApiError } from './api-error'

/** Cliente HTTP único da aplicação. Todas as chamadas REST passam por aqui. */
export const http = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeoutMs,
  headers: { Accept: 'application/json' },
})

type ExpiredListener = () => void
const expiredListeners = new Set<ExpiredListener>()

/** Notifica quando a API responde que a sessão em uso expirou. */
export function onSessionExpired(listener: ExpiredListener): () => void {
  expiredListeners.add(listener)
  return () => expiredListeners.delete(listener)
}

/**
 * Portão de rede: quando definido, toda requisição aguarda essa promessa antes
 * de sair. A aplicação usa isso para renderizar imediatamente enquanto a camada
 * de rede termina de iniciar (ex.: registro do service worker dos mocks) — o
 * cliente HTTP não sabe o que está esperando, só que a rede ainda não está pronta.
 */
let networkGate: Promise<unknown> = Promise.resolve()
export function setNetworkGate(gate: Promise<unknown>): void {
  networkGate = gate
}
export function whenNetworkReady(): Promise<unknown> {
  return networkGate
}

http.interceptors.request.use(async (config) => {
  await networkGate
  const { token } = getAuth()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  config.headers.set('X-Cart-Id', getGuestCartId())
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) return Promise.reject(new ApiError('CANCELED', 'Requisição cancelada.'))
    if (!(error instanceof AxiosError)) return Promise.reject(error)

    if (!error.response) {
      const timedOut = error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT
      return Promise.reject(
        timedOut
          ? new ApiError('TIMEOUT', 'Tempo de resposta esgotado.')
          : new ApiError('NETWORK_ERROR', 'Falha de conexão.'),
      )
    }

    const parsed = apiErrorBodySchema.safeParse(error.response.data)
    const status = error.response.status
    if (!parsed.success) {
      return Promise.reject(new ApiError('UNKNOWN', `Erro inesperado do servidor (HTTP ${status}).`, status))
    }
    const { code, message, fields, details } = parsed.data.error
    // Só é "expiração" se a requisição foi enviada com o token ainda vigente no cliente.
    const sentToken = String(error.config?.headers?.get('Authorization') ?? '').replace('Bearer ', '')
    if (code === 'SESSION_EXPIRED' && sentToken && sentToken === getAuth().token) {
      expiredListeners.forEach((listener) => listener())
    }
    return Promise.reject(new ApiError(code, message, status, fields ?? {}, details))
  },
)

/** Valida a resposta contra o contrato; divergência vira erro tipado, não `any`. */
export function parseResponse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    console.error('Resposta fora do contrato', result.error.issues)
    throw new ApiError('INVALID_RESPONSE', 'Resposta fora do contrato esperado.')
  }
  return result.data
}
