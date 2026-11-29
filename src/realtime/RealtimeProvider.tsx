import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import { toast } from '@/lib/notify'
import { getAuth, useAuth } from '@/auth/session-store'
import {
  nftUpdatedEventSchema,
  orderUpdatedEventSchema,
  SOCKET_EVENTS,
  type Cart,
  type FavoritesResponse,
  type NftDetail,
  type NftListResponse,
  type NftSummary,
  type NftUpdatedEvent,
  type Order,
} from '@/contracts'
import { announce } from '@/lib/announcer'
import { formatEth } from '@/lib/eth'
import { queryKeys } from '@/lib/query-client'
import { createEventGuard } from './event-guard'
import { createSocket, setConnectionStatus } from './socket'

type Guard = ReturnType<typeof createEventGuard>

function patchSummary<T extends NftSummary>(item: T, event: NftUpdatedEvent): T {
  if (item.id !== event.resource.id || item.version >= event.version) return item
  return {
    ...item,
    priceFromEth: event.data.priceFromEth,
    compareAtPriceEth: event.data.compareAtPriceEth,
    available: event.data.available,
    version: event.version,
  }
}

function applyNftUpdated(queryClient: QueryClient, guard: Guard, raw: unknown): void {
  const parsed = nftUpdatedEventSchema.safeParse(raw)
  if (!parsed.success) return
  const event = parsed.data
  const nftId = event.resource.id

  const detailKey = queryKeys.nftDetail(nftId)
  const cachedDetail = queryClient.getQueryData<NftDetail>(detailKey)
  const carts = queryClient.getQueriesData<Cart>({ queryKey: queryKeys.cartRoot })
  // Cada cache compara a própria versão: um evento antigo não regride nenhum deles.
  const cartItems = carts.flatMap(
    ([, cart]) => cart?.items.filter((item) => item.nftId === nftId && item.nftVersion < event.version) ?? [],
  )
  if (!guard.accept(event)) return

  // Catálogo, favoritos e detalhe: aplica o novo estado direto no cache.
  if (cachedDetail && cachedDetail.version < event.version) {
    queryClient.setQueryData<NftDetail>(detailKey, {
      ...patchSummary(cachedDetail, event),
      editions: event.data.editions,
    })
  }
  queryClient.setQueriesData<NftListResponse>({ queryKey: ['nfts', 'list'] }, (list) =>
    list ? { ...list, items: list.items.map((item) => patchSummary(item, event)) } : list,
  )
  queryClient.setQueriesData<FavoritesResponse>({ predicate: (query) => query.queryKey[0] === 'me' && query.queryKey[2] === 'favorites' }, (favorites) =>
    favorites ? { ...favorites, items: favorites.items.map((item) => patchSummary(item, event)) } : favorites,
  )

  // Carrinho e cotação: os valores vêm sempre da API — invalida e avisa o usuário.
  if (cartItems.length > 0) {
    const messages: string[] = []
    for (const item of cartItems) {
      const edition = event.data.editions.find((candidate) => candidate.id === item.editionId)
      if (!edition) continue
      const buyable = edition.available && edition.stock > 0
      if (!buyable && item.available) {
        messages.push(`${item.name} (${item.editionName}) ficou indisponível.`)
      } else if (edition.priceEth !== item.unitPriceEth) {
        messages.push(`O preço de ${item.name} (${item.editionName}) mudou para ${formatEth(edition.priceEth)}.`)
      } else if (buyable && Math.min(edition.stock, edition.maxPerOrder) < item.quantity) {
        messages.push(`A disponibilidade de ${item.name} (${item.editionName}) diminuiu.`)
      }
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.cartRoot })
    void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'me' && query.queryKey[2] === 'quote' })
    for (const message of messages) {
      toast.warning(message, { description: 'O resumo do carrinho foi atualizado.' })
      announce(`${message} O resumo do carrinho foi atualizado.`)
    }
  }
}

