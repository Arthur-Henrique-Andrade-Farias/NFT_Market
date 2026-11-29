import { addToCart, expect, goToReview, login, orderCount, setScenario, test, USERS } from '../support/app'

test.describe('Falhas de pagamento e idempotência', () => {
  test.describe('cenário: pagamento recusado', () => {
    test.use({ scenario: 'payment-declined' })
    test('pedido recusado não mostra confirmação e preserva o carrinho', async ({ page }) => {
      await login(page, USERS.ana)
      await addToCart(page, 'ape-03', { quantity: 2 })
      await goToReview(page)
      await page.getByRole('button', { name: 'Confirmar compra' }).click()

      await expect(page.getByTestId('order-title')).toHaveText('Pagamento recusado')
      await expect(page.getByTestId('order-status')).toHaveAttribute('data-status', 'declined')
      await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toHaveCount(0)
      await expect(page.getByTestId('tx-hash')).toHaveCount(0)

      // Itens preservados; estado terminal permanece após refresh.
      await expect(page.getByTestId('cart-count')).toHaveText('2')
      await page.reload()
      await expect(page.getByTestId('order-title')).toHaveText('Pagamento recusado')
      await page.getByRole('link', { name: 'Voltar ao carrinho' }).click()
      await expect(page.getByTestId('cart-item')).toHaveCount(1)
    })
  })

  test('cliques repetidos criam um único pedido', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03')
    await goToReview(page)
    const confirm = page.getByRole('button', { name: /Confirmar compra|Confirmando/ })
    await confirm.dblclick()
    await confirm.click({ force: true, timeout: 1000 }).catch(() => undefined)
    await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
    expect(await orderCount(page)).toBe(1)
    await page.goto('/orders')
    await expect(page.getByTestId('order-row')).toHaveCount(1)
  })

  test.describe('cenário: timeout após criar o pedido', () => {
    test.use({ scenario: 'order-timeout' })
    test('o reenvio com a mesma chave recupera o mesmo pedido', async ({ page }) => {
      await login(page, USERS.ana)
      await addToCart(page, 'ape-03')
      await goToReview(page)

      const keys: string[] = []
      page.on('request', (request) => {
        if (request.method() === 'POST' && request.url().endsWith('/api/orders')) {
          keys.push(request.headers()['idempotency-key'] ?? '')
        }
      })
      await page.getByRole('button', { name: 'Confirmar compra' }).click()
      await expect(page.getByRole('button', { name: 'Confirmando…' })).toBeDisabled()

      // 1ª tentativa estoura o timeout (3 s); a 2ª, com a mesma chave, devolve o pedido já criado.
      await expect(page.getByTestId('order-view')).toHaveAttribute('data-order-id', 'JG-1001', { timeout: 15_000 })
      await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
      expect(keys).toHaveLength(2)
      expect(keys[0]).toBeTruthy()
      expect(keys[1]).toBe(keys[0])
      expect(await orderCount(page)).toBe(1)
    })
  })

  test.describe('cenário: falha de rede ao confirmar', () => {
    test('erro preserva os itens e a nova tentativa conclui sem duplicar', async ({ page }) => {
      await login(page, USERS.ana)
      await addToCart(page, 'ape-03')
      await goToReview(page)
      await setScenario(page, 'offline')
      await page.getByRole('button', { name: 'Confirmar compra' }).click()
      await expect(page.getByTestId('order-error')).toContainText('Sem conexão com o servidor')
      await expect(page.getByTestId('checkout-item')).toHaveCount(1)
      expect(await orderCount(page)).toBe(0)

      await setScenario(page, 'instant')
      await page.getByRole('button', { name: 'Tentar novamente' }).click()
      await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
      expect(await orderCount(page)).toBe(1)
    })
  })

  test.describe('cenário: carteira recusa a conexão', () => {
    test.use({ scenario: 'wallet-rejected' })
    test('recusa é informada e a conexão funciona ao tentar de novo', async ({ page }) => {
      await login(page, USERS.ana)
      await addToCart(page, 'ape-02')
      await page.goto('/checkout')
      await page.getByRole('button', { name: 'Conectar carteira' }).click()
      await expect(page.getByText('A conexão foi recusada na carteira.')).toBeVisible()
      await expect(page.getByTestId('wallet-status')).toContainText('Carteira desconectada')

      await setScenario(page, 'instant')
      await page.getByRole('button', { name: 'Conectar carteira' }).click()
      await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada')
    })
  })
})
