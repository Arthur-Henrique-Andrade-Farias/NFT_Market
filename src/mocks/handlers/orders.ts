import { delay, HttpResponse } from 'msw'
import { createOrderInputSchema } from '@/contracts'
import { commit, db, getScenario } from '../db'
import { ApiFailure, buildQuote, cartKeyFor, createOrder, getCartRecord, hashString, settleDueOrders, toOrder } from '../domain'
import { endpoint, parseBody, requireSession } from './http'

export const orderHandlers = [
  endpoint('post', '/orders', 'orders.create', async ({ request }) => {
    const { userId } = requireSession(request)
    const idempotencyKey = request.headers.get('idempotency-key')
    if (!idempotencyKey) {
      throw new ApiFailure(422, 'VALIDATION_ERROR', 'Cabeçalho Idempotency-Key é obrigatório.')
    }
    const raw = await request.json()
    const input = parseBody(createOrderInputSchema, raw)
    const bodyHash = hashString(JSON.stringify(input))
    const current = db()

    // Mesma chave + mesmo conteúdo: devolve o mesmo pedido, sem criar outro.
    const previous = current.idempotency[idempotencyKey]
    if (previous) {
      if (previous.userId !== userId || previous.bodyHash !== bodyHash) {
        throw new ApiFailure(409, 'IDEMPOTENCY_CONFLICT', 'Esta chave de idempotência já foi usada com outro conteúdo.')
      }
      settleDueOrders()
      const existing = current.orders.find((order) => order.id === previous.orderId)
      if (existing) return HttpResponse.json(toOrder(existing))
    }

    // Uma compra por vez: enquanto houver pedido pendente, outra chave não cria um novo.
    settleDueOrders()
    const pending = current.orders.find((order) => order.userId === userId && order.status === 'pending')
    if (pending) {
      throw new ApiFailure(409, 'ORDER_PENDING', `O pedido ${pending.id} ainda está em processamento.`, undefined, { orderId: pending.id })
    }

    const key = cartKeyFor(userId, null)
    if (getCartRecord(key).items.length === 0) throw new ApiFailure(409, 'CART_EMPTY', 'Seu carrinho está vazio.')

    const wallet = current.wallets.find((candidate) => candidate.id === input.walletId && candidate.userId === userId)
    if (!wallet) throw new ApiFailure(422, 'VALIDATION_ERROR', 'Selecione uma carteira.', { walletId: 'Selecione uma carteira.' })
    // O aplicativo precisa ser o que está cadastrado nessa carteira: a tela já impede a troca,
    // mas a API não confia nisso.
    if (input.walletProvider !== wallet.provider) {
      throw new ApiFailure(422, 'VALIDATION_ERROR', 'O aplicativo informado não é o cadastrado nessa carteira.', { walletProvider: 'Use o aplicativo cadastrado na carteira.' })
    }
    if (wallet.connection.status !== 'connected' || wallet.connection.network !== input.network) {
      throw new ApiFailure(409, 'WALLET_NOT_CONNECTED', 'Conecte a carteira na rede selecionada antes de confirmar.')
    }

    // Revalidação de preço, disponibilidade, cupom e taxas.
    const quote = buildQuote(key, input.network)
    if (quote.issues.length > 0) {
      throw new ApiFailure(409, 'STOCK_CONFLICT', 'Há itens indisponíveis no carrinho.', undefined, { quote })
    }
    if (quote.fingerprint !== input.quoteFingerprint) {
      throw new ApiFailure(409, 'QUOTE_STALE', 'Os valores do pedido mudaram. Revise e confirme novamente.', undefined, { quote })
    }

    const order = createOrder(userId, quote, wallet, input.walletProvider, input.collector)
    current.idempotency[idempotencyKey] = { userId, bodyHash, orderId: order.id }
    commit()

    // Cenário "timeout após criação": o pedido existe, mas a resposta nunca chega.
    if (current.flags.orderTimeoutsUsed < getScenario().orderCreateTimeouts) {
      current.flags.orderTimeoutsUsed += 1
      commit()
      await delay('infinite')
    }
    return HttpResponse.json(toOrder(order), { status: 201 })
  }),

  endpoint('get', '/orders', 'orders.read', ({ request }) => {
    const { userId } = requireSession(request)
    settleDueOrders()
    return HttpResponse.json({ items: db().orders.filter((order) => order.userId === userId).map(toOrder) })
  }),

  endpoint('get', '/orders/:orderId', 'orders.read', ({ request, params }) => {
    const { userId } = requireSession(request)
    settleDueOrders()
    const order = db().orders.find((candidate) => candidate.id === params.orderId)
    if (!order) throw new ApiFailure(404, 'NOT_FOUND', 'Pedido não encontrado.')
    if (order.userId !== userId) throw new ApiFailure(403, 'FORBIDDEN', 'Você não tem acesso a este pedido.')
    return HttpResponse.json(toOrder(order))
  }),
]
