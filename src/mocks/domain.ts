import {
  NETWORKS,
  type Cart,
  type CartIssue,
  type CartItem,
  type Coupon,
  type Edition,
  type NetworkId,
  type NftDetail,
  type NftImage,
  type NftSummary,
  type Order,
  type Quote,
  type User,
  type Wallet,
  type WalletProvider,
} from '@/contracts'
import { addEth, compareEth, mulEth, percentOfEth, subEth, toWei, fromWei } from '@/lib/eth'
import { commit, db, getScenario, nextEventId, nextId, publishEvent, type OrderRecord } from './db'
import { COUPONS, type NftRecord, type UserRecord, type WalletRecord } from './fixtures/seed'

/** Erro de negócio dos handlers; vira o envelope `{ error }` da API. */
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

export function hashString(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

// ---------------------------------------------------------------- catálogo

export function isEditionBuyable(edition: Edition): boolean {
  return edition.available && edition.stock > 0
}

export function artImage(art: string, view = 0): NftImage {
  return { small: `${art}-${view}-480.webp`, medium: `${art}-${view}-720.webp`, large: `${art}-${view}-960.webp` }
}

export function toSummary(nft: NftRecord): NftSummary {
  const buyable = nft.editions.filter(isEditionBuyable)
  const reference = buyable.length > 0 ? buyable : nft.editions
  const priceFromEth = reference.map((edition) => edition.priceEth).sort(compareEth)[0] ?? '0'
  return {
    id: nft.id,
    name: nft.name,
    tokenId: nft.tokenId,
    collection: nft.collection,
    network: nft.network,
    rarity: nft.rarity,
    image: artImage(nft.art),
    priceFromEth,
    // O preço anterior só faz sentido enquanto for maior que o preço atual.
    compareAtPriceEth: nft.compareAtPriceEth && compareEth(nft.compareAtPriceEth, priceFromEth) > 0 ? nft.compareAtPriceEth : null,
    available: buyable.length > 0,
    featured: nft.featured,
    createdAt: nft.createdAt,
    version: nft.version,
  }
}

const REVIEW_TEXTS = [
  'Arte impecável e entrega imediata na carteira. Recomendo a coleção.',
  'Os detalhes do figurino ficam ainda melhores em alta resolução.',
  'Procedência clara e metadados completos. Compra tranquila.',
  'Uma das peças mais bonitas da minha coleção até agora.',
]
const REVIEW_AUTHORS = ['lia.okoro', 'teo.marin', 'ravi.costa', 'nova.sato', 'mika.reis']

/** Avaliações simuladas e determinísticas (as mais recentes) de um NFT. */
function buildReviews(nft: NftRecord): NftDetail['reviews'] {
  const seed = Number(nft.tokenId.slice(1))
  return Array.from({ length: Math.min(3, nft.rating.count) }, (_, index) => ({
    id: `${nft.id}-review-${index + 1}`,
    author: REVIEW_AUTHORS[(seed + index) % REVIEW_AUTHORS.length] ?? 'colecionador',
    rating: 5 - ((seed + index) % 2),
    date: new Date(Date.parse(nft.createdAt) + (index + 1) * 86_400_000).toISOString(),
    text: REVIEW_TEXTS[(seed + index * 3) % REVIEW_TEXTS.length] ?? '',
  }))
}

const GALLERY_ALT = ['retrato', 'close do rosto', 'detalhe do figurino', 'retrato espelhado']

export function toDetail(nft: NftRecord): NftDetail {
  return {
    ...toSummary(nft),
    summary: nft.summary,
    description: nft.description,
    creator: nft.creator,
    series: nft.series,
    royaltyPercent: nft.royaltyPercent,
    contractAddress: nft.contractAddress,
    rating: nft.rating,
    reviews: buildReviews(nft),
    gallery: GALLERY_ALT.map((alt, view) => ({ image: artImage(nft.art, view), alt: `${nft.name} — ${alt}` })),
    attributes: nft.attributes,
    editions: nft.editions,
  }
}

export function findNft(nftId: string): NftRecord {
  const nft = db().nfts.find((candidate) => candidate.id === nftId)
  if (!nft) throw new ApiFailure(404, 'NOT_FOUND', 'NFT não encontrado.')
  return nft
}

/** Altera uma edição, incrementa a versão do NFT e publica `nft.updated`. */
export function updateEdition(nftId: string, editionId: string, patch: Partial<Pick<Edition, 'priceEth' | 'stock' | 'available'>>): NftRecord {
  const nft = findNft(nftId)
  const edition = nft.editions.find((candidate) => candidate.id === editionId)
  if (!edition) throw new ApiFailure(404, 'NOT_FOUND', 'Edição não encontrada.')
  Object.assign(edition, patch)
  if (edition.stock === 0) edition.available = false
  nft.version += 1
  const summary = toSummary(nft)
  publishEvent({
    id: nextEventId(),
    type: 'nft.updated',
    resource: { type: 'nft', id: nft.id },
    version: nft.version,
    occurredAt: new Date().toISOString(),
    data: {
      name: nft.name,
      priceFromEth: summary.priceFromEth,
      compareAtPriceEth: summary.compareAtPriceEth,
      available: summary.available,
      editions: nft.editions,
    },
  })
  commit()
  return nft
}

// ---------------------------------------------------------------- usuários

export function toUser(record: UserRecord): User {
  const { passwordHash: _hash, passwordSalt: _salt, ...user } = record
  return user
}

export function toWallet(record: WalletRecord): Wallet {
  const { userId: _userId, ...wallet } = record
  return wallet
}

// ---------------------------------------------------------------- carrinho

export function cartKeyFor(userId: string | null, guestCartId: string | null): string {
  if (userId) return `user:${userId}`
  return `guest:${guestCartId ?? 'anonymous'}`
}

export function getCartRecord(key: string) {
  const current = db()
  current.carts[key] ??= { items: [], couponCode: null, updatedAt: Date.now() }
  return current.carts[key]
}

function resolveCoupon(code: string | null): Coupon | null {
  if (!code) return null
  const coupon = COUPONS[code]
  if (!coupon) return null
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) < Date.now()) return null
  return { code, description: coupon.description, basisPoints: coupon.basisPoints }
}

