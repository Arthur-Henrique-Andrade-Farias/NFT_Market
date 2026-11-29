import type { ApiErrorCode } from '@/contracts'

export type ClientErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'TIMEOUT' | 'CANCELED' | 'INVALID_RESPONSE' | 'UNKNOWN'

/** Erro normalizado de toda chamada REST: é o único tipo de erro que a UI conhece. */
export class ApiError extends Error {
  constructor(
    readonly code: ClientErrorCode,
    message: string,
    readonly status: number | null = null,
    readonly fields: Record<string, string> = {},
    readonly details: unknown = undefined,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  /** Falhas em que repetir a mesma chamada pode funcionar. */
  get isTransient(): boolean {
    return (
      this.code === 'NETWORK_ERROR' ||
      this.code === 'TIMEOUT' ||
      this.code === 'TRANSIENT_FAILURE' ||
      (this.status !== null && this.status >= 500)
    )
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError('UNKNOWN', error instanceof Error ? error.message : 'Erro inesperado.')
}

export function errorMessage(error: unknown): string {
  const apiError = toApiError(error)
  switch (apiError.code) {
    case 'NETWORK_ERROR':
      return 'Sem conexão com o servidor. Verifique sua rede e tente novamente.'
    case 'TIMEOUT':
      return 'O servidor demorou para responder. Tente novamente.'
    case 'INVALID_RESPONSE':
      return 'Recebemos uma resposta inesperada do servidor.'
    default:
      return apiError.message
  }
}
