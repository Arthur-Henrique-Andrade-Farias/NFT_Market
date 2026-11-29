import { HttpResponse } from 'msw'
import { z } from 'zod'
import { loginInputSchema, signupInputSchema, type Session } from '@/contracts'
import { commit, db, getScenario, hashPassword, nextId } from '../db'
import { ApiFailure, mergeGuestCart, toUser } from '../domain'
import type { UserRecord } from '../fixtures/seed'
import { endpoint, parseBody, requireSession } from './http'

const guestCart = z.object({ guestCartId: z.string().nullable().optional() })

function openSession(user: UserRecord): Session {
  const token = `tok_${crypto.randomUUID().replaceAll('-', '')}`
  const expiresAt = Date.now() + getScenario().sessionTtlMs
  db().sessions[token] = { userId: user.id, expiresAt }
  commit()
  return { token, expiresAt: new Date(expiresAt).toISOString(), user: toUser(user) }
}

/** Deriva um nome de usuário único a partir do nome informado no cadastro. */
function uniqueUsername(name: string): string {
  const base =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 20) || 'colecionador'
  let candidate = base.length >= 3 ? base : `${base}.kurio`
  let suffix = 1
  while (db().users.some((user) => user.username === candidate)) candidate = `${base}${++suffix}`
  return candidate
}

export const authHandlers = [
  endpoint('post', '/auth/signup', null, async ({ request }) => {
    const input = parseBody(signupInputSchema.and(guestCart), await request.json())
    const email = input.email.toLowerCase()
    if (db().users.some((user) => user.email === email)) {
      throw new ApiFailure(409, 'EMAIL_TAKEN', 'Já existe uma conta com este e-mail.', {
        email: 'Já existe uma conta com este e-mail.',
      })
    }
    const passwordSalt = crypto.randomUUID()
    const user: UserRecord = {
      id: nextId('user'),
      name: input.name,
      email,
      username: uniqueUsername(input.name),
      ensName: '',
      avatarUrl: null,
      createdAt: new Date().toISOString(),
      passwordSalt,
      passwordHash: await hashPassword(input.password, passwordSalt),
    }
    db().users.push(user)
    db().favorites[user.id] = []
    mergeGuestCart(input.guestCartId ?? null, user.id)
    return HttpResponse.json(openSession(user), { status: 201 })
  }),

  endpoint('post', '/auth/login', null, async ({ request }) => {
    const input = parseBody(loginInputSchema.and(guestCart), await request.json())
    const user = db().users.find((candidate) => candidate.email === input.email.toLowerCase())
    const valid = user && (await hashPassword(input.password, user.passwordSalt)) === user.passwordHash
    if (!user || !valid) throw new ApiFailure(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.')
    mergeGuestCart(input.guestCartId ?? null, user.id)
    return HttpResponse.json(openSession(user))
  }),

  endpoint('get', '/auth/session', null, ({ request }) => {
    const { token, userId } = requireSession(request)
    const user = db().users.find((candidate) => candidate.id === userId)
    const session = db().sessions[token]
    if (!user || !session) throw new ApiFailure(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
    const body: Session = { token, expiresAt: new Date(session.expiresAt).toISOString(), user: toUser(user) }
    return HttpResponse.json(body)
  }),

  endpoint('post', '/auth/logout', null, ({ request }) => {
    const header = request.headers.get('authorization')
    if (header?.startsWith('Bearer ')) {
      delete db().sessions[header.slice('Bearer '.length)]
      commit()
    }
    return new HttpResponse(null, { status: 204 })
  }),
]
