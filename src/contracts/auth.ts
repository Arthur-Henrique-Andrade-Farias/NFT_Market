import { z } from 'zod'

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Informe o nome de usuário')
  .max(24, 'Máximo de 24 caracteres')
  .regex(/^[a-z0-9._-]+$/, 'Use letras minúsculas, números, ponto, hífen ou sublinhado')

export const userSchema = z.object({
  id: z.string(),
  /** Nome de exibição. */
  name: z.string(),
  username: z.string(),
  email: z.string(),
  /** Nome ENS sem o sufixo ".eth" (vazio quando não informado). */
  ensName: z.string(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string(),
})
export type User = z.infer<typeof userSchema>

export const sessionSchema = z.object({
  token: z.string(),
  expiresAt: z.string(),
  user: userSchema,
})
export type Session = z.infer<typeof sessionSchema>

export const passwordSchema = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres')
  .regex(/[A-Za-z]/, 'A senha deve conter ao menos uma letra')
  .regex(/\d/, 'A senha deve conter ao menos um número')

export const loginInputSchema = z.object({
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha'),
})
export type LoginInput = z.infer<typeof loginInputSchema>

export const signupInputSchema = z.object({
  name: z.string().trim().min(3, 'Informe o nome de usuário'),
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido'),
  password: passwordSchema,
})
export type SignupInput = z.infer<typeof signupInputSchema>

/** Corpo enviado em login/cadastro: inclui o carrinho de visitante a preservar. */
export type AuthRequestExtras = { guestCartId: string | null }
