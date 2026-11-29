import { addToCart, expect, isMobile, test, USERS } from '../support/app'

test.describe('Login/cadastro em diálogo (desktop)', () => {
  test.beforeEach(({ page }) => {
    test.skip(isMobile(page), 'No mobile o cabeçalho leva às telas /login e /signup.')
  })

  test('entrar pelo cabeçalho abre o diálogo sobre a página e mantém o usuário onde estava', async ({ page }) => {
    await page.goto('/nft/ape-03')
    await expect(page.getByRole('heading', { level: 1, name: 'Neon Vessel #003' })).toBeVisible()
    const entry = page.getByRole('button', { name: 'Entrar' })
    await entry.click()

    const dialog = page.getByRole('dialog', { name: 'Entrar' })
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/\/nft\/ape-03$/)
    // A página continua atrás do diálogo.
    await expect(page.getByTestId('gallery-main')).toBeVisible()

    // Itens do layout que estão fora do escopo aparecem desabilitados, com o ícone da marca.
    await expect(dialog.getByRole('button', { name: /Esqueceu a senha\?/ })).toBeDisabled()
    for (const provider of ['Google', 'Facebook']) {
      const social = dialog.getByRole('button', { name: new RegExp(`Continuar com ${provider}`) })
      await expect(social).toBeDisabled()
      await expect(social.locator('svg')).toHaveCount(1)
    }

    // Validação e erro da API dentro do diálogo.
    await dialog.getByRole('button', { name: 'Entrar' }).click()
    await expect(dialog.getByText('Informe o e-mail')).toBeVisible()
    await dialog.getByLabel('E-mail').fill(USERS.ana.email)
    await dialog.getByLabel('Senha').fill('errada')
    await dialog.getByRole('button', { name: 'Entrar' }).click()
    await expect(dialog.getByText('E-mail ou senha incorretos.')).toBeVisible()

    await dialog.getByLabel('Senha').fill(USERS.ana.password)
    await dialog.getByRole('button', { name: 'Entrar' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/nft\/ape-03$/)
    await expect(page.getByRole('link', { name: 'Minha conta: Ana Souza' })).toBeVisible()
  })

  test('alterna para criar conta, cadastra e preserva o carrinho do visitante', async ({ page }) => {
    await addToCart(page, 'ape-02')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.getByRole('dialog', { name: 'Entrar' }).getByRole('tab', { name: 'Criar conta' }).click()

    const dialog = page.getByRole('dialog', { name: 'Criar conta' })
    await expect(dialog).toBeVisible()
    // Conflito de e-mail tratado no campo.
    await dialog.getByLabel('Nome de usuário').fill('Diego Rocha')
    await dialog.getByLabel('E-mail').fill(USERS.bruno.email)
    await dialog.getByLabel('Senha', { exact: true }).fill('Senha@321')
    await dialog.getByLabel('Confirmar senha').fill('Senha@321')
    await dialog.getByRole('button', { name: 'Criar conta' }).click()
    await expect(dialog.getByText('Já existe uma conta com este e-mail.')).toBeVisible()

    await dialog.getByLabel('E-mail').fill('diego@jungle.test')
    await dialog.getByRole('button', { name: 'Criar conta' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('link', { name: 'Minha conta: Diego Rocha' })).toBeVisible()
    await expect(page.getByTestId('cart-count')).toHaveText('1')
  })

  test('diálogo prende o foco, fecha com Esc e devolve o foco ao botão Entrar', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('catalog-grid')).toBeVisible()
    const entry = page.getByRole('button', { name: 'Entrar' })
    await entry.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Entrar' })
    await expect(dialog).toBeVisible()
    for (let index = 0; index < 10; index++) {
      await page.keyboard.press('Tab')
      await expect(dialog.locator(':focus')).toHaveCount(1)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(entry).toBeFocused()
  })
})

test.describe('Navegação mobile (frames do Figma)', () => {
  test.beforeEach(({ page }) => {
    test.skip(!isMobile(page), 'Layout exclusivo de telas pequenas.')
  })

  test('barra de atalhos navega entre início, carrinho, favoritos e conta', async ({ page }) => {
    await addToCart(page, 'ape-03', { quantity: 2 })
    // Detalhe, carrinho e pagamento têm ações próprias no rodapé: sem barra de atalhos.
    await expect(page.getByRole('navigation', { name: 'Atalhos' })).toHaveCount(0)
    await expect(page.getByRole('banner')).toHaveCount(0)

    await page.goto('/')
    const bar = page.getByRole('navigation', { name: 'Atalhos' })
    await expect(bar).toBeVisible()
    await expect(bar.getByRole('link', { name: 'Início' })).toHaveAttribute('data-status', 'active')

    await bar.getByRole('link', { name: 'Carrinho, 2 itens' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Carrinho' })).toBeVisible()
    // A barra superior do carrinho volta para a tela anterior.
    await page.getByRole('button', { name: 'Voltar' }).click()
    await expect(page).toHaveURL(/\/$/)

    // Favoritos e conta exigem sessão: levam ao login guardando o destino.
    await bar.getByRole('link', { name: 'Favoritos' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2Ffavorites/)
    await page.getByLabel('E-mail').fill(USERS.ana.email)
    await page.getByLabel('Senha').fill(USERS.ana.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByTestId('favorites-grid').getByTestId('nft-card')).toHaveCount(3)

    await bar.getByRole('link', { name: 'Minha conta: Ana Souza' }).click()
    await expect(page.getByRole('heading', { name: 'Perfil do colecionador' })).toBeVisible()
    await bar.getByRole('link', { name: 'Explorar o mercado' }).click()
    // Rola até o catálogo sem mexer na URL.
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByTestId('catalog-grid')).toBeInViewport()
  })

  test('não cobre o conteúdo: o fim da página fica acima da barra', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('catalog-grid')).toBeVisible()
    await page.getByTestId('realtime-status').scrollIntoViewIfNeeded()
    const status = await page.getByTestId('realtime-status').boundingBox()
    const bar = await page.getByTestId('mobile-tab-bar').boundingBox()
    expect(status && bar && status.y + status.height <= bar.y).toBe(true)
  })

  test('visitante entra pela barra de atalhos, em tela cheia', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Atalhos' }).getByRole('link', { name: 'Entrar' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2F/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible()
  })

  test('detalhe: ações fixas no rodapé com quantidade, preço e compra', async ({ page }) => {
    await page.goto('/nft/ape-03')
    await expect(page.getByRole('heading', { level: 1, name: 'Neon Vessel #003' })).toBeVisible()
    await expect(page.getByTestId('detail-price')).toHaveText('0,89 ETH')
    await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()
    await expect(page.getByTestId('cart-count')).toHaveText('2')
    await page.getByRole('button', { name: 'Comprar NFT' }).click()
    await expect(page).toHaveURL(/\/cart$/)
    await expect(page.getByTestId('cart-item')).toContainText('Edição: Aberta')
  })
})
