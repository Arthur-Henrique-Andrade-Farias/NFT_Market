import { addToCart, closeFilters, expect, login, openFilters, patchEdition, test, USERS } from '../support/app'

test.describe('Compra completa', () => {
  test('do catálogo ao recibo confirmado', async ({ page }) => {
    // Descoberta no catálogo.
    await page.goto('/')
    const filters = await openFilters(page)
    await filters.getByLabel('Vintage Apes').check()
    await closeFilters(page)
    await page.getByTestId('catalog-grid').getByRole('link', { name: 'Macaco Cool #03' }).click()
    await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
    await page.getByRole('button', { name: 'Comprar agora' }).click()
    await expect(page).toHaveURL(/\/cart/)

    // Um segundo item fica no carrinho para provar que só o comprado... é tudo comprado junto.
    await page.getByLabel('Cupom de desconto').fill('APE10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByTestId('summary-total')).toHaveText('1,6062 ETH')

    // Checkout exige sessão e retorna após o login.
    await page.getByRole('link', { name: 'Finalizar compra' }).click()
    await page.getByLabel('E-mail').fill(USERS.ana.email)
    await page.getByLabel('Senha').fill(USERS.ana.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('heading', { name: 'Pagamento' })).toBeVisible()

    // Validação dos campos do layout.
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await expect(page.getByText('CPF deve ter 11 dígitos')).toBeVisible()
    await page.getByLabel('CPF').fill('12345678901')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await expect(page.getByText('Conecte a carteira na rede selecionada antes de revisar o pedido.')).toBeVisible()

    // Carteira cadastrada, rede e conexão simulada (com desconexão).
    await page.getByLabel(/Carteira do dia a dia/).check()
    await page.getByRole('combobox', { name: 'Rede' }).click()
    await page.getByRole('option', { name: 'Arbitrum' }).click()
    await expect(page.getByTestId('summary-fee')).toHaveText('0,0009 ETH')
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada em Arbitrum')
    await page.getByRole('button', { name: 'Desconectar' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira desconectada')
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada em Arbitrum')
    await expect(page.getByTestId('summary-total')).toHaveText('1,6029 ETH')

    // Revisão antes do envio.
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    const review = page.getByRole('region', { name: '3. Revisão do pedido' })
    await expect(review).toContainText('Ana Souza')
    await expect(review).toContainText('Carteira do dia a dia')
    await expect(review).toContainText('Arbitrum')

    await page.getByRole('button', { name: 'Confirmar compra' }).click()

    // Pendente -> confirmado (evento order.updated); a confirmação só aparece quando confirmado.
    await expect(page).toHaveURL(/\/orders\/JG-1001/)
    await expect(page.getByTestId('order-title')).toHaveText('Compra confirmada!')
    await expect(page.getByTestId('order-status')).toHaveAttribute('data-status', 'confirmed')
    await expect(page.getByTestId('tx-hash')).toHaveText(/^0x[0-9a-f]{64}$/)
    await expect(page.getByTestId('receipt-item')).toHaveCount(1)
    await expect(page.getByTestId('receipt-item')).toContainText('Macaco Cool #03')
    await expect(page.getByTestId('summary-discount')).toHaveText('− 0,178 ETH')
    await expect(page.getByTestId('summary-fee')).toHaveText('0,0009 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('1,6029 ETH')

    // Carrinho esvaziado e estoque baixado (8 -> 6).
    await expect(page.getByTestId('cart-count')).toHaveCount(0)
    await page.goto('/nft/ape-03')
    await expect(page.getByTestId('edition-standard-info')).toHaveText('0,89 ETH · 6 disponíveis')
  })

  test('recibo é um snapshot: mudanças posteriores no catálogo não alteram valores', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03')
    await addToCart(page, 'ape-02', { quantity: 2 })
    // Compra apenas parte do carrinho? Não: compra tudo; depois um novo item entra e permanece.
    await page.goto('/checkout')
    await page.getByLabel('CPF').fill('123.456.789-01')
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByTestId('order-title')).toHaveText('Compra confirmada!')
    await expect(page.getByTestId('summary-total')).toHaveText('1,0542 ETH')

    // O catálogo muda depois da compra.
    await patchEdition(page, 'ape-03', 'standard', { priceEth: '5' })
    await patchEdition(page, 'ape-02', 'standard', { priceEth: '7.5' })
    await page.reload()
    await expect(page.getByTestId('order-title')).toHaveText('Compra confirmada!')
    await expect(page.getByTestId('receipt-item').filter({ hasText: 'Macaco Cool #03' })).toContainText('0,89 ETH')
    await expect(page.getByTestId('receipt-item').filter({ hasText: 'DJ Primata #02' })).toContainText('0,16 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('1,0542 ETH')

    // Lista de pedidos reflete o mesmo snapshot.
    await page.goto('/orders')
    await expect(page.getByTestId('order-row')).toHaveCount(1)
    await expect(page.getByTestId('order-row')).toContainText('1,0542 ETH')
    await expect(page.getByTestId('order-row').getByTestId('order-status')).toHaveAttribute('data-status', 'confirmed')
  })

  test('pedido de outro usuário não é acessível', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-02')
    await page.goto('/checkout')
    await page.getByLabel('CPF').fill('12345678901')
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByTestId('order-title')).toHaveText('Compra confirmada!')

    const { logout } = await import('../support/app')
    await logout(page)
    await login(page, USERS.bruno, '/orders/JG-1001')
    await expect(page.getByRole('heading', { name: 'Você não tem acesso a este pedido' })).toBeVisible()
    await page.goto('/orders')
    await expect(page.getByRole('heading', { name: 'Você ainda não fez pedidos' })).toBeVisible()
  })
})
