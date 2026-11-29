import { closeFilters, expect, isMobile, openFilters, setScenario, test } from '../support/app'

const prices = async (page: import('@playwright/test').Page) =>
  (await page.getByTestId('catalog-grid').getByTestId('nft-price').allTextContents()).map((text) =>
    Number(text.replace('A partir de ', '').replace(' ETH', '').replace('.', '').replace(',', '.')),
  )

/** Ordenação: Select do shadcn/ui no desktop, seletor nativo do sistema no mobile. */
async function sortBy(page: import('@playwright/test').Page, label: string) {
  const control = page.getByRole('combobox', { name: 'Ordenar por' })
  if (isMobile(page)) {
    await control.selectOption({ label })
  } else {
    await control.click()
    await page.getByRole('option', { name: label }).click()
  }
}

async function expectSort(page: import('@playwright/test').Page, label: string) {
  const control = page.getByRole('combobox', { name: 'Ordenar por' })
  if (isMobile(page)) await expect(control.locator('option:checked')).toHaveText(label)
  else await expect(control).toContainText(label)
}

test.describe('Catálogo', () => {
  test('busca, filtros combinados, ordenação, paginação e restauração pelo histórico', async ({ page }) => {
    await page.goto('/')
    const grid = page.getByTestId('catalog-grid')
    const cards = grid.getByTestId('nft-card')
    await expect(page.getByTestId('result-count')).toHaveText('36 NFTs encontrados')
    await expect(cards).toHaveCount(9)

    // Paginação compõe a URL.
    await page.getByRole('button', { name: 'Página 2' }).click()
    await expect(page).toHaveURL(/page=2/)
    await expect(page.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')
    await expect(cards.first()).toContainText('#010')

    // Filtro de coleção; mudar filtro reinicia a paginação.
    let filters = await openFilters(page)
    await filters.getByRole('checkbox', { name: /Arte digital/ }).check()
    await closeFilters(page)
    await expect(page).toHaveURL(/collection=arte-digital/)
    await expect(page).not.toHaveURL(/page=/)
    await expect(page.getByTestId('result-count')).toHaveText('4 NFTs encontrados')

    // Ordenação.
    await sortBy(page, 'Maior preço')
    await expect(page).toHaveURL(/sort=price-desc/)
    await expect
      .poll(async () => {
        const current = await prices(page)
        return current.join('|') === [...current].sort((a, b) => b - a).join('|')
      })
      .toBe(true)
    expect((await prices(page)).length).toBe(4)

    // Filtros combináveis: coleção + rede.
    filters = await openFilters(page)
    await filters.getByRole('checkbox', { name: /Ethereum/ }).check()
    await closeFilters(page)
    await expect(page).toHaveURL(/network=ethereum/)
    await expect(page.getByTestId('result-count')).toHaveText('2 NFTs encontrados')
    await expect(cards).toHaveCount(2)

    // Busca (com debounce) combinada aos filtros.
    await page.getByRole('searchbox', { name: 'Buscar NFTs' }).filter({ visible: true }).fill('emerald')
    await expect(page).toHaveURL(/q=emerald/)
    await expect(page.getByTestId('result-count')).toHaveText('1 NFT encontrado')
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Emerald Ape #001')

    // Refresh preserva tudo.
    await page.reload()
    await expect(page.getByRole('searchbox', { name: 'Buscar NFTs' }).filter({ visible: true })).toHaveValue('emerald')
    await expectSort(page, 'Maior preço')
    filters = await openFilters(page)
    await expect(filters.getByRole('checkbox', { name: /Arte digital/ })).toBeChecked()
    await expect(filters.getByRole('checkbox', { name: /Ethereum/ })).toBeChecked()
    await closeFilters(page)
    await expect(cards).toHaveCount(1)

    // Histórico: voltar desfaz a rede (a busca usa replace), depois a ordenação e a coleção.
    await page.goBack()
    await expect(page).not.toHaveURL(/network=/)
    await expect(page.getByTestId('result-count')).toHaveText('4 NFTs encontrados')
    await page.goBack()
    await expect(page).not.toHaveURL(/sort=/)
    await expectSort(page, 'Listados recentemente')
    await page.goBack()
    await expect(page).toHaveURL(/page=2/)
    await expect(cards.first()).toContainText('#010')
    await page.goForward()
    await expect(page).toHaveURL(/collection=arte-digital/)
  })

  test('preço por campos de mínimo e máximo, ordenação Z–A e coleções em ordem alfabética', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('result-count')).toHaveText('36 NFTs encontrados')
    const filters = await openFilters(page)

    // Coleções em ordem alfabética.
    await expect(filters.getByRole('group', { name: 'Coleções' }).getByRole('checkbox')).toHaveCount(9)
    const collections = await filters.getByRole('group', { name: 'Coleções' }).getByRole('checkbox').allTextContents()
    const names = collections.map((text) => text.replace(/\s*\(\d+\)$/, '').trim())
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR')))
    expect(names[0]).toBe('Arte 3D')

    // Valor inválido volta ao anterior; vírgula decimal é aceita.
    const min = filters.getByLabel('Mínimo (ETH)')
    const max = filters.getByLabel('Máximo (ETH)')
    await min.fill('abc')
    await min.press('Enter')
    await expect(min).toHaveValue('0,045')
    await min.fill('1')
    await max.fill('2,5')
    await max.press('Enter')
    await expect(filters.getByTestId('price-range-label')).toHaveText('Preço: 1,00 - 2,50 ETH')
    await filters.getByRole('button', { name: 'Aplicar' }).click()
    await closeFilters(page)
    await expect(page).toHaveURL(/min=/)
    await expect(page).toHaveURL(/max=/)
    await expect(page.getByTestId('result-count')).not.toHaveText('36 NFTs encontrados')
    for (const price of await prices(page)) {
      expect(price).toBeGreaterThanOrEqual(1)
      expect(price).toBeLessThanOrEqual(2.5)
    }

    // Ordenação de Z a A.
    await sortBy(page, 'Nome (Z–A)')
    await expect(page).toHaveURL(/sort=name-desc/)
    const titles = () => page.getByTestId('catalog-grid').getByRole('heading', { level: 3 }).allTextContents()
    // Espera a lista chegar já ordenada de Z a A (a comparação é refeita a cada tentativa).
    await expect
      .poll(async () => {
        const current = await titles()
        return current.length > 1 && current.join('|') === [...current].sort((a, b) => b.localeCompare(a, 'pt-BR')).join('|')
      })
      .toBe(true)
  })

  test('abas do catálogo filtram lançamentos e tendências', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('result-count')).toHaveText('36 NFTs encontrados')
    await page.getByRole('button', { name: 'Novos lançamentos' }).click()
    await expect(page).toHaveURL(/tab=new/)
    await expect(page.getByTestId('result-count')).toHaveText('12 NFTs encontrados')
    await page.getByRole('button', { name: 'Em alta' }).click()
    await expect(page).toHaveURL(/tab=trending/)
    await expect(page.getByRole('button', { name: 'Em alta' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('result-count')).toHaveText('12 NFTs encontrados')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Em alta' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Todos os NFTs' }).click()
    await expect(page).not.toHaveURL(/tab=/)
  })

  test('filtro de disponibilidade e navegação para o detalhe', async ({ page }) => {
    await page.goto('/')
    const filters = await openFilters(page)
    await filters.getByLabel('Somente disponíveis').check()
    await closeFilters(page)
    await expect(page).toHaveURL(/available=true/)
    await expect(page.getByTestId('result-count')).toHaveText('35 NFTs encontrados')
    await expect(page.getByTestId('catalog-grid').getByText('Esgotado')).toHaveCount(0)

    await page.getByTestId('catalog-grid').getByRole('link', { name: 'Neon Vessel #003', exact: true }).click()
    await expect(page).toHaveURL(/\/nft\/ape-03/)
    await expect(page.getByRole('heading', { level: 1, name: 'Neon Vessel #003' })).toBeVisible()
  })

  test('resultado vazio por busca e limpeza dos filtros', async ({ page }) => {
    await page.goto('/?q=inexistente-xyz')
    await expect(page.getByRole('heading', { name: 'Nenhum NFT encontrado' })).toBeVisible()
    await page.getByRole('button', { name: 'Limpar filtros' }).first().click()
    await expect(page.getByTestId('result-count')).toHaveText('36 NFTs encontrados')
    await expect(page).toHaveURL(/\/$/)
  })

  test.describe('cenário: catálogo vazio', () => {
    test.use({ scenario: 'empty' })
    test('lista responde com sucesso e sem itens', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Nenhum NFT encontrado' })).toBeVisible()
      await expect(page.getByText('O catálogo está vazio no momento.')).toBeVisible()
    })
  })

  test.describe('cenário: respostas fora de ordem', () => {
    test.use({ scenario: 'out-of-order' })
    test('a resposta lenta de uma busca antiga não sobrescreve a busca atual', async ({ page }) => {
      // Navegações sucessivas: a 1ª consulta é a mais lenta e chega por último.
      await page.goto('/?q=golden')
      await page.getByRole('searchbox', { name: 'Buscar NFTs' }).filter({ visible: true }).fill('emerald')
      await expect(page).toHaveURL(/q=emerald/)
      const grid = page.getByTestId('catalog-grid')
      await expect(grid.getByTestId('nft-card').first()).toContainText('Emerald Ape')
      // Espera além da latência máxima: a resposta de "dj" já chegou e foi descartada.
      await page.waitForTimeout(3000)
      for (const card of await grid.getByTestId('nft-card').all()) {
        await expect(card).toContainText('Emerald Ape')
      }
      await expect(page.getByRole('searchbox', { name: 'Buscar NFTs' }).filter({ visible: true })).toHaveValue('emerald')
    })
  })

  test.describe('cenário: erro HTTP 500', () => {
    test.use({ scenario: 'catalog-error' })
    test('mostra a falha e recupera ao tentar novamente', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Não foi possível carregar o catálogo' })).toBeVisible({ timeout: 15_000 })
      await setScenario(page, 'instant')
      await page.getByRole('button', { name: 'Tentar novamente' }).click()
      await expect(page.getByTestId('catalog-grid').getByTestId('nft-card')).toHaveCount(9)
    })
  })

  test('hero: os três pontos trocam a arte em destaque', async ({ page }) => {
    await page.goto('/')
    const image = page.getByTestId('hero-image')
    await expect(image).toHaveAttribute('alt', /Emerald Ape/)
    const dots = page.getByRole('group', { name: 'Artes em destaque' })
    await expect(dots.getByRole('button')).toHaveCount(3)
    await expect(dots.getByRole('button', { name: 'Mostrar destaque 1 de 3' })).toHaveAttribute('aria-current', 'true')

    await dots.getByRole('button', { name: 'Mostrar destaque 2 de 3' }).click()
    await expect(image).toHaveAttribute('alt', /Sage Nomad/)
    await expect(image).toHaveAttribute('src', /sage-0/)
    await dots.getByRole('button', { name: 'Mostrar destaque 3 de 3' }).click()
    await expect(image).toHaveAttribute('alt', /Neon Vessel/)
    await expect(dots.getByRole('button', { name: 'Mostrar destaque 3 de 3' })).toHaveAttribute('aria-current', 'true')
  })

  test('menu: "Mercado" rola até o catálogo sem mudar a URL e o indicador acompanha a rolagem', async ({ page }) => {
    test.skip(isMobile(page), 'O menu do cabeçalho existe apenas no desktop.')
    await page.goto('/?collection=fotografia')
    await expect(page.getByTestId('result-count')).toHaveText('4 NFTs encontrados')
    const nav = page.getByRole('navigation', { name: 'Principal' })
    const home = nav.getByRole('link', { name: 'Início' })
    const market = nav.getByRole('link', { name: 'Mercado' })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(home).toHaveAttribute('aria-current', 'page')
    await expect(market).not.toHaveAttribute('aria-current', 'page')

    // Rola sem "#catalogo" na URL e sem perder o filtro ativo.
    await market.click()
    await expect(page.getByTestId('catalog-grid')).toBeInViewport()
    await expect(page).toHaveURL(/\/\?collection=fotografia$/)
    await expect(market).toHaveAttribute('aria-current', 'page')
    await expect(home).not.toHaveAttribute('aria-current', 'page')

    // Voltando ao topo, o indicador volta para "Início".
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(home).toHaveAttribute('aria-current', 'page')

    // Vindo de outra página, "Mercado" leva à Início já no catálogo.
    await page.goto('/nft/ape-03')
    await expect(market).toHaveAttribute('aria-current', 'page')
    await market.click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByTestId('catalog-grid')).toBeInViewport()
  })

  test('rodapé: itens com tela levam a ela; itens fora do escopo não são links', async ({ page }) => {
    await page.goto('/nft/ape-03')
    const footer = page.getByRole('contentinfo')
    // Coleção do rodapé abre o catálogo já filtrado.
    await footer.getByRole('link', { name: 'Fotografia' }).click()
    await expect(page).toHaveURL(/collection=fotografia/)
    await expect(page.getByTestId('result-count')).toHaveText('4 NFTs encontrados')

    // Tela privada: pede login e guarda o destino.
    await footer.getByRole('link', { name: 'Lista de interesse' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2Ffavorites/)

    // Páginas editoriais e de suporte estão fora do escopo: texto desabilitado, sem link.
    await page.goto('/')
    await expect(footer.getByRole('link', { name: 'Central de ajuda' })).toHaveCount(0)
    await expect(footer.getByRole('link', { name: 'Atividade' })).toHaveCount(0)
    await expect(footer.locator('[aria-disabled="true"]').filter({ hasText: 'Atividade' })).toHaveCount(1)
  })

  test('rota inexistente', async ({ page }) => {
    await page.goto('/rota/que-nao-existe')
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
    await page.getByRole('link', { name: 'Ir para o início' }).click()
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible()
  })

  test('card mostra comprar, favoritar e ver detalhes ao passar o cursor (desktop)', async ({ page }) => {
    test.skip(isMobile(page), 'No mobile não há cursor: o card só tem o coração.')
    await page.goto('/')
    const card = page.getByTestId('catalog-grid').getByTestId('nft-card').first()
    const name = await card.locator('h3').innerText()
    await card.hover()
    const buy = card.getByRole('button', { name: `Adicionar ${name} ao carrinho` })
    await expect(buy).toBeVisible()
    await expect(card.getByRole('button', { name: `Adicionar ${name} aos favoritos` })).toBeVisible()
    await buy.click()
    // Entra a edição comprável mais barata, a mesma do preço "A partir de".
    await expect(page.getByTestId('cart-count')).toHaveText('1')
    await card.getByRole('link', { name: `Ver detalhes de ${name}` }).click()
    await expect(page).toHaveURL(/\/nft\//)
  })
})
