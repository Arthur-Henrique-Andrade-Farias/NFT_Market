import { catalogTabSchema, listingNetworkSchema, nftListQuerySchema, sortSchema, type CatalogTab, type NftListQuery, type NftSort } from '@/contracts'
import { fromWei, isEthString, toWei } from '@/lib/eth'

/**
 * Estado do catálogo na URL. Só valores diferentes do padrão são escritos,
 * então `/` é o catálogo "limpo" e qualquer link é compartilhável.
 */
export interface HomeSearch {
  q?: string
  tab?: CatalogTab
  collection?: string
  network?: string
  min?: string
  max?: string
  available?: boolean
  sort?: NftSort
  page?: number
}

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '')

export function validateHomeSearch(search: Record<string, unknown>): HomeSearch {
  const sort = sortSchema.safeParse(search.sort)
  const tab = catalogTabSchema.safeParse(search.tab)
  const page = Number(search.page)
  const price = (value: unknown) => (isEthString(text(value)) ? fromWei(toWei(text(value))) : undefined)
  return {
    q: text(search.q) || undefined,
    tab: tab.success && tab.data !== 'all' ? tab.data : undefined,
    collection: text(search.collection) || undefined,
    network: text(search.network) || undefined,
    min: price(search.min),
    max: price(search.max),
    available: search.available === true || search.available === 'true' ? true : undefined,
    sort: sort.success && sort.data !== 'recent' ? sort.data : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  }
}

const split = (value: string | undefined) => (value ? value.split(',').filter(Boolean) : [])

export function searchToQuery(search: HomeSearch): NftListQuery {
  return nftListQuerySchema.parse({
    q: search.q ?? '',
    collection: split(search.collection),
    tab: search.tab ?? 'all',
    network: split(search.network).filter((value) => listingNetworkSchema.safeParse(value).success),
    minPrice: search.min,
    maxPrice: search.max,
    available: search.available ?? false,
    sort: search.sort ?? 'recent',
    page: search.page ?? 1,
  })
}

export function toggleInList(current: string | undefined, value: string): string | undefined {
  const values = split(current)
  const next = values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
  return next.length ? next.join(',') : undefined
}

export function hasActiveFilters(search: HomeSearch): boolean {
  return Boolean(search.q || search.collection || search.network || search.min || search.max || search.available)
}

/** Conversões inteiras ETH <-> mili-ETH para o slider de preço. */
export const ethToMilli = (value: string): number => Number(toWei(value) / 10n ** 15n)
export const milliToEth = (milli: number): string => fromWei(BigInt(Math.round(milli)) * 10n ** 15n)
