import type { Collector, Edition, NetworkId, Rarity, WalletInput } from '@/contracts'
import traits from './nft-traits.json'

/** Registro de NFT como guardado no "banco" dos mocks. */
export interface NftRecord {
  id: string
  name: string
  collection: { id: string; name: string }
  rarity: Rarity
  description: string
  creator: string
  art: string
  attributes: { trait: string; value: string }[]
  editions: Edition[]
  featured: boolean
  createdAt: string
  version: number
}

export interface UserRecord {
  id: string
  name: string
  email: string
  bio: string
  country: string
  avatarUrl: string | null
  createdAt: string
  passwordSalt: string
  passwordHash: string
}

export interface WalletRecord extends WalletInput {
  id: string
  userId: string
  connection: { status: 'disconnected' | 'connected'; network: NetworkId | null }
  updatedAt: string
}

export const COLLECTIONS = [
  { id: 'jungle-kings', name: 'Jungle Kings' },
  { id: 'neon-primates', name: 'Neon Primates' },
  { id: 'vintage-apes', name: 'Vintage Apes' },
  { id: 'street-monkeys', name: 'Street Monkeys' },
] as const

const NAME_BY_ACCESSORY: Record<string, string> = {
  Coroa: 'Rei da Selva',
  'Fones de ouvido': 'DJ Primata',
  'Óculos escuros': 'Macaco Cool',
  'Chapéu bucket': 'Explorador',
  Gorro: 'Skatista',
  Nenhum: 'Clássico',
}

const CREATORS = ['Estúdio Cipó', 'Ateliê Banana', 'Coletivo Copa', 'Lab Primata']

/** Preço base em mili-ETH por raridade — sempre inteiros, convertidos para string decimal. */
const BASE_PRICE_MILLI: Record<Rarity, number[]> = {
  common: [45, 80, 125, 190, 260, 340],
  rare: [520, 675, 890, 1150],
  epic: [1480, 1975, 2600],
  legendary: [4200, 6850, 9000],
}

function milliToEth(milli: number): string {
  const whole = Math.floor(milli / 1000)
  const fraction = String(milli % 1000).padStart(3, '0').replace(/0+$/, '')
  return fraction ? `${whole}.${fraction}` : `${whole}`
}

function rarityFor(position: number): Rarity {
  if (position % 9 === 0) return 'legendary'
  if (position % 4 === 0) return 'epic'
  if (position % 3 === 0) return 'rare'
  return 'common'
}

export const BASE_DATE = Date.parse('2026-09-01T12:00:00.000Z')

export function seedNfts(): NftRecord[] {
  return traits.map((trait, index) => {
    const position = index + 1
    const rarity = rarityFor(position)
    const prices = BASE_PRICE_MILLI[rarity]
    const baseMilli = prices[index % prices.length] ?? 100
    const collection = COLLECTIONS[index % COLLECTIONS.length] ?? COLLECTIONS[0]
    const soldOut = position === 7
    const editions: Edition[] = [
      {
        id: 'standard',
        name: 'Standard',
        priceEth: milliToEth(baseMilli),
        stock: soldOut ? 0 : 6 + (index % 5),
        maxPerOrder: 5,
        available: !soldOut,
      },
      {
        id: 'gold',
        name: 'Gold',
        priceEth: milliToEth(Math.round(baseMilli * 2.5)),
        stock: soldOut || position === 12 ? 0 : 3,
        maxPerOrder: 2,
        available: !(soldOut || position === 12),
      },
    ]
    if (rarity === 'epic' || rarity === 'legendary') {
      editions.push({
        id: 'holo',
        name: 'Holográfica',
        priceEth: milliToEth(baseMilli * 6),
        stock: 1,
        maxPerOrder: 1,
        available: true,
      })
    }
    const baseName = NAME_BY_ACCESSORY[trait.accessory] ?? 'Primata'
    return {
      id: `ape-${trait.index}`,
      name: `${baseName} #${trait.index}`,
      collection: { ...collection },
      rarity,
      description:
        `${baseName} de pelagem ${trait.fur.toLowerCase()} vestindo ${trait.outfit.toLowerCase()}, ` +
        `parte da coleção ${collection.name}. Cada edição é numerada e acompanha certificado de autenticidade simulado.`,
      creator: CREATORS[index % CREATORS.length] ?? 'Estúdio Cipó',
      art: `/nfts/ape-${trait.index}`,
      attributes: [
        { trait: 'Pelagem', value: trait.fur },
        { trait: 'Fundo', value: trait.background },
        { trait: 'Roupa', value: trait.outfit },
        { trait: 'Acessório', value: trait.accessory },
      ],
      editions,
      featured: position <= 6,
      createdAt: new Date(BASE_DATE - index * 36 * 60 * 60 * 1000).toISOString(),
      version: 1,
    }
  })
}

/** Usuários fictícios. As senhas só existem aqui para gerar o hash no seed. */
export const SEED_USERS = [
  {
    id: 'user-ana',
    name: 'Ana Souza',
    email: 'ana@jungle.test',
    password: 'Senha@123',
    bio: 'Colecionadora de primatas raros desde 2021.',
    country: 'Brasil',
    favorites: ['ape-02', 'ape-05', 'ape-09'],
    wallets: [
      { slot: 'primary', label: 'Cofre principal', address: '0xA11ce00000000000000000000000000000000001', network: 'ethereum' },
      { slot: 'secondary', label: 'Carteira do dia a dia', address: '0xA11ce00000000000000000000000000000000002', network: 'polygon' },
    ],
  },
  {
    id: 'user-bruno',
    name: 'Bruno Lima',
    email: 'bruno@jungle.test',
    password: 'Senha@456',
    bio: 'Curador e trader.',
    country: 'Portugal',
    favorites: ['ape-01'],
    wallets: [
      { slot: 'primary', label: 'Ledger', address: '0xB0b0000000000000000000000000000000000001', network: 'arbitrum' },
    ],
  },
] as const satisfies readonly {
  id: string
  name: string
  email: string
  password: string
  bio: string
  country: string
  favorites: string[]
  wallets: WalletInput[]
}[]

export const COUPONS: Record<string, { description: string; basisPoints: number; expiresAt: string | null }> = {
  APE10: { description: '10% de desconto', basisPoints: 1000, expiresAt: null },
  JUNGLE20: { description: '20% de desconto', basisPoints: 2000, expiresAt: null },
  EXPIRADO50: { description: '50% de desconto', basisPoints: 5000, expiresAt: '2025-01-01T00:00:00.000Z' },
}

export const NETWORK_FEES: Record<NetworkId, string> = {
  ethereum: '0.0042',
  polygon: '0.0003',
  arbitrum: '0.0009',
  base: '0.0006',
}

export const DEFAULT_COLLECTOR: Collector = {
  fullName: '',
  email: '',
  country: 'Brasil',
  taxId: '',
  notes: '',
}
