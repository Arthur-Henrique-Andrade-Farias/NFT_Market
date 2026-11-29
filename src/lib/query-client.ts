import { QueryClient } from '@tanstack/react-query'
import { toApiError } from './api-error'

/**
 * Política de cache e retries (documentada em ARCHITECTURE.md):
 * - staleTime 30 s: navegação entre telas reaproveita o cache e revalida em segundo plano;
 * - gcTime 5 min;
 * - queries: até 2 retries com backoff (1 s, 2 s) apenas para falhas transitórias
 *   (rede, timeout, 5xx). 4xx nunca é repetido;
 * - mutations: sem retry automático — repetir uma escrita só é seguro com
 *   idempotência, tratada explicitamente na criação de pedido.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (failureCount, error) => toApiError(error).isTransient && failureCount < 2,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
      mutations: { retry: false },
    },
  })
}

/** Chaves de cache. Dados privados ficam sob `['me', userId]`: isolados por usuário. */
export const queryKeys = {
  nfts: ['nfts'] as const,
  nftList: (query: object) => ['nfts', 'list', query] as const,
  nftDetail: (id: string) => ['nfts', 'detail', id] as const,
  cartRoot: ['cart'] as const,
  cart: (identity: string) => ['cart', identity] as const,
  me: (userId: string) => ['me', userId] as const,
  favorites: (userId: string) => ['me', userId, 'favorites'] as const,
  orders: (userId: string) => ['me', userId, 'orders'] as const,
  order: (userId: string, orderId: string) => ['me', userId, 'orders', orderId] as const,
  wallets: (userId: string) => ['me', userId, 'wallets'] as const,
  quote: (userId: string, network: string) => ['me', userId, 'quote', network] as const,
}

export const queryClient = createQueryClient()
