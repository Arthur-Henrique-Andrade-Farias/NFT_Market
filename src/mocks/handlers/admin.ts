import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { ethSchema, networkIdSchema, type RealtimeEvent } from '@/contracts'
import { commit, db, getScenario, patchScenario, publishRawEvent, resetDb, setScenario } from '../db'
import { ApiFailure, settleOrder, updateEdition } from '../domain'
import { resolveScenario, SCENARIOS, type Scenario } from '../scenarios'
import { dropSocketClients } from '../socket'
import { API, errorResponse } from './http'

/**
 * Endpoints de controle da simulação (`/api/__mock/*`). Não fazem parte do
 * produto: são usados pelo Mock Lab e pelos testes para disparar, pela rede,
 * as mesmas mudanças que um backoffice faria.
 */
const ADMIN = `${API}/__mock`

function admin(method: 'get' | 'post' | 'put' | 'patch', path: string, resolver: Parameters<typeof http.get>[1]) {
  return http[method](`${ADMIN}${path}`, async (info) => {
    try {
      return await (resolver as (i: typeof info) => Promise<Response> | Response)(info)
    } catch (error) {
      if (error instanceof ApiFailure) return errorResponse(error)
      throw error
    }
  })
}

const editionPatch = z.object({
  priceEth: ethSchema.optional(),
  stock: z.number().int().nonnegative().optional(),
  available: z.boolean().optional(),
})

export const adminHandlers = [
  admin('get', '/scenario', () => HttpResponse.json({ active: getScenario(), presets: Object.values(SCENARIOS) })),

  // Troca o cenário. `reset: true` também restaura os dados do seed.
  admin('put', '/scenario', async ({ request }) => {
    const body = (await request.json()) as { name?: string; patch?: Partial<Scenario>; reset?: boolean }
    if (body.name) setScenario(resolveScenario(body.name))
    if (body.patch) patchScenario(body.patch)
    if (body.reset) await resetDb()
    if (getScenario().socketOffline) dropSocketClients()
    return HttpResponse.json({ active: getScenario() })
  }),

  admin('post', '/reset', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { scenario?: string }
    await resetDb(body.scenario)
    dropSocketClients()
    return HttpResponse.json({ active: getScenario() })
  }),

  admin('patch', '/nfts/:nftId/editions/:editionId', async ({ request, params }) => {
    const patch = editionPatch.parse(await request.json())
    const nft = updateEdition(String(params.nftId), String(params.editionId), patch)
    return HttpResponse.json({ version: nft.version })
  }),

  admin('patch', '/network-fees/:network', async ({ request, params }) => {
    const network = networkIdSchema.parse(params.network)
    const body = z.object({ feeEth: ethSchema }).parse(await request.json())
    db().networkFees[network] = body.feeEth
    commit()
    return HttpResponse.json(db().networkFees)
  }),

  admin('post', '/orders/:orderId/settle', async ({ request, params }) => {
    const body = z.object({ outcome: z.enum(['confirm', 'decline']) }).parse(await request.json())
    const order = settleOrder(String(params.orderId), body.outcome)
    if (!order) throw new ApiFailure(404, 'NOT_FOUND', 'Pedido não encontrado.')
    return HttpResponse.json({ status: order.status, version: order.version })
  }),

  admin('post', '/sessions/expire', () => {
    for (const session of Object.values(db().sessions)) session.expiresAt = Date.now() - 1
    commit()
    return HttpResponse.json({ expired: true })
  }),

  admin('post', '/socket/drop', () => {
    dropSocketClients()
    return HttpResponse.json({ dropped: true })
  }),

  admin('get', '/events', () => HttpResponse.json({ items: db().events })),

  // Reenvia um evento arbitrário pelo socket (duplicatas e eventos antigos).
  admin('post', '/events/emit', async ({ request }) => {
    publishRawEvent((await request.json()) as RealtimeEvent)
    return HttpResponse.json({ emitted: true })
  }),

  admin('get', '/state', () => {
    const current = db()
    return HttpResponse.json({
      orders: current.orders.map((order) => ({ id: order.id, userId: order.userId, status: order.status })),
      sessions: Object.keys(current.sessions).length,
      users: current.users.map((user) => ({ id: user.id, email: user.email, hasPlainPassword: 'password' in user })),
    })
  }),
]
