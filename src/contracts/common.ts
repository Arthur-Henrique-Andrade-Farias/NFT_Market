import { z } from 'zod'
import { isEthString } from '@/lib/eth'

/** Valor em ETH como string decimal (até 18 casas). */
export const ethSchema = z.string().refine(isEthString, 'Valor ETH inválido')

export const apiErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'INVALID_CREDENTIALS',
  'UNAUTHENTICATED',
  'SESSION_EXPIRED',
  'FORBIDDEN',
  'NOT_FOUND',
  'EMAIL_TAKEN',
  'USERNAME_TAKEN',
  'WALLET_CONFLICT',
  'STOCK_CONFLICT',
  'QUOTE_STALE',
  'IDEMPOTENCY_CONFLICT',
  'ORDER_PENDING',
  'COUPON_INVALID',
  'COUPON_EXPIRED',
  'WALLET_REJECTED',
  'WALLET_NOT_CONNECTED',
  'CART_EMPTY',
  'TRANSIENT_FAILURE',
])
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>

/** Envelope único de erro das respostas REST. */
export const apiErrorBodySchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
    /** Erros por campo (validação de formulário). */
    fields: z.record(z.string(), z.string()).optional(),
    /** Dados adicionais do erro (ex.: nova cotação em QUOTE_STALE). */
    details: z.unknown().optional(),
  }),
})
export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>

export const networkIdSchema = z.enum(['ethereum', 'polygon', 'arbitrum', 'base'])
export type NetworkId = z.infer<typeof networkIdSchema>

export const NETWORKS: Record<NetworkId, { label: string; explorer: string }> = {
  ethereum: { label: 'Ethereum', explorer: 'https://etherscan.mock' },
  polygon: { label: 'Polygon', explorer: 'https://polygonscan.mock' },
  arbitrum: { label: 'Arbitrum', explorer: 'https://arbiscan.mock' },
  base: { label: 'Base', explorer: 'https://basescan.mock' },
}
