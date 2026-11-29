import { HttpResponse } from 'msw'
import { nftListQuerySchema, raritySchema, type NftListQuery, type NftListResponse, type Rarity } from '@/contracts'
import { compareEth, isEthString } from '@/lib/eth'
import { commit, db, getScenario } from '../db'
import { ApiFailure, findNft, toDetail, toSummary } from '../domain'
import { COLLECTIONS } from '../fixtures/seed'
import { endpoint, requireSession } from './http'

function list(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : []
}

function parseQuery(url: URL): NftListQuery {
  const params = url.searchParams
  const price = (key: string) => {
    const value = params.get(key)
    return value && isEthString(value) ? value : undefined
  }
  return nftListQuerySchema.parse({
    q: params.get('q') ?? '',
    collection: list(params.get('collection')),
    rarity: list(params.get('rarity')).filter((value) => raritySchema.safeParse(value).success),
    minPrice: price('minPrice'),
    maxPrice: price('maxPrice'),
    available: params.get('available') === 'true',
    featured: params.get('featured') === 'true',
    sort: params.get('sort') ?? undefined,
    page: Number(params.get('page') ?? 1) || 1,
    pageSize: Number(params.get('pageSize') ?? 9) || 9,
  })
}

export const catalogHandlers = [
  endpoint('get', '/nfts', 'nfts.list', ({ request }) => {
    const query = parseQuery(new URL(request.url))
    const all = getScenario().emptyCatalog ? [] : db().nfts.map(toSummary)
    const term = query.q.trim().toLowerCase()

    const matchesText = (item: (typeof all)[number]) =>
      !term || item.name.toLowerCase().includes(term) || item.collection.name.toLowerCase().includes(term)
    const matchesPrice = (item: (typeof all)[number]) =>
      (!query.minPrice || compareEth(item.priceFromEth, query.minPrice) >= 0) &&
      (!query.maxPrice || compareEth(item.priceFromEth, query.maxPrice) <= 0)
    const matchesAvailability = (item: (typeof all)[number]) =>
      (!query.available || item.available) && (!query.featured || item.featured)

    // Base das facetas: busca + preço + disponibilidade, sem os próprios filtros de faceta.
    const facetBase = all.filter((item) => matchesText(item) && matchesPrice(item) && matchesAvailability(item))
    const filtered = facetBase.filter(
      (item) =>
        (query.collection.length === 0 || query.collection.includes(item.collection.id)) &&
        (query.rarity.length === 0 || query.rarity.includes(item.rarity)),
    )

    const sorted = [...filtered].sort((a, b) => {
      switch (query.sort) {
        case 'price-asc':
          return compareEth(a.priceFromEth, b.priceFromEth) || a.id.localeCompare(b.id)
        case 'price-desc':
          return compareEth(b.priceFromEth, a.priceFromEth) || a.id.localeCompare(b.id)
        case 'name':
          return a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id)
        default:
          return b.createdAt.localeCompare(a.createdAt)
      }
    })

    const totalPages = Math.max(1, Math.ceil(sorted.length / query.pageSize))
    const start = (query.page - 1) * query.pageSize
    const prices = all.map((item) => item.priceFromEth).sort(compareEth)
    const rarities: Rarity[] = ['common', 'rare', 'epic', 'legendary']
    const body: NftListResponse = {
      items: sorted.slice(start, start + query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total: sorted.length,
      totalPages,
      query,
      facets: {
        collections: COLLECTIONS.map((collection) => ({
          ...collection,
          count: facetBase.filter(
            (item) => item.collection.id === collection.id && (query.rarity.length === 0 || query.rarity.includes(item.rarity)),
          ).length,
        })),
        rarities: rarities.map((id) => ({
          id,
          count: facetBase.filter(
            (item) => item.rarity === id && (query.collection.length === 0 || query.collection.includes(item.collection.id)),
          ).length,
        })),
        priceRange: { min: prices[0] ?? '0', max: prices.at(-1) ?? '0' },
      },
    }
    return HttpResponse.json(body)
  }),

  endpoint('get', '/nfts/:nftId', 'nfts.detail', ({ params }) => {
    return HttpResponse.json(toDetail(findNft(String(params.nftId))))
  }),

  endpoint('get', '/favorites', null, ({ request }) => {
    const { userId } = requireSession(request)
    return HttpResponse.json(favoritesBody(userId))
  }),

  endpoint('put', '/favorites/:nftId', 'favorites.mutate', ({ request, params }) => {
    const { userId } = requireSession(request)
    const nft = findNft(String(params.nftId))
    const ids = (db().favorites[userId] ??= [])
    if (!ids.includes(nft.id)) ids.push(nft.id)
    commit()
    return HttpResponse.json(favoritesBody(userId))
  }),

  endpoint('delete', '/favorites/:nftId', 'favorites.mutate', ({ request, params }) => {
    const { userId } = requireSession(request)
    const current = db()
    if (!current.nfts.some((nft) => nft.id === params.nftId)) throw new ApiFailure(404, 'NOT_FOUND', 'NFT não encontrado.')
    current.favorites[userId] = (current.favorites[userId] ?? []).filter((id) => id !== params.nftId)
    commit()
    return HttpResponse.json(favoritesBody(userId))
  }),
]

function favoritesBody(userId: string) {
  const ids = db().favorites[userId] ?? []
  const items = ids.flatMap((id) => {
    const nft = db().nfts.find((candidate) => candidate.id === id)
    return nft ? [toSummary(nft)] : []
  })
  return { ids, items }
}