export function assertCoupon(code: string): Coupon {
  const coupon = COUPONS[code]
  if (!coupon) throw new ApiFailure(422, 'COUPON_INVALID', 'Cupom inválido.', { code: 'Cupom inválido.' })
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) < Date.now()) {
    throw new ApiFailure(422, 'COUPON_EXPIRED', 'Este cupom expirou.', { code: 'Este cupom expirou.' })
  }
  return { code, description: coupon.description, basisPoints: coupon.basisPoints }
}

export function maxQuantityFor(edition: Edition): number {
  return isEditionBuyable(edition) ? Math.min(edition.stock, edition.maxPerOrder) : 0
}

interface PricedCart {
  items: CartItem[]
  issues: CartIssue[]
  coupon: Coupon | null
  summary: Cart['summary']
}

function priceCart(key: string, network: NetworkId): PricedCart {
  const record = getCartRecord(key)
  const items: CartItem[] = []
  const issues: CartIssue[] = []
  for (const line of record.items) {
    const nft = db().nfts.find((candidate) => candidate.id === line.nftId)
    const edition = nft?.editions.find((candidate) => candidate.id === line.editionId)
    if (!nft || !edition) continue
    const id = `${line.nftId}:${line.editionId}`
    const maxQuantity = maxQuantityFor(edition)
    const available = maxQuantity > 0
    if (!available) {
      issues.push({ itemId: id, type: 'UNAVAILABLE', message: `${nft.name} (${edition.name}) não está mais disponível.` })
    } else if (line.quantity > maxQuantity) {
      issues.push({
        itemId: id,
        type: 'QUANTITY_EXCEEDS_STOCK',
        message: `${nft.name} (${edition.name}): restam apenas ${maxQuantity} unidade(s).`,
      })
    }
    items.push({
      id,
      nftId: nft.id,
      editionId: edition.id,
      name: nft.name,
      editionName: edition.name,
      tokenId: nft.tokenId,
      image: artImage(nft.art),
      unitPriceEth: edition.priceEth,
      quantity: line.quantity,
      maxQuantity,
      lineTotalEth: mulEth(edition.priceEth, line.quantity),
      available,
      nftVersion: nft.version,
    })
  }
  // Itens indisponíveis não entram no total.
  const payable = items.filter((item) => item.available)
  const subtotalEth = payable.length ? addEth(...payable.map((item) => item.lineTotalEth)) : '0'
  const coupon = resolveCoupon(record.couponCode)
  const discountEth = coupon ? percentOfEth(subtotalEth, coupon.basisPoints) : '0'
  const networkFeeEth = payable.length ? db().networkFees[network] : '0'
  const totalEth = addEth(subEth(subtotalEth, discountEth), networkFeeEth)
  return {
    items,
    issues,
    coupon,
    summary: {
      itemCount: items.reduce((count, item) => count + item.quantity, 0),
      subtotalEth,
      discountEth,
      networkFeeEth,
      totalEth,
      network,
    },
  }
}

