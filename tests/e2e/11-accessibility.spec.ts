import { addToCart, expect, expectRealtimeConnected, goToReview, isMobile, login, test, USERS } from '../support/app'

test.describe('Acessibilidade', () => {
  test('link de pular para o conteúdo e navegação por teclado', async ({ page }) => {
    test.skip(isMobile(page), 'Navegação por Tab é verificada no viewport desktop.')
    await page.goto('/nft/ape-03')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#conteudo')).toBeFocused()

    // Edição escolhida só com o teclado (radiogroup com setas).
    // (tecla mantida até o foco mudar, como numa digitação real)
    await page.getByRole('radio', { name: /^Aberta/ }).focus()
    await page.keyboard.down('ArrowDown')
    await expect(page.getByRole('radio', { name: /^1\/50/ })).toBeFocused()
    await page.keyboard.up('ArrowDown')
    await expect(page).toHaveURL(/edition=gold/)
    await expect(page.getByRole('radio', { name: /^1\/50/ })).toBeChecked()

    // Quantidade e adicionar ao carrinho pelo teclado.
    await page.getByRole('button', { name: 'Aumentar quantidade' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('quantity')).toHaveText('2')
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('cart-count')).toHaveText('2')
    await expect(page.getByTestId('live-region')).toContainText('Item adicionado ao carrinho.')
  })

  test('foco visível em elementos interativos', async ({ page }) => {
    test.skip(isMobile(page), 'Foco por teclado é verificado no viewport desktop.')
    await page.goto('/login')
    await page.getByLabel('E-mail').focus()
    // E-mail → senha → botão de exibir a senha → Entrar
    for (let index = 0; index < 3; index++) await page.keyboard.press('Tab')
    const button = page.getByRole('button', { name: 'Entrar' })
    await expect(button).toBeFocused()
    const style = await button.evaluate((element) => {
      const computed = getComputedStyle(element)
      return { outline: computed.outlineStyle, ring: computed.boxShadow }
    })
    expect(style.outline !== 'none' || style.ring !== 'none').toBe(true)
  })

  test('diálogo prende o foco, fecha com Esc e devolve o foco ao acionador', async ({ page }) => {
    // Diálogo do explorador simulado na confirmação do pedido (desktop e mobile).
    await login(page, USERS.ana)
    await addToCart(page, 'ape-02')
    await goToReview(page)
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    const trigger = page.getByRole('button', { name: 'Ver no Etherscan' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Etherscan (simulado)' })
    await expect(dialog).toBeVisible()
    await expect(dialog.locator(':focus')).toHaveCount(1)

    // O foco circula apenas dentro do diálogo.
    for (let index = 0; index < 8; index++) {
      await page.keyboard.press('Tab')
      await expect(dialog.locator(':focus')).toHaveCount(1)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('drawer de filtros prende o foco e devolve ao botão', async ({ page }) => {
    test.skip(!isMobile(page), 'O drawer de filtros existe apenas em telas pequenas.')
    await page.goto('/')
    const trigger = page.getByRole('button', { name: 'Filtros', exact: true })
    await expect(page.getByTestId('catalog-grid')).toBeVisible()
    await trigger.click()
    const drawer = page.getByRole('dialog', { name: 'Filtros' })
    await expect(drawer).toBeVisible()
    for (let index = 0; index < 20; index++) {
      await page.keyboard.press('Tab')
      await expect(drawer.locator(':focus')).toHaveCount(1)
    }
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('validação de formulário: erros associados aos campos e foco no primeiro inválido', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Entrar' }).click()

    const email = page.getByLabel('E-mail')
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(email).toBeFocused()
    const describedBy = await email.getAttribute('aria-describedby')
    expect(describedBy).toBeTruthy()
    await expect(page.locator(`[id="${describedBy}"]`)).toContainText('Informe o e-mail')
    await expect(page.getByLabel('Senha')).toHaveAttribute('aria-invalid', 'true')

    await email.fill('nao-e-email')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByText('E-mail inválido')).toBeVisible()
  })

  test('imagens têm alternativa textual e a página tem landmarks', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('catalog-grid').getByTestId('nft-card')).toHaveCount(9)
    const missingAlt = await page.locator('img:not([alt])').count()
    expect(missingAlt).toBe(0)
    await expect(page.getByRole('img', { name: 'Arte do NFT Neon Vessel #003' }).first()).toBeVisible()
    // Desktop tem cabeçalho global; no mobile a navegação é a barra de atalhos.
    if (isMobile(page)) await expect(page.getByRole('navigation', { name: 'Atalhos' })).toBeVisible()
    else await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('contentinfo')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  })

  for (const width of [390, 768, 1440]) {
    test(`sem overflow horizontal em ${width}px`, async ({ page }) => {
      test.skip(isMobile(page), 'Larguras são forçadas a partir do projeto desktop.')
      await page.setViewportSize({ width, height: 900 })
      for (const path of ['/', '/nft/ape-03', '/cart', '/login', '/signup']) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        // Aguarda a camada de rede (mocks + socket) estar pronta: o layout está completo
        // e a próxima navegação não acontece no meio da ativação do service worker.
        await expectRealtimeConnected(page)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow, `overflow em ${path}`).toBeLessThanOrEqual(0)
      }
    })
  }

  for (const width of [768, 1024, 1440]) {
    test(`sem overflow horizontal com sessão aberta em ${width}px`, async ({ page }) => {
      test.skip(isMobile(page), 'Larguras são forçadas a partir do projeto desktop.')
      await page.setViewportSize({ width, height: 900 })
      // Com sessão, o cabeçalho ganha o nome da conta e o botão "Sair".
      await login(page, USERS.ana)
      for (const path of ['/', '/account/profile', '/account/wallets', '/orders', '/favorites', '/pagina-inexistente']) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectRealtimeConnected(page)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow, `overflow em ${path}`).toBeLessThanOrEqual(0)
      }
    })
  }

  test('pontos do destaque continuam clicáveis em 768px', async ({ page }) => {
    test.skip(isMobile(page), 'Largura forçada a partir do projeto desktop.')
    await page.setViewportSize({ width: 768, height: 900 })
    await page.goto('/')
    const image = page.getByTestId('hero-image')
    const before = await image.getAttribute('src')
    await page.getByRole('button', { name: 'Mostrar destaque 2 de 3' }).click()
    await expect(image).not.toHaveAttribute('src', before ?? '')
  })
})
