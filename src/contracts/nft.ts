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

export const sortSchema = z.enum(['recent', 'price-asc', 'price-desc', 'name'])
export type NftSort = z.infer<typeof sortSchema>
export const SORT_LABEL: Record<NftSort, string> = {
  recent: 'Mais recentes',
  'price-asc': 'Menor preço',
  'price-desc': 'Maior preço',
  name: 'Nome (A–Z)',
}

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
  collection: z.object({ id: z.string(), name: z.string() }),
  rarity: raritySchema,
  image: z.string(),
  /** Menor preço entre as edições (referência do catálogo). */
  priceFromEth: ethSchema,
  available: z.boolean(),
  featured: z.boolean(),
  createdAt: z.string(),
  /** Versão monotônica do recurso; usada para ordenar REST e eventos. */
  version: z.number().int(),
})
export type NftSummary = z.infer<typeof nftSummarySchema>

export const nftDetailSchema = nftSummarySchema.extend({
  description: z.string(),
  creator: z.string(),
  gallery: z.array(z.object({ src: z.string(), alt: z.string() })),
  attributes: z.array(z.object({ trait: z.string(), value: z.string() })),
  editions: z.array(editionSchema),
})
export type NftDetail = z.infer<typeof nftDetailSchema>

/** Parâmetros de listagem — os mesmos nomes vão para a URL e para a API. */
export const nftListQuerySchema = z.object({
  q: z.string().default(''),
  collection: z.array(z.string()).default([]),
  rarity: z.array(raritySchema).default([]),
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
    rarities: z.array(z.object({ id: raritySchema, count: z.number().int() })),
    priceRange: z.object({ min: ethSchema, max: ethSchema }),
  }),
})
export type NftListResponse = z.infer<typeof nftListResponseSchema>

export const favoritesResponseSchema = z.object({
  ids: z.array(z.string()),
  items: z.array(nftSummarySchema),
})
export type FavoritesResponse = z.infer<typeof favoritesResponseSchema>
