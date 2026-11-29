import type { Collector, NetworkId, Order, RealtimeEvent } from '@/contracts'
import { NETWORK_FEES, SEED_USERS, seedNfts, type NftRecord, type UserRecord, type WalletRecord } from './fixtures/seed'
import { DEFAULT_SCENARIO, resolveScenario, type FailureTarget, type Scenario } from './scenarios'

/**
 * "Banco" em memória dos mocks, persistido em localStorage para sobreviver a
 * refresh. `resetDb()` restaura integralmente o cenário conhecido (seed).
 */
export interface OrderRecord extends Order {
  settleAt: number | null
  outcome: 'confirm' | 'decline'
}

export interface DbState {
  seededAt: number
  users: UserRecord[]
  sessions: Record<string, { userId: string; expiresAt: number }>
  nfts: NftRecord[]
  favorites: Record<string, string[]>
  carts: Record<string, { items: { nftId: string; editionId: string; quantity: number }[]; couponCode: string | null; updatedAt: number }>
  wallets: WalletRecord[]
  orders: OrderRecord[]
  idempotency: Record<string, { userId: string; bodyHash: string; orderId: string }>
  collectors: Record<string, Collector>
  networkFees: Record<NetworkId, string>
  events: RealtimeEvent[]
  counters: { event: number; order: number; id: number; latencyCall: number }
  failureCounts: Partial<Record<FailureTarget, number>>
  flags: { driftApplied: boolean; orderTimeoutsUsed: number }
}

const DB_KEY = 'jm:mock-db:v3'
const SCENARIO_KEY = 'jm:mock-scenario'

let state: DbState | null = null
let scenario: Scenario = resolveScenario(DEFAULT_SCENARIO)

type EventListener = (event: RealtimeEvent) => void
const eventListeners = new Set<EventListener>()
type ScenarioListener = (scenario: Scenario) => void
const scenarioListeners = new Set<ScenarioListener>()

export async function hashPassword(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function buildSeed(): Promise<DbState> {
  const now = Date.now()
  const users: UserRecord[] = []
  const wallets: WalletRecord[] = []
  const favorites: Record<string, string[]> = {}
  for (const seed of SEED_USERS) {
    const passwordSalt = `salt-${seed.id}`
    users.push({
      id: seed.id,
      name: seed.name,
      email: seed.email,
      username: seed.username,
      ensName: seed.ensName,
      avatarUrl: null,
      createdAt: new Date('2026-01-15T10:00:00.000Z').toISOString(),
      passwordSalt,
      passwordHash: await hashPassword(seed.password, passwordSalt),
    })
    favorites[seed.id] = [...seed.favorites]
    seed.wallets.forEach((wallet, index) => {
      wallets.push({
        ...wallet,
        id: `wallet-${seed.id}-${index + 1}`,
        userId: seed.id,
        connection: { status: 'disconnected', network: null },
        updatedAt: new Date('2026-01-15T10:00:00.000Z').toISOString(),
      })
    })
  }
  return {
    seededAt: now,
    users,
    sessions: {},
    nfts: seedNfts(),
    favorites,
    carts: {},
    wallets,
    orders: [],
    idempotency: {},
    collectors: {},
    networkFees: { ...NETWORK_FEES },
    events: [],
    counters: { event: 0, order: 1000, id: 0, latencyCall: 0 },
    failureCounts: {},
    flags: { driftApplied: false, orderTimeoutsUsed: 0 },
  }
}

/** Carrega o estado persistido ou cria o seed. Chamado antes de iniciar o worker. */
export async function initDb(): Promise<void> {
  // `?scenario=nome` seleciona o cenário e reseta os dados.
  const url = new URL(window.location.href)
  const requested = url.searchParams.get('scenario')
  if (requested) {
    url.searchParams.delete('scenario')
    window.history.replaceState(window.history.state, '', url)
    localStorage.setItem(SCENARIO_KEY, requested)
    localStorage.removeItem(DB_KEY)
  }
  scenario = resolveScenario(localStorage.getItem(SCENARIO_KEY))
  const stored = localStorage.getItem(DB_KEY)
  if (stored) {
    try {
      state = JSON.parse(stored) as DbState
      return
    } catch {
      localStorage.removeItem(DB_KEY)
    }
  }
  state = await buildSeed()
  commit()
}

export function db(): DbState {
  if (!state) throw new Error('Mock DB não inicializado')
  return state
}

/** Persiste o estado atual. Deve ser chamado após toda mutação. */
export function commit(): void {
  if (state) localStorage.setItem(DB_KEY, JSON.stringify(state))
}

export async function resetDb(scenarioName?: string): Promise<void> {
  if (scenarioName !== undefined) setScenario(resolveScenario(scenarioName))
  state = await buildSeed()
  commit()
}

export function getScenario(): Scenario {
  return scenario
}

export function setScenario(next: Scenario): void {
  scenario = next
  localStorage.setItem(SCENARIO_KEY, next.name)
  scenarioListeners.forEach((listener) => listener(next))
}

/** Altera chaves do cenário em memória (não muda o preset persistido). */
export function patchScenario(patch: Partial<Scenario>): void {
  scenario = { ...scenario, ...patch }
  scenarioListeners.forEach((listener) => listener(scenario))
}

export function onScenarioChange(listener: ScenarioListener): () => void {
  scenarioListeners.add(listener)
  return () => scenarioListeners.delete(listener)
}

export function nextId(prefix: string): string {
  const current = db()
  current.counters.id += 1
  return `${prefix}-${current.counters.id.toString(36)}${current.seededAt.toString(36).slice(-4)}`
}

/** Registra e publica um evento para o servidor Socket.IO simulado. */
export function publishEvent(event: RealtimeEvent): void {
  const current = db()
  current.events = [...current.events.slice(-49), event]
  eventListeners.forEach((listener) => listener(event))
}

/** Publica um evento arbitrário sem registrá-lo (duplicatas/antigos em testes). */
export function publishRawEvent(event: RealtimeEvent): void {
  eventListeners.forEach((listener) => listener(event))
}

export function onEvent(listener: EventListener): () => void {
  eventListeners.add(listener)
  return () => eventListeners.delete(listener)
}

export function nextEventId(): string {
  const current = db()
  current.counters.event += 1
  return `evt-${current.seededAt.toString(36)}-${current.counters.event}`
}
