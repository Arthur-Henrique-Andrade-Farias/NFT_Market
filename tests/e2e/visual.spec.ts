import { addToCart, expect, login, test, USERS } from '../support/app'

/**
 * Regressão visual com dados estáveis: cenário `instant`, seed determinístico,
 * animações desligadas e fontes carregadas. Baselines versionadas em
 * tests/e2e/__screenshots__/<projeto>/.
 */
async function stable(page: import('@playwright/test').Page) {
  await page.evaluate(() => document.fonts.ready)
  // Percorre a página para disparar as imagens com loading="lazy" e volta ao topo.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    window.scrollTo(0, 0)
  })
  // Só imagens renderizadas: as de blocos ocultos neste viewport (loading="lazy") nunca carregam.
  await page.waitForFunction(() => Array.from(document.images).every((image) => image.offsetParent === null || image.complete))
  await expect(page.locator('.skeleton')).toHaveCount(0)
}

const options = (page: import('@playwright/test').Page) => ({
  fullPage: true,
  // O indicador de conexão e os toasts não fazem parte do layout avaliado.
  mask: [page.getByTestId('realtime-status')],
  stylePath: undefined,
})

test.describe('Regressão visual', () => {
  test('início', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('catalog-grid').getByTestId('nft-card')).toHaveCount(9)
    await stable(page)
    await expect(page).toHaveScreenshot('inicio.png', options(page))
  })

  test('detalhe do NFT', async ({ page }) => {
    await page.goto('/nft/ape-03')
    await expect(page.getByRole('heading', { level: 1, name: 'Neon Vessel #003' })).toBeVisible()
    await stable(page)
    await expect(page).toHaveScreenshot('detalhe.png', options(page))
  })

  test('carrinho', async ({ page }) => {
    await addToCart(page, 'ape-03', { quantity: 2 })
    await addToCart(page, 'ape-09')
    await page.goto('/cart')
    await expect(page.getByTestId('cart-item')).toHaveCount(2)
    await page.getByLabel('Código promocional').fill('APE10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByTestId('coupon-applied')).toBeVisible()
    await stable(page)
    await expect(page).toHaveScreenshot('carrinho.png', options(page))
  })

  test('pagamento', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03', { quantity: 2 })
    await page.goto('/checkout')
    await expect(page.getByTestId('summary-total')).toBeVisible()
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 10_000 })
    await stable(page)
    await expect(page).toHaveScreenshot('pagamento.png', options(page))
  })
})
