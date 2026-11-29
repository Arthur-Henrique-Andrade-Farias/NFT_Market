import { addToCart, expect, setScenario, test } from '../support/app'

test.describe('Carregamento, falha e recuperação', () => {
  test.describe('cenário: rede lenta', () => {
    test.use({ scenario: 'slow' })

    test('skeletons no catálogo, no detalhe e no resumo do carrinho', async ({ page }) => {
      // Relógio controlado: a latência de 2,5 s é "pulada" sem espera real.
      await page.clock.install()

      await page.goto('/')
      await expect(page.getByLabel('Carregando catálogo').getByTestId('nft-card-skeleton')).toHaveCount(9)
      await expect(page.getByTestId('catalog-grid')).toHaveCount(0)
      // O shimmer respeita prefers-reduced-motion (o projeto de teste usa "reduce").
      const animation = await page.getByTestId('nft-card-skeleton').first().locator('.skeleton').first().evaluate((element) => getComputedStyle(element).animationName)
      expect(animation).toBe('none')
      await page.clock.fastForward(3000)
      await expect(page.getByTestId('catalog-grid').getByTestId('nft-card')).toHaveCount(9)

      await page.goto('/nft/ape-03')
      await expect(page.getByTestId('detail-skeleton')).toBeVisible()
      await page.clock.fastForward(3000)
      await expect(page.getByRole('heading', { level: 1, name: 'Neon Vessel #003' })).toBeVisible()

      await page.goto('/cart')
      await expect(page.getByTestId('summary-skeleton')).toBeVisible()
      await page.clock.fastForward(3000)
      await expect(page.getByRole('heading', { name: 'Seu carrinho está vazio' })).toBeVisible()
    })

    test('skeleton anima quando o usuário não pede movimento reduzido', async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: 'no-preference' })
      const page = await context.newPage()
      await page.addInitScript(() => localStorage.setItem('jm:mock-scenario', 'slow'))
      await page.goto('/')
      const skeleton = page.getByTestId('nft-card-skeleton').first().locator('.skeleton').first()
      await expect(skeleton).toBeVisible()
      expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe('shimmer')
      await context.close()
    })
  })

  test.describe('cenário: falha transitória', () => {
    test.use({ scenario: 'transient-error' })
    test('retries com backoff recuperam sozinhos de erros 503', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByTestId('catalog-grid').getByTestId('nft-card')).toHaveCount(9, { timeout: 15_000 })
    })
  })

  test.describe('cenário: sem conexão', () => {
    test('feedback de falha e recuperação após nova tentativa', async ({ page }) => {
      await addToCart(page, 'ape-03')
      await setScenario(page, 'offline')
      await page.goto('/cart')
      await expect(page.getByRole('heading', { name: 'Não foi possível carregar o carrinho' })).toBeVisible({ timeout: 15_000 })
      await expect(page.getByText('Sem conexão com o servidor. Verifique sua rede e tente novamente.')).toBeVisible()

      await setScenario(page, 'instant')
      await page.getByRole('button', { name: 'Tentar novamente' }).click()
      await expect(page.getByTestId('cart-item')).toHaveCount(1)
      await expect(page.getByTestId('summary-total')).toHaveText('0,8942 ETH')
    })

    test('falha de mutation no carrinho mantém o estado e informa o usuário', async ({ page }) => {
      await addToCart(page, 'ape-03')
      await page.goto('/cart')
      await expect(page.getByTestId('cart-item')).toHaveCount(1)
      await setScenario(page, 'offline')
      await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
      await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Sem conexão com o servidor' })).toBeVisible()
      await expect(page.getByTestId('quantity')).toHaveText('1')

      await setScenario(page, 'instant')
      await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
      await expect(page.getByTestId('quantity')).toHaveText('2')
    })
  })

  test('seleção de cenário pela URL reseta os dados para o seed', async ({ page }) => {
    await addToCart(page, 'ape-03')
    await page.goto('/?scenario=empty')
    await expect(page.getByRole('heading', { name: 'Nenhum NFT encontrado' })).toBeVisible()
    await expect(page).not.toHaveURL(/scenario=/)
    await page.goto('/?scenario=instant')
    await expect(page.getByTestId('catalog-grid').getByTestId('nft-card')).toHaveCount(9)
  })
})
