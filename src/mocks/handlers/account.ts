import { HttpResponse } from 'msw'
import { z } from 'zod'
import { AVATAR_MAX_BYTES, AVATAR_TYPES, avatarInputSchema, networkIdSchema, passwordSchema, profileInputSchema, walletInputSchema } from '@/contracts'
import { commit, db, getScenario, hashPassword, nextId } from '../db'
import { ApiFailure, toUser, toWallet } from '../domain'
import type { WalletRecord } from '../fixtures/seed'
import { endpoint, parseBody, requireSession } from './http'

function currentUser(request: Request) {
  const { userId } = requireSession(request)
  const user = db().users.find((candidate) => candidate.id === userId)
  if (!user) throw new ApiFailure(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
  return user
}

function ownWallet(request: Request, walletId: string): WalletRecord {
  const user = currentUser(request)
  const wallet = db().wallets.find((candidate) => candidate.id === walletId)
  if (!wallet) throw new ApiFailure(404, 'NOT_FOUND', 'Carteira não encontrada.')
  if (wallet.userId !== user.id) throw new ApiFailure(403, 'FORBIDDEN', 'Você não tem acesso a esta carteira.')
  return wallet
}

function assertWalletUnique(userId: string, input: z.infer<typeof walletInputSchema>, ignoreId?: string) {
  const others = db().wallets.filter((wallet) => wallet.id !== ignoreId)
  if (others.some((wallet) => wallet.address.toLowerCase() === input.address.toLowerCase())) {
    throw new ApiFailure(409, 'WALLET_CONFLICT', 'Este endereço já está cadastrado.', { address: 'Este endereço já está cadastrado.' })
  }
  if (others.some((wallet) => wallet.userId === userId && wallet.slot === input.slot)) {
    throw new ApiFailure(409, 'WALLET_CONFLICT', 'Você já tem uma carteira neste tipo.', { slot: 'Você já tem uma carteira neste tipo.' })
  }
}

export const accountHandlers = [
  endpoint('get', '/profile', null, ({ request }) => HttpResponse.json(toUser(currentUser(request)))),

  endpoint('put', '/profile', 'profile.mutate', async ({ request }) => {
    const user = currentUser(request)
    const input = parseBody(profileInputSchema, await request.json())
    const email = input.email.toLowerCase()
    if (db().users.some((candidate) => candidate.id !== user.id && candidate.email === email)) {
      throw new ApiFailure(409, 'EMAIL_TAKEN', 'Este e-mail já está em uso.', { email: 'Este e-mail já está em uso.' })
    }
    if (db().users.some((candidate) => candidate.id !== user.id && candidate.username === input.username)) {
      throw new ApiFailure(409, 'USERNAME_TAKEN', 'Este nome de usuário já está em uso.', { username: 'Este nome de usuário já está em uso.' })
    }
    Object.assign(user, { ...input, email })
    commit()
    return HttpResponse.json(toUser(user))
  }),

  endpoint('put', '/profile/avatar', 'profile.mutate', async ({ request }) => {
    const user = currentUser(request)
    const { dataUrl } = parseBody(avatarInputSchema, await request.json())
    if (dataUrl) {
      const mime = dataUrl.slice(5, dataUrl.indexOf(';'))
      const bytes = Math.floor(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4)
      if (!AVATAR_TYPES.includes(mime)) {
        throw new ApiFailure(422, 'VALIDATION_ERROR', 'Formato não suportado.', { avatar: 'Use PNG, JPG ou WebP.' })
      }
      if (bytes > AVATAR_MAX_BYTES) {
        throw new ApiFailure(422, 'VALIDATION_ERROR', 'Imagem muito grande.', { avatar: 'A imagem deve ter no máximo 512 KB.' })
      }
    }
    user.avatarUrl = dataUrl
    commit()
    return HttpResponse.json(toUser(user))
  }),

  endpoint('put', '/profile/password', 'profile.mutate', async ({ request }) => {
    const user = currentUser(request)
    const input = parseBody(z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema }), await request.json())
    if ((await hashPassword(input.currentPassword, user.passwordSalt)) !== user.passwordHash) {
      throw new ApiFailure(422, 'VALIDATION_ERROR', 'Senha atual incorreta.', { currentPassword: 'Senha atual incorreta.' })
    }
    user.passwordSalt = crypto.randomUUID()
    user.passwordHash = await hashPassword(input.newPassword, user.passwordSalt)
    commit()
    return new HttpResponse(null, { status: 204 })
  }),

  endpoint('get', '/wallets', null, ({ request }) => {
    const user = currentUser(request)
    const items = db()
      .wallets.filter((wallet) => wallet.userId === user.id)
      .sort((a, b) => a.slot.localeCompare(b.slot))
      .map(toWallet)
    return HttpResponse.json({ items })
  }),

  endpoint('post', '/wallets', null, async ({ request }) => {
    const user = currentUser(request)
    const input = parseBody(walletInputSchema, await request.json())
    assertWalletUnique(user.id, input)
    const wallet: WalletRecord = {
      ...input,
      id: nextId('wallet'),
      userId: user.id,
      connection: { status: 'disconnected', network: null },
      updatedAt: new Date().toISOString(),
    }
    db().wallets.push(wallet)
    commit()
    return HttpResponse.json(toWallet(wallet), { status: 201 })
  }),

  endpoint('put', '/wallets/:walletId', null, async ({ request, params }) => {
    const wallet = ownWallet(request, String(params.walletId))
    const input = parseBody(walletInputSchema, await request.json())
    assertWalletUnique(wallet.userId, input, wallet.id)
    Object.assign(wallet, input, { connection: { status: 'disconnected', network: null }, updatedAt: new Date().toISOString() })
    commit()
    return HttpResponse.json(toWallet(wallet))
  }),

  // Simulação de conexão da carteira (aprovação, recusa e desconexão).
  endpoint('put', '/wallets/:walletId/connection', null, async ({ request, params }) => {
    const wallet = ownWallet(request, String(params.walletId))
    const input = parseBody(z.object({ network: networkIdSchema }), await request.json())
    if (getScenario().walletReject) {
      throw new ApiFailure(403, 'WALLET_REJECTED', 'A conexão foi recusada na carteira.')
    }
    for (const other of db().wallets) {
      if (other.userId === wallet.userId) other.connection = { status: 'disconnected', network: null }
    }
    wallet.connection = { status: 'connected', network: input.network }
    commit()
    return HttpResponse.json(toWallet(wallet))
  }),

  endpoint('delete', '/wallets/:walletId/connection', null, ({ request, params }) => {
    const wallet = ownWallet(request, String(params.walletId))
    wallet.connection = { status: 'disconnected', network: null }
    commit()
    return HttpResponse.json(toWallet(wallet))
  }),
]
