import { z } from 'zod'
import { cartItemSchema, couponSchema, pricingSummarySchema, quoteSchema } from './cart'
import { networkIdSchema } from './common'

export const orderStatusSchema = z.enum(['pending', 'confirmed', 'declined'])
export type OrderStatus = z.infer<typeof orderStatusSchema>

export const collectorSchema = z.object({
  fullName: z.string().trim().min(3, 'Informe o nome completo'),
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido'),
  country: z.string().trim().min(2, 'Informe o país'),
  taxId: z
    .string()
    .trim()
    .regex(/^\d{11}$|^\d{3}\.\d{3}\.\d{3}-\d{2}$/, 'CPF deve ter 11 dígitos'),
  notes: z.string().trim().max(280, 'Máximo de 280 caracteres').optional().default(''),
})
export type Collector = z.infer<typeof collectorSchema>

export const createOrderInputSchema = z.object({
  quoteFingerprint: z.string(),
  network: networkIdSchema,
  walletId: z.string(),
  collector: collectorSchema,
})
export type CreateOrderInput = z.infer<typeof createOrderInputSchema>

export const orderSchema = z.object({
  id: z.string(),
  userId: z.string(),
  status: orderStatusSchema,
  /** Snapshot imutável do que foi comprado. */
  items: z.array(cartItemSchema),
  coupon: couponSchema.nullable(),
  summary: pricingSummarySchema,
  network: networkIdSchema,
  wallet: z.object({ id: z.string(), label: z.string(), address: z.string() }),
  collector: collectorSchema,
  /** Referência simulada da transação (presente quando confirmado). */
  txHash: z.string().nullable(),
  explorerUrl: z.string().nullable(),
  declineReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.number().int(),
})
export type Order = z.infer<typeof orderSchema>

export const orderListSchema = z.object({ items: z.array(orderSchema) })

/** `details` do erro 409 QUOTE_STALE. */
export const quoteStaleDetailsSchema = z.object({ quote: quoteSchema })

/** `details` do erro 409 ORDER_PENDING: o pedido que ainda está em processamento. */
export const orderPendingDetailsSchema = z.object({ orderId: z.string() })
