import { addToCart, expect, expectRealtimeConnected, goToReview, login, mock, orderCount, patchEdition, patchScenario, test, toasts, USERS } from '../support/app'

type MockEvent = { id: string; type: string; version: number; resource: { id: string }; data: Record<string, unknown> }
const lastEvent = async (page: import('@playwright/test').Page, type: string) => {
  const { items } = await mock<{ items: MockEvent[] }>(page, 'GET', '/events')
  return items.filter((event) => event.type === type).at(-1) as MockEvent
}

test.describe('Tempo real: duplicatas, eventos antigos e reconexão', () => {
  test('evento duplicado não reaplica efeitos e evento antigo não regride o estado', async ({ page }) => {
    await addToCart(page, 'ape-03')
    await page.goto('/cart')
    await expectRealtimeConnected(page)

    await patchEdition(page, 'ape-03', 'standard', { priceEth: '1' })
    const priceToasts = toasts(page).filter({ hasText: 'O preço de Neon Vessel #003' })
    await expect(priceToasts).toHaveCount(1)
    await expect(page.getByTestId('cart-unit-price')).toHaveText('1,00 ETH')

    // Duplicata: mesmo id e versão, entregue de novo pelo socket.
    const event = await lastEvent(page, 'nft.updated')
    await mock(page, 'POST', '/events/emit', event)
    await mock(page, 'POST', '/events/emit', event)

    // Antigo: versão anterior com outro preço (id novo, para não cair só na deduplicação).
    const editions = (event.data.editions as { id: string; priceEth: string }[]).map((edition) =>
      edition.id === 'standard' ? { ...edition, priceEth: '0.1' } : edition,
    )
    await mock(page, 'POST', '/events/emit', { ...event, id: 'evt-antigo', version: event.version - 1, data: { ...event.data, editions, priceFromEth: '0.1' } })

    // Um evento realmente novo prova que o socket continuou entregando.
    await patchEdition(page, 'ape-03', 'standard', { priceEth: '1.5' })
    await expect(page.getByTestId('cart-unit-price')).toHaveText('1,50 ETH')
    await expect(priceToasts).toHaveCount(2)
    await expect(toasts(page).filter({ hasText: '0,10 ETH' })).toHaveCount(0)

    // O mesmo vale para o detalhe: o preço antigo nunca aparece.
    await page.goto('/nft/ape-03')
    await expect(page.getByTestId('detail-price')).toHaveText('1,50 ETH')
    await expectRealtimeConnected(page)
    await mock(page, 'POST', '/events/emit', { ...event, id: 'evt-antigo-2', version: 1, data: { ...event.data, editions, priceFromEth: '0.1' } })
    await page.waitForTimeout(400)
    await expect(page.getByTestId('detail-price')).toHaveText('1,50 ETH')
  })

  test.describe('cenário: liquidação manual', () => {
    test.use({ scenario: 'manual-settlement' })

    test('desconexão com pedido pendente: reconecta, reconcilia via REST e não cria outra compra', async ({ page }) => {
      await login(page, USERS.ana)
      await addToCart(page, 'ape-03')
      await goToReview(page)
      await page.getByRole('button', { name: 'Confirmar compra' }).click()
      await expect(page.getByTestId('order-title')).toHaveText('Pagamento em processamento')
      await expect(page.getByTestId('order-status')).toHaveAttribute('data-status', 'pending')

      // Conexão cai enquanto o pedido está pendente; a confirmação acontece "offline".
      await patchScenario(page, { socketOffline: true })
      await expect(page.getByTestId('realtime-status')).toHaveAttribute('data-status', 'disconnected')
      await mock(page, 'POST', '/orders/JG-1001/settle', { outcome: 'confirm' })

      // Volta a conexão: o cliente reconcilia o pedido ativo com a API REST.
      await patchScenario(page, { socketOffline: false })
      await expectRealtimeConnected(page)
      await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
      expect(await orderCount(page)).toBe(1)
    })

    test('refresh com pedido pendente recupera o mesmo pedido; estado final é terminal', async ({ page }) => {
      await login(page, USERS.ana)
      await addToCart(page, 'ape-03')
      await goToReview(page)
      await page.getByRole('button', { name: 'Confirmar compra' }).click()
      await expect(page.getByTestId('order-title')).toHaveText('Pagamento em processamento')

      await page.reload()
      await expect(page.getByTestId('order-view')).toHaveAttribute('data-order-id', 'JG-1001')
      await expect(page.getByTestId('order-title')).toHaveText('Pagamento em processamento')
      // Enquanto pendente, o carrinho permanece intacto.
      await expect(page.getByTestId('cart-count')).toHaveText('1')

      // Voltar ao checkout e confirmar de novo não cria outra compra: leva ao pedido pendente.
      await goToReview(page)
      await page.getByRole('button', { name: 'Confirmar compra' }).click()
      await expect(page).toHaveURL(/\/orders\/JG-1001/)
      expect(await orderCount(page)).toBe(1)

      await expectRealtimeConnected(page)
      await mock(page, 'POST', '/orders/JG-1001/settle', { outcome: 'confirm' })
      await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
      await expect(toasts(page).filter({ hasText: 'Pedido JG-1001 confirmado.' })).toHaveCount(1)

      // Terminal: liquidar de novo ou receber um evento "recusado" não muda nada.
      const confirmed = await lastEvent(page, 'order.updated')
      await mock(page, 'POST', '/events/emit', confirmed)
      await mock(page, 'POST', '/events/emit', { ...confirmed, id: 'evt-regressao', version: confirmed.version + 1, data: { ...confirmed.data, status: 'declined' } })
      await mock(page, 'POST', '/orders/JG-1001/settle', { outcome: 'decline' })
      await page.waitForTimeout(500)
      await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
      await expect(toasts(page).filter({ hasText: 'Pedido JG-1001 recusado.' })).toHaveCount(0)
      await expect(toasts(page).filter({ hasText: 'Pedido JG-1001 confirmado.' })).toHaveCount(1)
      expect(await orderCount(page)).toBe(1)
    })

    test('evento de pedido de outro usuário não chega à sessão atual', async ({ page }) => {
      await login(page, USERS.bruno, '/orders')
      await expectRealtimeConnected(page)
      await expect(page.getByRole('heading', { name: 'Você ainda não fez pedidos' })).toBeVisible()
      await mock(page, 'POST', '/events/emit', {
        id: 'evt-outra-sessao',
        type: 'order.updated',
        resource: { type: 'order', id: 'JG-9999' },
        version: 2,
        occurredAt: new Date().toISOString(),
        data: { userId: 'user-ana', status: 'confirmed' },
      })
      await page.waitForTimeout(500)
      await expect(toasts(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Você ainda não fez pedidos' })).toBeVisible()
    })
  })
})