export function buildCart(key: string, network: NetworkId): Cart {
  const record = getCartRecord(key)
  return { id: key, ...priceCart(key, network), updatedAt: new Date(record.updatedAt).toISOString() }
}

export function buildQuote(key: string, network: NetworkId): Quote {
  const priced = priceCart(key, network)
  const signature = JSON.stringify([
    priced.items.map((item) => [item.id, item.quantity, item.unitPriceEth, item.available]),
    priced.coupon?.code ?? null,
    priced.coupon?.basisPoints ?? 0,
    priced.summary.networkFeeEth,
    priced.summary.totalEth,
    network,
  ])
  return {
    id: `quote-${hashString(signature)}`,
    network,
    ...priced,
    fingerprint: hashString(signature) + hashString(`${signature}#`),
    createdAt: new Date().toISOString(),
  }
}

export function setCartQuantity(key: string, nftId: string, editionId: string, quantity: number, mode: 'add' | 'set'): void {
  const nft = findNft(nftId)
  const edition = nft.editions.find((candidate) => candidate.id === editionId)
  if (!edition) throw new ApiFailure(404, 'NOT_FOUND', 'Edição não encontrada.')
  const record = getCartRecord(key)
  const line = record.items.find((candidate) => candidate.nftId === nftId && candidate.editionId === editionId)
  const target = mode === 'add' ? (line?.quantity ?? 0) + quantity : quantity
  const maxQuantity = maxQuantityFor(edition)
  if (maxQuantity === 0) {
    throw new ApiFailure(409, 'STOCK_CONFLICT', `A edição ${edition.name} de ${nft.name} está indisponível.`, undefined, { maxQuantity })
  }
  if (target > maxQuantity) {
    throw new ApiFailure(
      409,
      'STOCK_CONFLICT',
      `Quantidade indisponível: o limite para ${nft.name} (${edition.name}) é ${maxQuantity}.`,
      undefined,
      { maxQuantity },
    )
  }
  if (line) line.quantity = target
  else record.items.push({ nftId, editionId, quantity: target })
  record.updatedAt = Date.now()
  commit()
}

/** Une o carrinho do visitante ao do usuário ao autenticar (limitado ao estoque). */
export function mergeGuestCart(guestCartId: string | null, userId: string): void {
  if (!guestCartId) return
  const current = db()
  const guestKey = cartKeyFor(null, guestCartId)
  const guest = current.carts[guestKey]
  if (!guest) return
  const target = getCartRecord(cartKeyFor(userId, null))
  for (const line of guest.items) {
    const edition = current.nfts.find((nft) => nft.id === line.nftId)?.editions.find((item) => item.id === line.editionId)
    if (!edition) continue
    const existing = target.items.find((item) => item.nftId === line.nftId && item.editionId === line.editionId)
    const limit = Math.max(maxQuantityFor(edition), 1)
    const quantity = Math.min((existing?.quantity ?? 0) + line.quantity, limit)
    if (existing) existing.quantity = quantity
    else target.items.push({ ...line, quantity })
  }
  target.couponCode ??= guest.couponCode
  target.updatedAt = Date.now()
  delete current.carts[guestKey]
  commit()
}

// ---------------------------------------------------------------- pedidos

export function toOrder(record: OrderRecord): Order {
  const { settleAt: _settleAt, outcome: _outcome, ...order } = record
  return order
}

