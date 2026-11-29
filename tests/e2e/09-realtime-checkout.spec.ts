import { addToCart, expect, expectRealtimeConnected, goToReview, login, mock, orderCount, patchEdition, patchScenario, test, toasts, USERS } from '../support/app'

test.describe('Tempo real: preço e disponibilidade (nft.updated)', () => {
  test('catálogo e detalhe refletem o evento sem recarregar', async ({ page }) => {
    await page.goto('/')
    await expectRealtimeConnected(page)
    const card = page.getByTestId('catalog-grid').locator('[data-nft-id="ape-03"]')
    await expect(card.getByTestId('nft-price')).toContainText('0,89 ETH')
    await patchEdition(page, 'ape-03', 'standard', { priceEth: '0.5' })
    await expect(card.getByTestId('nft-price')).toContainText('0,50 ETH')

    await card.getByRole('link', { name: 'Neon Vessel #003', exact: true }).click()
    await expect(page.getByTestId('detail-price')).toHaveText('0,50 ETH')
    await expectRealtimeConnected(page)
    await patchEdition(page, 'ape-03', 'standard', { priceEth: '0.75', stock: 2 })
    await expect(page.getByTestId('detail-price')).toHaveText('0,75 ETH')
    await expect(page.getByTestId('edition-standard-info')).toHaveText('0,75 ETH · 2 disponíveis')
    await patchEdition(page, 'ape-03', 'standard', { stock: 0 })
    await expect(page.getByRole('radio', { name: 'Aberta — esgotada' })).toBeDisabled()
  })

  test('carrinho aberto informa a alteração e atualiza o resumo', async ({ page }) => {
    await addToCart(page, 'ape-03', { quantity: 2 })
    await page.goto('/cart')
    await expectRealtimeConnected(page)
    await expect(page.getByTestId('summary-subtotal')).toHaveText('1,78 ETH')

    await patchEdition(page, 'ape-03', 'standard', { priceEth: '1' })
    const message = 'O preço de Neon Vessel #003 (Aberta) mudou para 1,00 ETH.'
    await expect(toasts(page).filter({ hasText: message })).toBeVisible()
    await expect(page.getByTestId('live-region')).toContainText(message)
    await expect(page.getByTestId('cart-unit-price')).toHaveText('1,00 ETH')
    await expect(page.getByTestId('summary-subtotal')).toHaveText('2,00 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('2,0042 ETH')

    // Disponibilidade: fica indisponível e o checkout é bloqueado.
    await patchEdition(page, 'ape-03', 'standard', { stock: 0 })
    await expect(toasts(page).filter({ hasText: 'Neon Vessel #003 (Aberta) ficou indisponível.' })).toBeVisible()
    await expect(page.getByTestId('cart-item')).toContainText('Indisponível')
    await expect(page.getByRole('button', { name: 'Conectar e finalizar' })).toBeDisabled()
  })

  test('checkout impede confirmar com cotação desatualizada e exige nova confirmação', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03', { quantity: 2 })
    await goToReview(page)
    await expectRealtimeConnected(page)
    await expect(page.getByTestId('summary-total')).toHaveText('1,7842 ETH')

    await patchEdition(page, 'ape-03', 'standard', { priceEth: '1' })
    await expect(page.getByTestId('quote-changed')).toBeVisible()
    await expect(page.getByText('Total anterior: 1,7842 ETH · Novo total: 2,0042 ETH')).toBeVisible()
    await expect(page.getByTestId('summary-total')).toHaveText('2,0042 ETH')
    // Sem botão de confirmar enquanto o usuário não aceitar os novos valores.
    await expect(page.getByRole('button', { name: 'Confirmar compra' })).toHaveCount(0)
    expect(await orderCount(page)).toBe(0)

    await page.getByRole('button', { name: 'Aceitar novos valores' }).click()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
    await expect(page.getByTestId('summary-total')).toHaveText('2,0042 ETH')
  })

  test('a API recusa cotação antiga mesmo se o evento não chegar ao cliente', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03')
    await goToReview(page)
    // Socket fora do ar: o cliente não fica sabendo da mudança de preço.
    await patchScenario(page, { socketOffline: true })
    await expect(page.getByTestId('realtime-status')).toHaveAttribute('data-status', 'disconnected')
    await patchEdition(page, 'ape-03', 'standard', { priceEth: '1.2' })

    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    // 409 QUOTE_STALE: nada é criado e a nova cotação é apresentada.
    await expect(page.getByTestId('quote-changed')).toBeVisible()
    await expect(page.getByTestId('summary-total')).toHaveText('1,2042 ETH')
    expect(await orderCount(page)).toBe(0)

    await page.getByRole('button', { name: 'Aceitar novos valores' }).click()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page).toHaveURL(/\/orders\/JG-1001/)
    expect(await orderCount(page)).toBe(1)
  })

  test('edição esgotada durante o checkout bloqueia a compra', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03')
    await goToReview(page)
    await expectRealtimeConnected(page)
    await patchEdition(page, 'ape-03', 'standard', { stock: 0 })

    await expect(page.getByText('Há itens indisponíveis: ajuste o carrinho para continuar.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Confirmar compra' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Ajustar carrinho' }).click()
    await expect(page.getByTestId('cart-item')).toContainText('Indisponível')
    expect(await orderCount(page)).toBe(0)
  })

  test('mudança de taxa de rede também invalida a cotação revisada', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03')
    await goToReview(page)
    await mock(page, 'PATCH', '/network-fees/ethereum', { feeEth: '0.01' })
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByTestId('quote-changed')).toBeVisible()
    await expect(page.getByTestId('summary-fee')).toHaveText('0,01 ETH')
    expect(await orderCount(page)).toBe(0)
  })
})
