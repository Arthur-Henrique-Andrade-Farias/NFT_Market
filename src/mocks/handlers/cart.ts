import { HttpResponse } from 'msw'
import { z } from 'zod'
import { addCartItemInputSchema, networkIdSchema, type NetworkId } from '@/contracts'
import { commit } from '../db'
import { ApiFailure, applyCheckoutDrift, assertCoupon, buildCart, buildQuote, cartKeyFor, getCartRecord, setCartQuantity } from '../domain'
import { endpoint, parseBody, readSession, requireSession } from './http'

function networkFrom(request: Request): NetworkId {
  const parsed = networkIdSchema.safeParse(new URL(request.url).searchParams.get('network'))
  return parsed.success ? parsed.data : 'ethereum'
}

/** O carrinho é do usuário autenticado ou, para visitantes, do id em `X-Cart-Id`. */
function cartKey(request: Request): string {
  const session = readSession(request)
  return cartKeyFor(session?.userId ?? null, request.headers.get('x-cart-id'))
}

function splitItemId(itemId: string): [string, string] {
  const [nftId, editionId] = itemId.split(':')
  if (!nftId || !editionId) throw new ApiFailure(404, 'NOT_FOUND', 'Item não encontrado no carrinho.')
  return [nftId, editionId]
}

export const cartHandlers = [
  endpoint('get', '/cart', 'cart.read', ({ request }) => {
    return HttpResponse.json(buildCart(cartKey(request), networkFrom(request)))
  }),

  endpoint('post', '/cart/items', 'cart.mutate', async ({ request }) => {
    const key = cartKey(request)
    const input = parseBody(addCartItemInputSchema, await request.json())
    setCartQuantity(key, input.nftId, input.editionId, input.quantity, 'add')
    return HttpResponse.json(buildCart(key, networkFrom(request)), { status: 201 })
  }),

  endpoint('patch', '/cart/items/:itemId', 'cart.mutate', async ({ request, params }) => {
    const key = cartKey(request)
    const [nftId, editionId] = splitItemId(String(params.itemId))
    const input = parseBody(z.object({ quantity: z.number().int().positive() }), await request.json())
    if (!getCartRecord(key).items.some((line) => line.nftId === nftId && line.editionId === editionId)) {
      throw new ApiFailure(404, 'NOT_FOUND', 'Item não encontrado no carrinho.')
    }
    setCartQuantity(key, nftId, editionId, input.quantity, 'set')
    return HttpResponse.json(buildCart(key, networkFrom(request)))
  }),

  endpoint('delete', '/cart/items/:itemId', 'cart.mutate', ({ request, params }) => {
    const key = cartKey(request)
    const [nftId, editionId] = splitItemId(String(params.itemId))
    const record = getCartRecord(key)
    record.items = record.items.filter((line) => !(line.nftId === nftId && line.editionId === editionId))
    record.updatedAt = Date.now()
    commit()
    return HttpResponse.json(buildCart(key, networkFrom(request)))
  }),

  endpoint('put', '/cart/coupon', 'cart.mutate', async ({ request }) => {
    const key = cartKey(request)
    const input = parseBody(z.object({ code: z.string().trim().min(1, 'Informe o cupom') }), await request.json())
    const coupon = assertCoupon(input.code.toUpperCase())
    getCartRecord(key).couponCode = coupon.code
    commit()
    return HttpResponse.json(buildCart(key, networkFrom(request)))
  }),

  endpoint('delete', '/cart/coupon', 'cart.mutate', ({ request }) => {
    const key = cartKey(request)
    getCartRecord(key).couponCode = null
    commit()
    return HttpResponse.json(buildCart(key, networkFrom(request)))
  }),

  // Cotação: validação de cupom, disponibilidade, descontos, taxas e total.
  endpoint('post', '/quotes', 'quotes.create', async ({ request }) => {
    const { userId } = requireSession(request)
    const input = parseBody(z.object({ network: networkIdSchema }), await request.json())
    const key = cartKeyFor(userId, null)
    if (getCartRecord(key).items.length === 0) throw new ApiFailure(409, 'CART_EMPTY', 'Seu carrinho está vazio.')
    const quote = buildQuote(key, input.network)
    applyCheckoutDrift(key)
    return HttpResponse.json(quote, { status: 201 })
  }),
]
