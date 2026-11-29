import { z } from 'zod'
import { ethSchema } from './common'

export const raritySchema = z.enum(['common', 'rare', 'epic', 'legendary'])
export type Rarity = z.infer<typeof raritySchema>
export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Comum',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Lendário',
}

/** Rede em que o NFT foi cunhado (filtro "Rede" do catálogo). */
export const listingNetworkSchema = z.enum(['ethereum', 'polygon', 'solana'])
export type ListingNetwork = z.infer<typeof listingNetworkSchema>
export const LISTING_NETWORK_LABEL: Record<ListingNetwork, string> = {
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  solana: 'Solana',
}

/** Abas do catálogo. */
export const catalogTabSchema = z.enum(['all', 'new', 'trending'])
export type CatalogTab = z.infer<typeof catalogTabSchema>
export const CATALOG_TAB_LABEL: Record<CatalogTab, string> = {
  all: 'Todos os NFTs',
  new: 'Novos lançamentos',
  trending: 'Em alta',
}

export const sortSchema = z.enum(['recent', 'price-asc', 'price-desc', 'name', 'name-desc'])
export type NftSort = z.infer<typeof sortSchema>
export const SORT_LABEL: Record<NftSort, string> = {
  recent: 'Listados recentemente',
  'price-asc': 'Menor preço',
  'price-desc': 'Maior preço',
  name: 'Nome (A–Z)',
  'name-desc': 'Nome (Z–A)',
}

/** Imagem em duas resoluções (o cliente escolhe via `srcset`). */
export const nftImageSchema = z.object({ small: z.string(), medium: z.string(), large: z.string() })
export type NftImage = z.infer<typeof nftImageSchema>

export const editionSchema = z.object({
  id: z.string(),
  name: z.string(),
  priceEth: ethSchema,
  /** Unidades disponíveis. */
  stock: z.number().int().nonnegative(),
  /** Limite de unidades por pedido. */
  maxPerOrder: z.number().int().positive(),
  /** `false` quando a edição foi retirada de venda ou está esgotada. */
  available: z.boolean(),
})
export type Edition = z.infer<typeof editionSchema>

export const nftSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Identificador do token exibido ao colecionador (ex.: "#0042"). */
  tokenId: z.string(),
  collection: z.object({ id: z.string(), name: z.string() }),
  network: listingNetworkSchema,
  rarity: raritySchema,
  image: nftImageSchema,
  /** Menor preço entre as edições (referência do catálogo). */
  priceFromEth: ethSchema,
  /** Preço anterior, quando o NFT está em oferta. */
  compareAtPriceEth: ethSchema.nullable(),
  available: z.boolean(),
  featured: z.boolean(),
  createdAt: z.string(),
  /** Versão monotônica do recurso; usada para ordenar REST e eventos. */
  version: z.number().int(),
})
export type NftSummary = z.infer<typeof nftSummarySchema>

export const nftDetailSchema = nftSummarySchema.extend({
  summary: z.string(),
  description: z.string(),
  creator: z.string(),
  series: z.string(),
  royaltyPercent: z.number().int(),
  contractAddress: z.string(),
  rating: z.object({ average: z.number(), count: z.number().int() }),
  reviews: z.array(z.object({ id: z.string(), author: z.string(), rating: z.number().int(), date: z.string(), text: z.string() })),
  gallery: z.array(z.object({ image: nftImageSchema, alt: z.string() })),
  attributes: z.array(z.string()),
  editions: z.array(editionSchema),
})
export type NftDetail = z.infer<typeof nftDetailSchema>

/** Parâmetros de listagem — os mesmos nomes vão para a URL e para a API. */
export const nftListQuerySchema = z.object({
  q: z.string().default(''),
  tab: catalogTabSchema.default('all'),
  collection: z.array(z.string()).default([]),
  network: z.array(listingNetworkSchema).default([]),
  minPrice: ethSchema.optional(),
  maxPrice: ethSchema.optional(),
  available: z.boolean().default(false),
  featured: z.boolean().default(false),
  sort: sortSchema.default('recent'),
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().positive().max(48).default(9),
})
export type NftListQuery = z.infer<typeof nftListQuerySchema>

export const nftListResponseSchema = z.object({
  items: z.array(nftSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
  /** Eco dos parâmetros efetivamente aplicados pela API. */
  query: nftListQuerySchema,
  facets: z.object({
    collections: z.array(z.object({ id: z.string(), name: z.string(), count: z.number().int() })),
    networks: z.array(z.object({ id: listingNetworkSchema, count: z.number().int() })),
    priceRange: z.object({ min: ethSchema, max: ethSchema }),
  }),
})
export type NftListResponse = z.infer<typeof nftListResponseSchema>

export const favoritesResponseSchema = z.object({
  ids: z.array(z.string()),
  items: z.array(nftSummarySchema),
})
export type FavoritesResponse = z.infer<typeof favoritesResponseSchema>
