import { z } from 'zod'
import { ethSchema, networkIdSchema } from './common'
import { nftImageSchema } from './nft'

export const cartItemSchema = z.object({
  /** `${nftId}:${editionId}` */
  id: z.string(),
  nftId: z.string(),
  editionId: z.string(),
  name: z.string(),
  editionName: z.string(),
  tokenId: z.string(),
  image: nftImageSchema,
  unitPriceEth: ethSchema,
  quantity: z.number().int().positive(),
  /** Máximo permitido agora: min(estoque, limite por pedido). */
  maxQuantity: z.number().int().nonnegative(),
  lineTotalEth: ethSchema,
  available: z.boolean(),
  nftVersion: z.number().int(),
})
export type CartItem = z.infer<typeof cartItemSchema>

export const couponSchema = z.object({
  code: z.string(),
  description: z.string(),
  /** Desconto em basis points (1000 = 10%). */
  basisPoints: z.number().int(),
})
export type Coupon = z.infer<typeof couponSchema>

export const pricingSummarySchema = z.object({
  itemCount: z.number().int(),
  subtotalEth: ethSchema,
  discountEth: ethSchema,
  networkFeeEth: ethSchema,
  totalEth: ethSchema,
  network: networkIdSchema,
})
export type PricingSummary = z.infer<typeof pricingSummarySchema>

export const cartIssueSchema = z.object({
  itemId: z.string(),
  type: z.enum(['UNAVAILABLE', 'QUANTITY_EXCEEDS_STOCK']),
  message: z.string(),
})
export type CartIssue = z.infer<typeof cartIssueSchema>

export const cartSchema = z.object({
  id: z.string(),
  items: z.array(cartItemSchema),
  coupon: couponSchema.nullable(),
  summary: pricingSummarySchema,
  /** Problemas que impedem o checkout (indisponibilidade, estoque). */
  issues: z.array(cartIssueSchema),
  updatedAt: z.string(),
})
export type Cart = z.infer<typeof cartSchema>

export const addCartItemInputSchema = z.object({
  nftId: z.string(),
  editionId: z.string(),
  quantity: z.number().int().positive(),
})
export type AddCartItemInput = z.infer<typeof addCartItemInputSchema>

export const quoteSchema = z.object({
  id: z.string(),
  network: networkIdSchema,
  items: z.array(cartItemSchema),
  coupon: couponSchema.nullable(),
  summary: pricingSummarySchema,
  issues: z.array(cartIssueSchema),
  /**
   * Assinatura determinística de preços, quantidades, cupom, taxa e rede.
   * O pedido só é aceito se a assinatura enviada ainda for a atual.
   */
  fingerprint: z.string(),
  createdAt: z.string(),
})
export type Quote = z.infer<typeof quoteSchema>