export function createOrder(userId: string, quote: Quote, wallet: WalletRecord, provider: WalletProvider, collector: Order['collector']): OrderRecord {
  const current = db()
  const scenario = getScenario()
  current.counters.order += 1
  const now = new Date().toISOString()
  const order: OrderRecord = {
    id: `JG-${current.counters.order}`,
    userId,
    status: 'pending',
    items: structuredClone(quote.items),
    coupon: quote.coupon,
    summary: quote.summary,
    network: quote.network,
    wallet: { id: wallet.id, label: wallet.label, address: wallet.address, provider },
    collector,
    txHash: null,
    explorerUrl: null,
    declineReason: null,
    createdAt: now,
    updatedAt: now,
    version: 1,
    settleAt: scenario.orderSettleMs === null ? null : Date.now() + scenario.orderSettleMs,
    outcome: scenario.orderOutcome,
  }
  current.orders.unshift(order)
  current.collectors[userId] = collector
  commit()
  return order
}

/** Liquida um pedido pendente. Estados finais são terminais. */
export function settleOrder(orderId: string, outcome: 'confirm' | 'decline'): OrderRecord | null {
  const current = db()
  const order = current.orders.find((candidate) => candidate.id === orderId)
  if (!order || order.status !== 'pending') return order ?? null

  let reason: string | null = outcome === 'decline' ? 'Pagamento recusado pela rede simulada.' : null
  if (outcome === 'confirm') {
    const short = order.items.find((item) => {
      const edition = current.nfts.find((nft) => nft.id === item.nftId)?.editions.find((candidate) => candidate.id === item.editionId)
      return !edition || edition.stock < item.quantity
    })
    if (short) reason = `${short.name} esgotou antes da confirmação.`
  }

  order.settleAt = null
  order.version += 1
  order.updatedAt = new Date().toISOString()
  if (reason) {
    order.status = 'declined'
    order.declineReason = reason
  } else {
    order.status = 'confirmed'
    // Hash simulado e determinístico: 64 dígitos hexadecimais derivados do pedido.
    const seed = `${order.id}|${order.userId}|${order.createdAt}|${order.summary.totalEth}`
    order.txHash = `0x${Array.from({ length: 8 }, (_, index) => hashString(`${seed}|${index}`)).join('')}`
    order.explorerUrl = `${NETWORKS[order.network].explorer}/tx/${order.txHash}`
    // Remove do carrinho somente os itens e quantidades comprados.
    const cart = getCartRecord(cartKeyFor(order.userId, null))
    for (const item of order.items) {
      const line = cart.items.find((candidate) => candidate.nftId === item.nftId && candidate.editionId === item.editionId)
      if (line) line.quantity -= item.quantity
    }
    cart.items = cart.items.filter((line) => line.quantity > 0)
    if (cart.items.length === 0) cart.couponCode = null
    cart.updatedAt = Date.now()
    commit()
    for (const item of order.items) {
      const edition = findNft(item.nftId).editions.find((candidate) => candidate.id === item.editionId)
      if (edition) updateEdition(item.nftId, item.editionId, { stock: edition.stock - item.quantity })
    }
  }
  publishEvent({
    id: nextEventId(),
    type: 'order.updated',
    resource: { type: 'order', id: order.id },
    version: order.version,
    occurredAt: order.updatedAt,
    data: { userId: order.userId, status: order.status },
  })
  commit()
  return order
}

/** Liquida pedidos cujo prazo venceu (também cobre refresh durante a pendência). */
export function settleDueOrders(): void {
  const now = Date.now()
  for (const order of [...db().orders]) {
    if (order.status === 'pending' && order.settleAt !== null && order.settleAt <= now) {
      settleOrder(order.id, order.outcome)
    }
  }
}

/** Mudança automática usada pelos cenários `price-change` e `sold-out`. */
export function applyCheckoutDrift(key: string): void {
  const scenario = getScenario()
  const current = db()
  if (scenario.checkoutDrift === 'none' || current.flags.driftApplied) return
  const first = getCartRecord(key).items[0]
  if (!first) return
  current.flags.driftApplied = true
  commit()
  setTimeout(() => {
    const edition = findNft(first.nftId).editions.find((candidate) => candidate.id === first.editionId)
    if (!edition) return
    if (scenario.checkoutDrift === 'price') {
      updateEdition(first.nftId, first.editionId, { priceEth: fromWei((toWei(edition.priceEth) * 110n) / 100n) })
    } else {
      updateEdition(first.nftId, first.editionId, { stock: 0, available: false })
    }
  }, 2000)
}

export { nextId }
