import { delay, http, HttpResponse, type DefaultBodyType, type HttpResponseResolver, type PathParams } from 'msw'
import type { ZodType } from 'zod'
import { commit, db, getScenario } from '../db'
import { ApiFailure } from '../domain'
import type { FailureTarget } from '../scenarios'

/** Prefixo dos endpoints; o `*` casa com qualquer origem. */
export const API = '*/api'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Latência determinística do cenário para a N-ésima chamada. */
function latencyFor(callIndex: number): number {
  const { mode, minMs, maxMs } = getScenario().latency
  if (mode === 'none') return 0
  if (mode === 'fixed') return minMs
  if (mode === 'variable') return Math.round(minMs + mulberry32(callIndex * 7919 + 17)() * (maxMs - minMs))
  // reverse: a primeira chamada é a mais lenta; cada seguinte é 600 ms mais rápida.
  return Math.max(minMs, maxMs - callIndex * 600)
}

export function errorResponse(failure: ApiFailure) {
  return HttpResponse.json(
    { error: { code: failure.code, message: failure.message, fields: failure.fields, details: failure.details } },
    { status: failure.status },
  )
}

export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body)
  if (result.success) return result.data
  const fields: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const path = issue.path.join('.') || 'form'
    fields[path] ??= issue.message
  }
  throw new ApiFailure(422, 'VALIDATION_ERROR', 'Há campos inválidos.', fields)
}

export interface SessionInfo {
  token: string
  userId: string
}

export function readSession(request: Request): SessionInfo | null {
  const header = request.headers.get('authorization')
  if (!header?.startsWith('Bearer ')) return null
  const token = header.slice('Bearer '.length)
  const session = db().sessions[token]
  if (!session) throw new ApiFailure(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
  if (session.expiresAt <= Date.now()) {
    delete db().sessions[token]
    commit()
    throw new ApiFailure(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
  }
  return { token, userId: session.userId }
}

export function requireSession(request: Request): SessionInfo {
  const session = readSession(request)
  if (!session) throw new ApiFailure(401, 'UNAUTHENTICATED', 'Entre na sua conta para continuar.')
  return session
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'

/**
 * Registra um endpoint aplicando o cenário ativo: indisponibilidade de rede,
 * latência, falhas HTTP injetadas e conversão de `ApiFailure` no envelope de erro.
 */
export function endpoint(
  method: Method,
  path: string,
  target: FailureTarget | null,
  resolver: HttpResponseResolver<PathParams, DefaultBodyType, DefaultBodyType>,
) {
  return http[method](`${API}${path}`, async (info) => {
    const scenario = getScenario()
    if (scenario.offline) return HttpResponse.error()

    const current = db()
    const callIndex = current.counters.latencyCall
    current.counters.latencyCall += 1
    const wait = latencyFor(callIndex)
    if (wait > 0) await delay(wait)

    const failure = target ? scenario.failures[target] : undefined
    if (target && failure) {
      const used = current.failureCounts[target] ?? 0
      if (failure.times === null || used < failure.times) {
        current.failureCounts[target] = used + 1
        commit()
        return errorResponse(
          new ApiFailure(failure.status, 'TRANSIENT_FAILURE', 'Falha temporária no servidor. Tente novamente.'),
        )
      }
    }

    try {
      return await resolver(info)
    } catch (error) {
      if (error instanceof ApiFailure) return errorResponse(error)
      throw error
    }
  })
}
