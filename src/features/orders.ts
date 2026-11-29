import { useQuery } from '@tanstack/react-query'
import * as api from '@/api'
import { useAuth } from '@/auth/session-store'
import { queryKeys } from '@/lib/query-client'

export function useOrders() {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.orders(user?.id ?? 'guest'),
    queryFn: ({ signal }) => api.fetchOrders(signal),
    enabled: Boolean(user),
  })
}

/**
 * Pedido individual. Enquanto pendente, além do evento `order.updated`, a tela
 * consulta a API a cada 4 s: é o que garante a recuperação se o socket cair.
 */
export function useOrder(orderId: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.order(user?.id ?? 'guest', orderId),
    queryFn: ({ signal }) => api.fetchOrder(orderId, signal),
    enabled: Boolean(user),
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? 4000 : false),
    retry: (count, error) => (error as { isTransient?: boolean }).isTransient === true && count < 2,
  })
}
