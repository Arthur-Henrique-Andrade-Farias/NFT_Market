import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/notify'
import * as api from '@/api'
import { getGuestCartId, useAuth } from '@/auth/session-store'
import type { AddCartItemInput, Cart } from '@/contracts'
import { announce } from '@/lib/announcer'
import { errorMessage, toApiError } from '@/lib/api-error'
import { queryKeys } from '@/lib/query-client'

/** O carrinho é isolado por identidade: usuário autenticado ou id de visitante. */
export function useCartKey() {
  const { user } = useAuth()
  return queryKeys.cart(user ? user.id : `guest:${getGuestCartId()}`)
}

export function useCart() {
  const key = useCartKey()
  return useQuery({ queryKey: key, queryFn: ({ signal }) => api.fetchCart(signal), staleTime: 10_000 })
}

/** Toda mutation devolve o carrinho recalculado pela API, que substitui o cache. */
function useCartMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<Cart>, successMessage: (variables: TVariables) => string | null) {
  const queryClient = useQueryClient()
  const key = useCartKey()
  return useMutation({
    mutationFn,
    onSuccess: (cart, variables) => {
      queryClient.setQueryData(key, cart)
      void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'me' && query.queryKey[2] === 'quote' })
      const message = successMessage(variables)
      if (message) announce(message)
    },
    onError: (error) => {
      const apiError = toApiError(error)
      // Em conflito de disponibilidade o estado local está defasado: recarrega.
      if (apiError.code === 'STOCK_CONFLICT') {
        void queryClient.invalidateQueries({ queryKey: key })
        void queryClient.invalidateQueries({ queryKey: queryKeys.nfts })
      }
      if (apiError.code !== 'COUPON_INVALID' && apiError.code !== 'COUPON_EXPIRED') {
        toast.error(errorMessage(error))
        announce(errorMessage(error))
      }
    },
  })
}

export function useAddToCart() {
  return useCartMutation(
    (input: AddCartItemInput) => api.addCartItem(input),
    () => 'Item adicionado ao carrinho.',
  )
}

export function useUpdateCartItem() {
  return useCartMutation(
    ({ itemId, quantity }: { itemId: string; quantity: number }) => api.updateCartItem(itemId, quantity),
    ({ quantity }) => `Quantidade atualizada para ${quantity}.`,
  )
}

export function useRemoveCartItem() {
  return useCartMutation(
    ({ itemId }: { itemId: string; name: string }) => api.removeCartItem(itemId),
    ({ name }) => `${name} removido do carrinho.`,
  )
}

export function useApplyCoupon() {
  return useCartMutation(
    (code: string) => api.applyCoupon(code),
    (code) => `Cupom ${code.toUpperCase()} aplicado.`,
  )
}

export function useRemoveCoupon() {
  return useCartMutation(
    () => api.removeCoupon(),
    () => 'Cupom removido.',
  )
}
