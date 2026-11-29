import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api'
import { useAuth } from '@/auth/session-store'
import { quoteStaleDetailsSchema, type Collector, type CreateOrderInput, type NetworkId, type Order, type WalletProvider } from '@/contracts'
import { toApiError } from '@/lib/api-error'
import { queryKeys } from '@/lib/query-client'

/**
 * Rascunho do checkout por usuário (sessionStorage): sobrevive a refresh e à
 * expiração da sessão, permitindo retomar de onde parou.
 */
export interface CheckoutDraft {
  collector: Partial<Collector>
  walletId: string | null
  network: NetworkId | null
  provider: WalletProvider | null
  /** Tentativa de pedido em curso: chave de idempotência + assinatura do conteúdo. */
  attempt: { key: string; signature: string } | null
}

const EMPTY_DRAFT: CheckoutDraft = { collector: {}, walletId: null, network: null, provider: null, attempt: null }
const draftKey = (userId: string) => `jm:checkout:${userId}`

export function readDraft(userId: string): CheckoutDraft {
  try {
    const stored = sessionStorage.getItem(draftKey(userId))
    return stored ? { ...EMPTY_DRAFT, ...(JSON.parse(stored) as CheckoutDraft) } : EMPTY_DRAFT
  } catch {
    return EMPTY_DRAFT
  }
}

export function writeDraft(userId: string, patch: Partial<CheckoutDraft>): CheckoutDraft {
  const next = { ...readDraft(userId), ...patch }
  sessionStorage.setItem(draftKey(userId), JSON.stringify(next))
  return next
}

export function clearDraft(userId: string): void {
  sessionStorage.removeItem(draftKey(userId))
}

/**
 * Chave de idempotência estável por conteúdo: reenviar exatamente o mesmo
 * pedido (clique repetido, timeout, refresh) reutiliza a chave e recupera o
 * mesmo pedido; qualquer mudança no conteúdo gera uma chave nova.
 */
function idempotencyKeyFor(userId: string, input: CreateOrderInput): string {
  const signature = JSON.stringify(input)
  const draft = readDraft(userId)
  if (draft.attempt?.signature === signature) return draft.attempt.key
  const key = crypto.randomUUID()
  writeDraft(userId, { attempt: { key, signature } })
  return key
}

/** Cotação da API: referência de preço, disponibilidade, cupom e taxas para o pedido. */
export function useQuote(network: NetworkId | null, enabled: boolean) {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.quote(user?.id ?? 'guest', network ?? 'none'),
    queryFn: ({ signal }) => api.createQuote(network as NetworkId, signal),
    enabled: enabled && Boolean(user) && Boolean(network),
    staleTime: 0,
    gcTime: 0,
  })
}

export function useCreateOrder() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const userId = user?.id ?? 'guest'

  return useMutation<Order, Error, CreateOrderInput>({
    mutationFn: async (input) => {
      const key = idempotencyKeyFor(userId, input)
      try {
        return await api.createOrder(input, key)
      } catch (error) {
        // Timeout/queda de rede: o pedido pode ter sido criado. Repete UMA vez
        // com a mesma chave — a API devolve o pedido existente em vez de duplicar.
        if (!toApiError(error).isTransient) throw error
        return await api.createOrder(input, key)
      }
    },
    onSuccess: (order) => {
      queryClient.setQueryData(queryKeys.order(userId, order.id), order)
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders(userId), exact: true })
    },
    onError: (error, input) => {
      const apiError = toApiError(error)
      if (apiError.code === 'QUOTE_STALE' || apiError.code === 'STOCK_CONFLICT') {
        // A API devolve a cotação atual: ela substitui a que estava na tela.
        const details = quoteStaleDetailsSchema.safeParse(apiError.details)
        if (details.success) queryClient.setQueryData(queryKeys.quote(userId, input.network), details.data.quote)
        void queryClient.invalidateQueries({ queryKey: queryKeys.cartRoot })
      }
    },
  })
}
