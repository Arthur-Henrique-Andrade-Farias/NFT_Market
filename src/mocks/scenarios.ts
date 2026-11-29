/**
 * Cenários de simulação. Um cenário é um conjunto de chaves que os handlers
 * consultam a cada requisição — não há lógica de cenário fora de `src/mocks`.
 */
export type FailureTarget =
  | 'nfts.list'
  | 'nfts.detail'
  | 'favorites.mutate'
  | 'cart.read'
  | 'cart.mutate'
  | 'quotes.create'
  | 'orders.create'
  | 'orders.read'
  | 'profile.mutate'

export interface Scenario {
  name: string
  label: string
  description: string
  /** Latência: fixa, variável (PRNG com seed) ou decrescente (respostas fora de ordem). */
  latency: { mode: 'none' | 'fixed' | 'variable' | 'reverse'; minMs: number; maxMs: number }
  /** Todas as requisições REST falham como erro de rede. */
  offline: boolean
  /** Falhas HTTP por recurso. `times: null` = sempre; número = só as N primeiras. */
  failures: Partial<Record<FailureTarget, { status: number; times: number | null }>>
  emptyCatalog: boolean
  /** Duração da sessão criada no login. */
  sessionTtlMs: number
  orderOutcome: 'confirm' | 'decline'
  /** Tempo até o pedido pendente ser liquidado. `null` = só manualmente. */
  orderSettleMs: number | null
  /** Quantas criações de pedido ficam sem resposta (timeout) depois de gravar o pedido. */
  orderCreateTimeouts: number
  walletReject: boolean
  /** O servidor Socket.IO recusa conexões. */
  socketOffline: boolean
  /** Mudança automática no primeiro item do carrinho logo após a cotação do checkout. */
  checkoutDrift: 'none' | 'price' | 'soldout'
}

const base: Scenario = {
  name: 'default',
  label: 'Padrão (sucesso)',
  description: 'Latência curta e fixa, tudo funciona, pagamento confirmado.',
  latency: { mode: 'fixed', minMs: 120, maxMs: 120 },
  offline: false,
  failures: {},
  emptyCatalog: false,
  sessionTtlMs: 8 * 60 * 60 * 1000,
  orderOutcome: 'confirm',
  orderSettleMs: 1500,
  orderCreateTimeouts: 0,
  walletReject: false,
  socketOffline: false,
  checkoutDrift: 'none',
}

function preset(name: string, label: string, description: string, patch: Partial<Scenario>): Scenario {
  return { ...base, ...patch, name, label, description }
}

export const SCENARIOS: Record<string, Scenario> = {
  default: base,
  instant: preset('instant', 'Instantâneo', 'Sem latência. Usado em regressão visual e Lighthouse.', {
    latency: { mode: 'none', minMs: 0, maxMs: 0 },
  }),
  slow: preset('slow', 'Rede lenta', 'Latência fixa de 2,5 s: evidencia skeletons.', {
    latency: { mode: 'fixed', minMs: 2500, maxMs: 2500 },
  }),
  'variable-latency': preset('variable-latency', 'Latência variável', 'Entre 150 ms e 1,8 s, sequência determinística.', {
    latency: { mode: 'variable', minMs: 150, maxMs: 1800 },
  }),
  'out-of-order': preset('out-of-order', 'Respostas fora de ordem', 'Cada requisição é mais rápida que a anterior.', {
    latency: { mode: 'reverse', minMs: 100, maxMs: 2400 },
  }),
  offline: preset('offline', 'Sem conexão', 'Toda chamada REST falha como erro de rede; o socket também cai.', {
    offline: true,
    socketOffline: true,
  }),
  'catalog-error': preset('catalog-error', 'Catálogo com erro 500', 'A listagem falha sempre com HTTP 500.', {
    failures: { 'nfts.list': { status: 500, times: null } },
  }),
  'transient-error': preset('transient-error', 'Falha transitória', 'Listagem e detalhe falham 2 vezes (503) e depois respondem.', {
    failures: { 'nfts.list': { status: 503, times: 2 }, 'nfts.detail': { status: 503, times: 2 } },
  }),
  empty: preset('empty', 'Catálogo vazio', 'A listagem responde com sucesso e nenhum item.', { emptyCatalog: true }),
  'session-expired': preset('session-expired', 'Sessão curta', 'A sessão expira 20 s após o login.', {
    sessionTtlMs: 20_000,
  }),
  'favorites-error': preset('favorites-error', 'Falha ao favoritar', 'A mutation de favoritos falha (500): exercita o rollback otimista.', {
    failures: { 'favorites.mutate': { status: 500, times: null } },
  }),
  'payment-declined': preset('payment-declined', 'Pagamento recusado', 'O pedido é criado e depois recusado.', {
    orderOutcome: 'decline',
  }),
  'order-timeout': preset('order-timeout', 'Timeout ao criar pedido', 'O pedido é gravado, mas a primeira resposta nunca chega.', {
    orderCreateTimeouts: 1,
  }),
  'manual-settlement': preset('manual-settlement', 'Liquidação manual', 'O pedido fica pendente até ser liquidado pelo Mock Lab.', {
    orderSettleMs: null,
  }),
  'price-change': preset('price-change', 'Preço muda no checkout', 'O primeiro item fica 10% mais caro 2 s após a cotação.', {
    checkoutDrift: 'price',
  }),
  'sold-out': preset('sold-out', 'Edição esgota no checkout', 'O primeiro item esgota 2 s após a cotação.', {
    checkoutDrift: 'soldout',
  }),
  'wallet-rejected': preset('wallet-rejected', 'Carteira recusa conexão', 'A simulação de conexão da carteira é recusada.', {
    walletReject: true,
  }),
  'socket-offline': preset('socket-offline', 'Socket indisponível', 'REST funciona, mas o Socket.IO não conecta.', {
    socketOffline: true,
  }),
}

export const DEFAULT_SCENARIO = 'default'

export function resolveScenario(name: string | null | undefined): Scenario {
  return structuredClone(SCENARIOS[name ?? ''] ?? base)
}
