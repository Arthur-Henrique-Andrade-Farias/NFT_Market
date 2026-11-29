import { z } from 'zod'
import { ethSchema } from './common'
import { editionSchema } from './nft'
import { orderStatusSchema } from './order'

/**
 * Envelope comum dos eventos Socket.IO.
 * - `id`: identidade estável do evento (deduplicação).
 * - `resource`: recurso afetado.
 * - `version`: versão do recurso após o evento (ordenação / descarte de antigos).
 */
const envelope = {
  id: z.string(),
  version: z.number().int(),
  occurredAt: z.string(),
}

export const nftUpdatedEventSchema = z.object({
  ...envelope,
  type: z.literal('nft.updated'),
  resource: z.object({ type: z.literal('nft'), id: z.string() }),
  data: z.object({
    name: z.string(),
    priceFromEth: ethSchema,
    compareAtPriceEth: ethSchema.nullable(),
    available: z.boolean(),
    editions: z.array(editionSchema),
  }),
})
export type NftUpdatedEvent = z.infer<typeof nftUpdatedEventSchema>

export const orderUpdatedEventSchema = z.object({
  ...envelope,
  type: z.literal('order.updated'),
  resource: z.object({ type: z.literal('order'), id: z.string() }),
  data: z.object({
    /** Dono do pedido: o cliente descarta eventos de outro usuário. */
    userId: z.string(),
    status: orderStatusSchema,
  }),
})
export type OrderUpdatedEvent = z.infer<typeof orderUpdatedEventSchema>

export type RealtimeEvent = NftUpdatedEvent | OrderUpdatedEvent

/** Eventos cliente → servidor para vincular o socket à sessão. */
export const SOCKET_EVENTS = {
  bind: 'session.bind',
  unbind: 'session.unbind',
  bound: 'session.bound',
  nftUpdated: 'nft.updated',
  orderUpdated: 'order.updated',
} as const
