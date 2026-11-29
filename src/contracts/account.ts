import { z } from 'zod'
import { passwordSchema, usernameSchema } from './auth'
import { networkIdSchema } from './common'

/** Nome ENS opcional, sem o sufixo ".eth". */
export const ensNameSchema = z
  .string()
  .trim()
  .max(32, 'Máximo de 32 caracteres')
  .regex(/^[a-z0-9-]*$/, 'Use letras minúsculas, números ou hífen')

export const profileInputSchema = z.object({
  name: z.string().trim().min(3, 'Informe o nome de exibição'),
  username: usernameSchema,
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido'),
  ensName: ensNameSchema,
})
export type ProfileInput = z.infer<typeof profileInputSchema>

export const AVATAR_MAX_BYTES = 512 * 1024
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export const avatarInputSchema = z.object({
  /** Data URL da imagem, ou null para remover. */
  dataUrl: z.string().startsWith('data:image/').nullable(),
})

export const passwordChangeInputSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirme a nova senha'),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não conferem',
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ['newPassword'],
    message: 'A nova senha deve ser diferente da atual',
  })
export type PasswordChangeInput = z.infer<typeof passwordChangeInputSchema>

/** Aplicativo de carteira usado na conexão simulada do checkout. */
export const walletProviderSchema = z.enum(['walletconnect', 'metamask', 'coinbase'])
export type WalletProvider = z.infer<typeof walletProviderSchema>
export const WALLET_PROVIDER_LABEL: Record<WalletProvider, string> = {
  walletconnect: 'WalletConnect',
  metamask: 'MetaMask',
  coinbase: 'Coinbase Wallet',
}

export const walletSlotSchema = z.enum(['primary', 'secondary'])
export type WalletSlot = z.infer<typeof walletSlotSchema>
export const WALLET_SLOT_LABEL: Record<WalletSlot, string> = {
  primary: 'Principal',
  secondary: 'Secundária',
}

export const walletInputSchema = z.object({
  slot: walletSlotSchema,
  label: z.string().trim().min(2, 'Informe um apelido para a carteira').max(32, 'Máximo de 32 caracteres'),
  address: z
    .string()
    .trim()
    .regex(/^0x[a-fA-F0-9]{40}$/, 'Endereço deve começar com 0x e ter 40 caracteres hexadecimais'),
  network: networkIdSchema,
  /** Aplicativo de carteira ("Tipo de carteira" no layout). */
  provider: walletProviderSchema,
  /** Nome ENS associado, sem o sufixo ".eth" (opcional). */
  ens: ensNameSchema,
})
export type WalletInput = z.infer<typeof walletInputSchema>

export const walletSchema = walletInputSchema.extend({
  id: z.string(),
  /** Estado da conexão simulada usada no checkout. */
  connection: z.object({
    status: z.enum(['disconnected', 'connected']),
    network: networkIdSchema.nullable(),
  }),
  updatedAt: z.string(),
})
export type Wallet = z.infer<typeof walletSchema>

export const walletListSchema = z.object({ items: z.array(walletSchema) })
