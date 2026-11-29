import type { Collector, Edition, ListingNetwork, NetworkId, Rarity, WalletInput } from '@/contracts'

/** Registro de NFT como guardado no "banco" dos mocks. */
export interface NftRecord {
  id: string
  name: string
  tokenId: string
  collection: { id: string; name: string }
  network: ListingNetwork
  rarity: Rarity
  summary: string
  description: string
  creator: string
  series: string
  royaltyPercent: number
  contractAddress: string
  rating: { average: number; count: number }
  /** Prefixo dos arquivos de arte em /public/nfts (ex.: "/nfts/emerald"). */
  art: string
  attributes: string[]
  editions: Edition[]
  /** Preço anterior da edição mais barata, quando em oferta. */
  compareAtPriceEth: string | null
  featured: boolean
  trending: boolean
  createdAt: string
  version: number
}

export interface UserRecord {
  id: string
  name: string
  username: string
  email: string
  ensName: string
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

/** "Coleções" do catálogo, na ordem do layout. */
export const COLLECTIONS = [
  { id: 'arte-digital', name: 'Arte digital' },
  { id: 'fotografia', name: 'Fotografia' },
  { id: 'musica', name: 'Música' },
  { id: 'arte-3d', name: 'Arte 3D' },
  { id: 'colecionaveis', name: 'Colecionáveis' },
  { id: 'generativa', name: 'Generativa' },
  { id: 'jogos', name: 'Jogos' },
  { id: 'assinaturas', name: 'Assinaturas' },
  { id: 'utilidade', name: 'Utilidade' },
] as const

/**
 * As quatro artes do Figma. Cada uma é usada por 9 NFTs, e cada NFT tem um nome
 * próprio: dois cards com a mesma arte nunca compartilham o nome.
 */
const CHARACTERS = [
  {
    art: '/nfts/emerald',
    names: ['Emerald Ape', 'Jade Regent', 'Varsity Ape', 'Verdant Duke', 'Malachite Ace', 'Clover Captain', 'Forest Scholar', 'Mint Maverick', 'Olive Prefect'],
    traits: ['Óculos', 'Esmeralda'],
  },
  {
    art: '/nfts/sage',
    names: ['Sage Nomad', 'Violet Nomad', 'Cosmic Bloom', 'Lilac Drifter', 'Moss Wanderer', 'Plum Pilgrim', 'Dusk Voyager', 'Iris Rambler', 'Fern Hermit'],
    traits: ['Chapéu', 'Moletom'],
  },
  {
    art: '/nfts/baron',
    names: ['Neon Vessel', 'Ivory Baron', 'Midnight Baron', 'Onyx Consul', 'Shadow Envoy', 'Velvet Regent', 'Obsidian Earl', 'Noir Marquis', 'Raven Count'],
    traits: ['Brinco', 'Gola alta'],
  },
  {
    art: '/nfts/golden',
    names: ['Golden Beat', 'Golden Signal', 'Amber Echo', 'Honey Tempo', 'Saffron Pulse', 'Sunset Riff', 'Topaz Chorus', 'Marigold Groove', 'Copper Tune'],
    traits: ['Fones', 'Jaqueta'],
  },
] as const

const NETWORKS: ListingNetwork[] = ['ethereum', 'polygon', 'solana']
const NETWORK_NAME: Record<ListingNetwork, string> = { ethereum: 'Ethereum', polygon: 'Polygon', solana: 'Solana' }
const CREATORS = ['Nova Sato', 'Lia Okoro', 'Téo Marin', 'Ravi Costa']
const RARITY_TRAIT: Record<Rarity, string> = { common: 'Comum', rare: 'Raro', epic: 'Épico', legendary: 'Lendário' }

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
export const NFT_COUNT = 36

export function seedNfts(): NftRecord[] {
  return Array.from({ length: NFT_COUNT }, (_, index) => {
    const position = index + 1
    const number = String(position).padStart(3, '0')
    const character = CHARACTERS[index % CHARACTERS.length] ?? CHARACTERS[0]
    const baseName = character.names[Math.floor(index / CHARACTERS.length) % character.names.length] ?? character.names[0]
    const rarity = rarityFor(position)
    const prices = BASE_PRICE_MILLI[rarity]
    const baseMilli = prices[index % prices.length] ?? 100
    const collection = COLLECTIONS[index % COLLECTIONS.length] ?? COLLECTIONS[0]
    // O deslocamento evita que rede e coleção fiquem sempre correlacionadas.
    const network = NETWORKS[(index + Math.floor(index / COLLECTIONS.length)) % NETWORKS.length] ?? 'ethereum'
    const creator = CREATORS[index % CREATORS.length] ?? 'Nova Sato'
    const soldOut = position === 7

    // Edições do layout: quanto mais rara a tiragem, maior o preço e menor o estoque.
    const editions: Edition[] = [
      {
        id: 'standard',
        name: 'Aberta',
        priceEth: milliToEth(baseMilli),
        stock: soldOut ? 0 : 6 + (index % 5),
        maxPerOrder: 5,
        available: !soldOut,
      },
      {
        id: 'gold',
        name: '1/50',
        priceEth: milliToEth(Math.round(baseMilli * 2.5)),
        stock: soldOut || position === 12 ? 0 : 3,
        maxPerOrder: 2,
        available: !(soldOut || position === 12),
      },
    ]
    if (rarity === 'epic' || rarity === 'legendary') {
      editions.push({ id: 'rare', name: '1/10', priceEth: milliToEth(baseMilli * 6), stock: 1, maxPerOrder: 1, available: true })
    }
    if (rarity === 'legendary') {
      editions.push({ id: 'unique', name: '1/1', priceEth: milliToEth(baseMilli * 20), stock: 1, maxPerOrder: 1, available: true })
    }

    const name = `${baseName} #${number}`
    return {
      id: `ape-${String(position).padStart(2, '0')}`,
      name,
      tokenId: `#${String(position).padStart(4, '0')}`,
      collection: { ...collection },
      network,
      rarity,
      summary: `Um colecionável digital finalizado à mão da coleção Kurio Editions, verificado na ${NETWORK_NAME[network]}, com arte desbloqueável e acesso para colecionadores.`,
      description:
        `${name} é uma obra digital finalizada à mão da coleção Kurio Editions. Cada atributo fica armazenado nos metadados do token e ` +
        `verificado na ${NETWORK_NAME[network]}. A obra explora identidade, movimento e luz em um mundo digital sem fronteiras.`,
      creator,
      series: 'Kurio Apes',
      royaltyPercent: 5,
      contractAddress: `0x7A42${number}19E8`,
      rating: { average: 4 + ((index * 3) % 10) / 10, count: 7 + ((index * 5) % 23) },
      art: character.art,
      attributes: [...character.traits, RARITY_TRAIT[rarity]],
      editions,
      compareAtPriceEth: position % 5 === 3 ? milliToEth(Math.round(baseMilli * 1.15)) : null,
      featured: position <= 6,
      trending: position % 3 === 1,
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
    username: 'ana.souza',
    email: 'ana@jungle.test',
    ensName: 'ana',
    password: 'Senha@123',
    favorites: ['ape-02', 'ape-05', 'ape-09'],
    wallets: [
      { slot: 'primary', label: 'Principal', address: '0xA91F00000000000000000000000000000000E82C', network: 'ethereum', provider: 'metamask', ens: '' },
      { slot: 'secondary', label: 'Reserva', address: '0xA11ce00000000000000000000000000000000002', network: 'polygon', provider: 'walletconnect', ens: 'nova-kurio' },
    ],
  },
  {
    id: 'user-bruno',
    name: 'Bruno Lima',
    username: 'bruno.lima',
    email: 'bruno@jungle.test',
    ensName: '',
    password: 'Senha@456',
    favorites: ['ape-01'],
    wallets: [
      { slot: 'primary', label: 'Ledger', address: '0xB0b0000000000000000000000000000000000001', network: 'arbitrum', provider: 'coinbase', ens: '' },
    ],
  },
] as const satisfies readonly {
  id: string
  name: string
  username: string
  email: string
  ensName: string
  password: string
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

export const DEFAULT_COLLECTOR: Collector = { displayName: '', username: '', email: '', referralCode: '', notes: '' }
