import { expect, test as base, type Locator, type Page } from '@playwright/test'

export const USERS = {
  ana: { name: 'Ana Souza', email: 'ana@jungle.test', password: 'Senha@123' },
  bruno: { name: 'Bruno Lima', email: 'bruno@jungle.test', password: 'Senha@456' },
} as const

type Options = {
  /** Cenário de mocks ativo quando a página carrega pela primeira vez. */
  scenario: string
}

/**
 * Cada teste recebe um contexto de navegador novo (localStorage vazio), logo
 * os mocks sempre partem do seed. O cenário é gravado antes do app iniciar.
 */
export const test = base.extend<Options>({
  scenario: ['instant', { option: true }],
  page: async ({ page, scenario }, use) => {
    await page.addInitScript((name) => {
      if (!localStorage.getItem('jm:mock-scenario')) localStorage.setItem('jm:mock-scenario', name)
    }, scenario)
    await use(page)
  },
})

export { expect }

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768

/** Chama os endpoints de controle da simulação — sempre pela rede, via handlers MSW. */
export async function mock<T = unknown>(page: Page, method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: unknown): Promise<T> {
  return page.evaluate(
    async ([m, p, b]) => {
      const response = await fetch(`/api/__mock${p}`, {
        method: m as string,
        headers: { 'Content-Type': 'application/json' },
        body: b === undefined ? undefined : JSON.stringify(b),
      })
      if (!response.ok) throw new Error(`mock ${m} ${p} -> ${response.status}`)
      return response.json()
    },
    [method, path, body] as const,
  ) as Promise<T>
}

export const setScenario = (page: Page, name: string) => mock(page, 'PUT', '/scenario', { name })
export const patchScenario = (page: Page, patch: Record<string, unknown>) => mock(page, 'PUT', '/scenario', { patch })
export const patchEdition = (page: Page, nftId: string, editionId: string, patch: Record<string, unknown>) =>
  mock(page, 'PATCH', `/nfts/${nftId}/editions/${editionId}`, patch)

export async function expectRealtimeConnected(page: Page) {
  await expect(page.getByTestId('realtime-status')).toHaveAttribute('data-status', 'connected')
}

export async function login(page: Page, user: { email: string; password: string; name: string }, redirect = '/') {
  await page.goto(`/login?redirect=${encodeURIComponent(redirect)}`)
  await page.getByLabel('E-mail').fill(user.email)
  await page.getByLabel('Senha').fill(user.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expectSignedIn(page, user.name)
}

/**
 * Confirma que há sessão. No desktop o cabeçalho mostra a conta em toda tela;
 * no mobile (sem cabeçalho global) a conta só aparece nas telas com barra de
 * atalhos, então a verificação usa a sessão persistida.
 */
export async function expectSignedIn(page: Page, name: string) {
  if (!isMobile(page)) {
    await expect(page.getByRole('link', { name: `Minha conta: ${name}` })).toBeVisible()
    return
  }
  await expect(page).not.toHaveURL(/\/(login|signup)/)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('jm:session-token') !== null)).toBe(true)
}

export async function logout(page: Page) {
  if (isMobile(page)) {
    // No mobile não há cabeçalho global: sair fica no menu "Meu perfil".
    await page.goto('/account/profile')
    await page.getByRole('button', { name: 'Sair da conta' }).click()
  } else {
    await page.getByRole('button', { name: 'Sair', exact: true }).click()
  }
  // Botão (desktop) ou link (mobile) "Entrar" do cabeçalho.
  await expect(page.getByTestId('auth-entry').filter({ visible: true })).toHaveCount(1)
}

/** Abre o detalhe de um NFT e adiciona a edição atual ao carrinho. */
export async function addToCart(page: Page, nftId: string, options: { edition?: string; quantity?: number } = {}) {
  await page.goto(`/nft/${nftId}${options.edition ? `?edition=${options.edition}` : ''}`)
  const add = page.getByRole('button', { name: 'Adicionar ao carrinho' })
  await expect(add).toBeEnabled()
  for (let index = 1; index < (options.quantity ?? 1); index++) {
    await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  }
  // O contador só é confiável depois de o carrinho atual ter sido carregado.
  await page.waitForLoadState('networkidle')
  const badge = page.getByTestId('cart-count')
  const before = (await badge.count()) > 0 ? Number(await badge.textContent()) : 0
  await add.click()
  await expect(page.getByTestId('cart-count')).toHaveText(String(before + (options.quantity ?? 1)))
}

/** Painel de filtros: lateral no desktop, drawer no mobile. */
export async function openFilters(page: Page): Promise<Locator> {
  if (!isMobile(page)) return page.getByRole('complementary', { name: 'Filtros' })
  await page.getByRole('button', { name: 'Filtros', exact: true }).click()
  return page.getByRole('dialog', { name: 'Filtros' })
}

export async function closeFilters(page: Page) {
  if (isMobile(page)) {
    await page.getByRole('button', { name: 'Ver resultados' }).click()
    await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeHidden()
  }
}

/** Preenche o checkout e chega à etapa de revisão. */
export async function goToReview(page: Page) {
  await page.goto('/checkout')
  await expect(page.getByRole('heading', { level: 1, name: 'Pagamento' })).toBeVisible()
  // A conexão simulada fica registrada na API: só conecta se ainda não estiver conectada.
  const status = page.getByTestId('wallet-status')
  await expect(status).toBeVisible()
  if (!(await status.textContent())?.includes('Carteira conectada')) {
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
  }
  await expect(status).toContainText('Carteira conectada')
  await expect(page.getByTestId('summary-total')).toBeVisible()
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await expect(page.getByRole('heading', { name: 'Revisão do pedido' })).toBeVisible()
}

export async function orderCount(page: Page): Promise<number> {
  const state = await mock<{ orders: unknown[] }>(page, 'GET', '/state')
  return state.orders.length
}

export const toasts = (page: Page) => page.locator('[data-sonner-toast]')
