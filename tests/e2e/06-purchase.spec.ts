import { addToCart, closeFilters, expect, login, openFilters, orderCount, patchEdition, test, USERS } from '../support/app'

test.describe('Compra completa', () => {
  test('do catálogo ao recibo confirmado', async ({ page }) => {
    // Descoberta no catálogo.
    await page.goto('/')
    const filters = await openFilters(page)
    await filters.getByRole('checkbox', { name: /Música/ }).check()
    await closeFilters(page)
    await page.getByTestId('catalog-grid').getByRole('link', { name: 'Neon Vessel #003', exact: true }).click()
    await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
    await page.getByRole('button', { name: /^Comprar( NFT)?$/ }).click()
    await expect(page).toHaveURL(/\/cart/)

    // Um segundo item fica no carrinho para provar que só o comprado... é tudo comprado junto.
    await page.getByLabel('Código promocional').fill('APE10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByTestId('summary-total')).toHaveText('1,6062 ETH')

    // Checkout exige sessão e retorna após o login.
    await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
    await page.getByLabel('E-mail').fill(USERS.ana.email)
    await page.getByLabel('Senha').fill(USERS.ana.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('heading', { name: 'Pagamento' })).toBeVisible()

    // Validação dos campos do layout.
    await expect(page.getByLabel('Nome de exibição')).toHaveValue('Ana Souza')
    await page.getByLabel('Nome de usuário').fill('')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await expect(page.getByText('Informe o nome de usuário')).toBeVisible()
    await expect(page.getByLabel('Nome de usuário')).toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('Nome de usuário').fill('ana.souza')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await expect(page.getByText('Conecte a carteira na rede selecionada antes de revisar o pedido.')).toBeVisible()

    // Carteira cadastrada, aplicativo de carteira, rede e conexão simulada (com desconexão).
    await page.getByLabel(/Reserva/).check()
    // O aplicativo é o cadastrado na carteira; um que a Ana não cadastrou fica bloqueado.
    await expect(page.getByLabel('WalletConnect')).toBeChecked()
    await expect(page.getByLabel(/Coinbase Wallet/)).toBeDisabled()
    // Escolher outro aplicativo cadastrado troca para a carteira dele, e vice-versa.
    await page.getByLabel('MetaMask').check()
    await expect(page.getByRole('radiogroup', { name: 'Carteira' }).getByLabel(/Principal/)).toBeChecked()
    await page.getByLabel(/Reserva/).check()
    await expect(page.getByLabel('WalletConnect')).toBeChecked()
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
    const review = page.getByRole('region', { name: 'Revisão do pedido' })
    await expect(review).toContainText('Ana Souza')
    await expect(review).toContainText('Reserva')
    await expect(review).toContainText('Arbitrum')
    await expect(review).toContainText('WalletConnect')

    await page.getByRole('button', { name: 'Confirmar compra' }).click()

    // Pendente -> confirmado (evento order.updated); a confirmação só aparece quando confirmado.
    await expect(page).toHaveURL(/\/orders\/JG-1001/)
    await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
    await expect(page.getByTestId('order-status')).toHaveAttribute('data-status', 'confirmed')
    await expect(page.getByTestId('tx-hash-short')).toHaveText(/^0x[0-9a-f]{4}…[0-9a-f]{4}$/)
    // "Ver no Etherscan" abre o explorador simulado, sem sair do site.
    await page.getByRole('button', { name: 'Ver no Etherscan' }).click()
    const explorer = page.getByRole('dialog', { name: 'Etherscan (simulado)' })
    await expect(explorer.getByTestId('tx-hash')).toHaveText(/^0x[0-9a-f]{64}$/)
    await expect(explorer).toContainText('Arbitrum')
    await page.keyboard.press('Escape')
    await expect(explorer).toBeHidden()
    await expect(page.getByTestId('order-view')).toContainText('WalletConnect')
    await expect(page.getByTestId('receipt-item')).toHaveCount(1)
    await expect(page.getByTestId('receipt-item')).toContainText('Neon Vessel #003')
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
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
    await expect(page.getByTestId('summary-total')).toHaveText('1,0542 ETH')

    // O catálogo muda depois da compra.
    await patchEdition(page, 'ape-03', 'standard', { priceEth: '5' })
    await patchEdition(page, 'ape-02', 'standard', { priceEth: '7.5' })
    await page.reload()
    await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')
    await expect(page.getByTestId('receipt-item').filter({ hasText: 'Neon Vessel #003' })).toContainText('0,89 ETH')
    await expect(page.getByTestId('receipt-item').filter({ hasText: 'Sage Nomad #002' })).toContainText('0,16 ETH')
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
    await page.getByRole('button', { name: 'Conectar carteira' }).click()
    await expect(page.getByTestId('wallet-status')).toContainText('Carteira conectada')
    await page.getByRole('button', { name: 'Revisar pedido' }).click()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByTestId('order-title')).toHaveText('Seus NFTs agora estão na sua carteira')

    const { logout } = await import('../support/app')
    await logout(page)
    await login(page, USERS.bruno, '/orders/JG-1001')
    await expect(page.getByRole('heading', { name: 'Você não tem acesso a este pedido' })).toBeVisible()
    await page.goto('/orders')
    await expect(page.getByRole('heading', { name: 'Você ainda não fez pedidos' })).toBeVisible()
  })

  test('a API recusa pagar com um aplicativo de carteira que não é o cadastrado', async ({ page }) => {
    await login(page, USERS.ana)
    await addToCart(page, 'ape-03')
    // Chamada direta, como alguém que tentasse contornar a tela: a carteira principal da Ana é MetaMask.
    const result = await page.evaluate(async () => {
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('jm:session-token')}` }
      const { items: wallets } = (await (await fetch('/api/wallets', { headers })).json()) as { items: { id: string; network: string; slot: string }[] }
      const wallet = wallets.find((candidate) => candidate.slot === 'primary')!
      await fetch(`/api/wallets/${wallet.id}/connection`, { method: 'PUT', headers, body: JSON.stringify({ network: wallet.network }) })
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { ...headers, 'Idempotency-Key': 'teste-aplicativo-nao-cadastrado' },
        body: JSON.stringify({
          quoteFingerprint: 'qualquer',
          network: wallet.network,
          walletId: wallet.id,
          walletProvider: 'coinbase',
          collector: { displayName: 'Ana Souza', username: 'ana.souza', email: 'ana@jungle.test' },
        }),
      })
      return { status: response.status, code: ((await response.json()) as { error: { code: string } }).error.code }
    })
    expect(result.status).toBe(422)
    expect(result.code).toBe('VALIDATION_ERROR')
    expect(await orderCount(page)).toBe(0)
  })
})
