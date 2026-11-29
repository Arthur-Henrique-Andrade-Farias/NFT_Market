import {
  cartSchema,
  favoritesResponseSchema,
  nftDetailSchema,
  nftListResponseSchema,
  orderListSchema,
  orderSchema,
  quoteSchema,
  sessionSchema,
  userSchema,
  walletListSchema,
  walletSchema,
  type AddCartItemInput,
  type Cart,
  type CreateOrderInput,
  type FavoritesResponse,
  type LoginInput,
  type NetworkId,
  type NftDetail,
  type NftListQuery,
  type NftListResponse,
  type Order,
  type ProfileInput,
  type Quote,
  type Session,
  type SignupInput,
  type User,
  type Wallet,
  type WalletInput,
} from '@/contracts'
import { http, parseResponse } from '@/lib/http'

/**
 * Camada de transporte: uma função por operação REST. Cada resposta é validada
 * contra o contrato (zod) antes de chegar ao estado/à interface.
 */

// ------------------------------------------------------------ sessão e conta
export async function signup(input: SignupInput, guestCartId: string | null): Promise<Session> {
  const { data } = await http.post('/auth/signup', { ...input, guestCartId })
  return parseResponse(sessionSchema, data)
}

export async function login(input: LoginInput, guestCartId: string | null): Promise<Session> {
  const { data } = await http.post('/auth/login', { ...input, guestCartId })
  return parseResponse(sessionSchema, data)
}

export async function fetchSession(): Promise<Session> {
  const { data } = await http.get('/auth/session')
  return parseResponse(sessionSchema, data)
}

export async function logout(): Promise<void> {
  await http.post('/auth/logout')
}

// ------------------------------------------------------------------- NFTs
/** Serializa a consulta omitindo valores padrão/vazios. */
export function toListParams(query: NftListQuery): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = { page: query.page, pageSize: query.pageSize, sort: query.sort }
  if (query.q) params.q = query.q
  if (query.collection.length) params.collection = query.collection.join(',')
  if (query.network.length) params.network = query.network.join(',')
  if (query.tab !== 'all') params.tab = query.tab
  if (query.minPrice) params.minPrice = query.minPrice
  if (query.maxPrice) params.maxPrice = query.maxPrice
  if (query.available) params.available = true
  if (query.featured) params.featured = true
  return params
}

export async function fetchNfts(query: NftListQuery, signal?: AbortSignal): Promise<NftListResponse> {
  const { data } = await http.get('/nfts', { params: toListParams(query), signal })
  return parseResponse(nftListResponseSchema, data)
}

export async function fetchNft(nftId: string, signal?: AbortSignal): Promise<NftDetail> {
  const { data } = await http.get(`/nfts/${encodeURIComponent(nftId)}`, { signal })
  return parseResponse(nftDetailSchema, data)
}

// -------------------------------------------------------------- favoritos
export async function fetchFavorites(signal?: AbortSignal): Promise<FavoritesResponse> {
  const { data } = await http.get('/favorites', { signal })
  return parseResponse(favoritesResponseSchema, data)
}

export async function setFavorite(nftId: string, favorite: boolean): Promise<FavoritesResponse> {
  const url = `/favorites/${encodeURIComponent(nftId)}`
  const { data } = favorite ? await http.put(url) : await http.delete(url)
  return parseResponse(favoritesResponseSchema, data)
}

// --------------------------------------------------------------- carrinho
export async function fetchCart(signal?: AbortSignal): Promise<Cart> {
  const { data } = await http.get('/cart', { signal })
  return parseResponse(cartSchema, data)
}

export async function addCartItem(input: AddCartItemInput): Promise<Cart> {
  const { data } = await http.post('/cart/items', input)
  return parseResponse(cartSchema, data)
}

export async function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  const { data } = await http.patch(`/cart/items/${encodeURIComponent(itemId)}`, { quantity })
  return parseResponse(cartSchema, data)
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const { data } = await http.delete(`/cart/items/${encodeURIComponent(itemId)}`)
  return parseResponse(cartSchema, data)
}

export async function applyCoupon(code: string): Promise<Cart> {
  const { data } = await http.put('/cart/coupon', { code })
  return parseResponse(cartSchema, data)
}

export async function removeCoupon(): Promise<Cart> {
  const { data } = await http.delete('/cart/coupon')
  return parseResponse(cartSchema, data)
}

// ----------------------------------------------------- cotação e pedidos
export async function createQuote(network: NetworkId, signal?: AbortSignal): Promise<Quote> {
  const { data } = await http.post('/quotes', { network }, { signal })
  return parseResponse(quoteSchema, data)
}

export async function createOrder(input: CreateOrderInput, idempotencyKey: string): Promise<Order> {
  const { data } = await http.post('/orders', input, { headers: { 'Idempotency-Key': idempotencyKey } })
  return parseResponse(orderSchema, data)
}

export async function fetchOrders(signal?: AbortSignal): Promise<Order[]> {
  const { data } = await http.get('/orders', { signal })
  return parseResponse(orderListSchema, data).items
}

export async function fetchOrder(orderId: string, signal?: AbortSignal): Promise<Order> {
  const { data } = await http.get(`/orders/${encodeURIComponent(orderId)}`, { signal })
  return parseResponse(orderSchema, data)
}

// ------------------------------------------------------- perfil e carteiras
export async function updateProfile(input: ProfileInput): Promise<User> {
  const { data } = await http.put('/profile', input)
  return parseResponse(userSchema, data)
}

export async function updateAvatar(dataUrl: string | null): Promise<User> {
  const { data } = await http.put('/profile/avatar', { dataUrl })
  return parseResponse(userSchema, data)
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await http.put('/profile/password', { currentPassword, newPassword })
}

export async function fetchWallets(signal?: AbortSignal): Promise<Wallet[]> {
  const { data } = await http.get('/wallets', { signal })
  return parseResponse(walletListSchema, data).items
}

export async function saveWallet(input: WalletInput, walletId?: string): Promise<Wallet> {
  const { data } = walletId ? await http.put(`/wallets/${walletId}`, input) : await http.post('/wallets', input)
  return parseResponse(walletSchema, data)
}

export async function connectWallet(walletId: string, network: NetworkId): Promise<Wallet> {
  const { data } = await http.put(`/wallets/${walletId}/connection`, { network })
  return parseResponse(walletSchema, data)
}

export async function disconnectWallet(walletId: string): Promise<Wallet> {
  const { data } = await http.delete(`/wallets/${walletId}/connection`)
  return parseResponse(walletSchema, data)
}
