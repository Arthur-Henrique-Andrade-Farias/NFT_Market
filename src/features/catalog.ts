import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/notify'
import * as api from '@/api'
import { useAuth } from '@/auth/session-store'
import type { FavoritesResponse, NftListQuery } from '@/contracts'
import { announce } from '@/lib/announcer'
import { queryKeys } from '@/lib/query-client'

/**
 * Listagem: a chave de cache é a própria consulta, então uma resposta atrasada
 * só preenche a entrada dos parâmetros que a originaram (nunca a tela atual), e
 * o `signal` cancela a requisição quando a consulta deixa de ser observada.
 */
export const nftListOptions = (query: NftListQuery) =>
  queryOptions({
    queryKey: queryKeys.nftList(query),
    queryFn: ({ signal }) => api.fetchNfts(query, signal),
  })

export const nftDetailOptions = (nftId: string) =>
  queryOptions({
    queryKey: queryKeys.nftDetail(nftId),
    queryFn: ({ signal }) => api.fetchNft(nftId, signal),
  })

export function useNftList(query: NftListQuery) {
  return useQuery({ ...nftListOptions(query), placeholderData: keepPreviousData })
}

export function useNft(nftId: string) {
  return useQuery(nftDetailOptions(nftId))
}

export function useFavorites() {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.favorites(user?.id ?? 'guest'),
    queryFn: ({ signal }) => api.fetchFavorites(signal),
    enabled: Boolean(user),
  })
}

/** Favoritar com atualização otimista e rollback em caso de falha. */
export function useToggleFavorite() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const key = queryKeys.favorites(user?.id ?? 'guest')

  return useMutation({
    mutationFn: ({ nftId, favorite }: { nftId: string; favorite: boolean; name: string }) => api.setFavorite(nftId, favorite),
    onMutate: async ({ nftId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<FavoritesResponse>(key)
      queryClient.setQueryData<FavoritesResponse>(key, (current) => {
        const base = current ?? { ids: [], items: [] }
        return favorite
          ? { ...base, ids: base.ids.includes(nftId) ? base.ids : [...base.ids, nftId] }
          : { ids: base.ids.filter((id) => id !== nftId), items: base.items.filter((item) => item.id !== nftId) }
      })
      return { previous }
    },
    onError: (_error, { name }, context) => {
      queryClient.setQueryData(key, context?.previous)
      toast.error(`Não foi possível atualizar os favoritos de ${name}.`, { description: 'A alteração foi desfeita.' })
      announce(`Não foi possível atualizar os favoritos de ${name}. A alteração foi desfeita.`)
    },
    onSuccess: (_data, { favorite, name }) => {
      announce(favorite ? `${name} adicionado aos favoritos.` : `${name} removido dos favoritos.`)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}