function applyOrderUpdated(queryClient: QueryClient, guard: Guard, raw: unknown): void {
  const parsed = orderUpdatedEventSchema.safeParse(raw)
  if (!parsed.success) return
  const event = parsed.data
  const userId = getAuth().user?.id
  // Evento de outra sessão/usuário nunca toca os dados do usuário atual.
  if (!userId || event.data.userId !== userId) return

  const orderKey = queryKeys.order(userId, event.resource.id)
  const cached = queryClient.getQueryData<Order>(orderKey)
  if (!guard.accept(event, cached?.version ?? 0)) return
  // Confirmado e recusado são estados terminais.
  if (cached && cached.status !== 'pending') return

  if (cached) queryClient.setQueryData<Order>(orderKey, { ...cached, status: event.data.status, version: event.version })
  void queryClient.invalidateQueries({ queryKey: queryKeys.orders(userId) })
  void queryClient.invalidateQueries({ queryKey: queryKeys.cartRoot })

  if (event.data.status === 'confirmed') {
    toast.success(`Pedido ${event.resource.id} confirmado.`)
    announce(`Pedido ${event.resource.id} confirmado.`)
  } else if (event.data.status === 'declined') {
    toast.error(`Pedido ${event.resource.id} recusado.`)
    announce(`Pedido ${event.resource.id} recusado.`)
  }
}

/**
 * Mantém a conexão Socket.IO durante a vida da aplicação, vincula o socket à
 * sessão atual e reconcilia o cache com a API REST a cada (re)conexão.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const { token, user } = useAuth()
  const socketRef = useRef<Socket | null>(null)
  const guardRef = useRef<Guard | null>(null)

  useEffect(() => {
    const guard = createEventGuard()
    guardRef.current = guard
    let disposed = false
    let cleanup = () => {}

    void createSocket().then((socket) => {
      // O efeito pode ter sido desfeito enquanto o cliente carregava.
      if (disposed) return
      socketRef.current = socket
      let connectedOnce = false

      const onConnect = () => {
        setConnectionStatus('connected')
        const current = getAuth().token
        if (current) socket.emit(SOCKET_EVENTS.bind, { token: current })
        if (connectedOnce) {
          // Reconexão: eventos podem ter sido perdidos — a API REST é a fonte da verdade.
          void queryClient.invalidateQueries({ queryKey: queryKeys.nfts })
          void queryClient.invalidateQueries({ queryKey: queryKeys.cartRoot })
          void queryClient.invalidateQueries({ queryKey: ['me'] })
        }
        connectedOnce = true
      }
      const onDisconnect = () => setConnectionStatus('disconnected')
      const onNft = (payload: unknown) => applyNftUpdated(queryClient, guard, payload)
      const onOrder = (payload: unknown) => applyOrderUpdated(queryClient, guard, payload)

      socket.on('connect', onConnect)
      socket.on('disconnect', onDisconnect)
      socket.on('connect_error', onDisconnect)
      socket.on(SOCKET_EVENTS.nftUpdated, onNft)
      socket.on(SOCKET_EVENTS.orderUpdated, onOrder)
      socket.connect()

      // Listeners e conexão são liberados quando o provider sai de cena.
      cleanup = () => {
        socket.off('connect', onConnect)
        socket.off('disconnect', onDisconnect)
        socket.off('connect_error', onDisconnect)
        socket.off(SOCKET_EVENTS.nftUpdated, onNft)
        socket.off(SOCKET_EVENTS.orderUpdated, onOrder)
        socket.disconnect()
        socketRef.current = null
      }
    })

    return () => {
      disposed = true
      cleanup()
    }
  }, [queryClient])

  // Troca de sessão: revincula (ou desvincula) o socket e zera o histórico de eventos.
  useEffect(() => {
    const socket = socketRef.current
    guardRef.current?.reset()
    if (!socket?.connected) return
    if (token) socket.emit(SOCKET_EVENTS.bind, { token })
    else socket.emit(SOCKET_EVENTS.unbind)
  }, [token, user?.id])

  return children
}
