import { closeFilters, expect, openFilters, setScenario, test } from '../support/app'

const prices = async (page: import('@playwright/test').Page) =>
  (await page.getByTestId('catalog-grid').getByTestId('nft-price').allTextContents()).map((text) =>
    Number(text.replace('A partir de ', '').replace(' ETH', '').replace('.', '').replace(',', '.')),
  )

test.describe('Catálogo', () => {
  test('busca, filtros combinados, ordenação, paginação e restauração pelo histórico', async ({ page }) => {
    await page.goto('/')
    const grid = page.getByTestId('catalog-grid')
    await expect(page.getByTestId('result-count')).toHaveText('36 NFTs encontrados')
    await expect(grid.getByTestId('nft-card')).toHaveCount(9)

    // Paginação compõe a URL.
    await page.getByRole('button', { name: 'Página 2' }).click()
    await expect(page).toHaveURL(/page=2/)
    await expect(page.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')
    await expect(grid.getByTestId('nft-card').first()).toContainText('#10')

    // Filtros combináveis; mudar filtro reinicia a paginação.
    let filters = await openFilters(page)
    await filters.getByLabel('Jungle Kings').check()
    await expect(page).toHaveURL(/collection=jungle-kings/)
    await expect(page).not.toHaveURL(/page=/)
    await filters.getByLabel('Comum').check()
    await closeFilters(page)
    await expect(page).toHaveURL(/rarity=common/)
    await expect(page.getByTestId('result-count')).toHaveText('6 NFTs encontrados')
    for (const card of await grid.getByTestId('nft-card').all()) {
      await expect(card).toContainText('Jungle Kings · Comum')
    }

    // Ordenação.
    await page.getByRole('combobox', { name: 'Ordenar por' }).click()
    await page.getByRole('option', { name: 'Maior preço' }).click()
    await expect(page).toHaveURL(/sort=price-desc/)
    await expect.poll(async () => prices(page)).toEqual([...(await prices(page))].sort((a, b) => b - a))
    expect((await prices(page)).length).toBe(6)

    // Busca (com debounce) combinada aos filtros.
    await page.getByRole('searchbox', { name: 'Buscar NFTs' }).fill('macaco')
    await expect(page).toHaveURL(/q=macaco/)
    await expect(page.getByTestId('result-count')).toHaveText(/NFTs? encontrados?/)
    for (const card of await grid.getByTestId('nft-card').all()) {
      await expect(card).toContainText(/Macaco Cool/)
    }

    // Refresh preserva tudo.
    await page.reload()
    await expect(page.getByRole('searchbox', { name: 'Buscar NFTs' })).toHaveValue('macaco')
    await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toContainText('Maior preço')
    filters = await openFilters(page)
    await expect(filters.getByLabel('Jungle Kings')).toBeChecked()
    await expect(filters.getByLabel('Comum')).toBeChecked()
    await closeFilters(page)

    // Histórico: voltar desfaz a ordenação (a busca usa replace) e depois os filtros.
    await page.goBack()
    await expect(page).not.toHaveURL(/sort=/)
    await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toContainText('Mais recentes')
    await page.goBack()
    await expect(page).not.toHaveURL(/rarity=/)
    await expect(page.getByTestId('result-count')).toHaveText('9 NFTs encontrados')
    await page.goBack()
    await expect(page).toHaveURL(/page=2/)
    await expect(grid.getByTestId('nft-card').first()).toContainText('#10')
    await page.goForward()
    await expect(page).toHaveURL(/collection=jungle-kings/)
  })

  test('filtro de disponibilidade e navegação para o detalhe', async ({ page }) => {
    await page.goto('/')
    const filters = await openFilters(page)
    await filters.getByLabel('Somente disponíveis').check()
    await closeFilters(page)
    await expect(page).toHaveURL(/available=true/)
    await expect(page.getByTestId('result-count')).toHaveText('35 NFTs encontrados')
    await expect(page.getByTestId('catalog-grid').getByText('Esgotado')).toHaveCount(0)

    await page.getByTestId('catalog-grid').getByRole('link', { name: 'Macaco Cool #03' }).click()
    await expect(page).toHaveURL(/\/nft\/ape-03/)
    await expect(page.getByRole('heading', { level: 1, name: 'Macaco Cool #03' })).toBeVisible()
  })

  test('resultado vazio por busca e limpeza dos filtros', async ({ page }) => {
    await page.goto('/?q=inexistente-xyz')
    await expect(page.getByRole('heading', { name: 'Nenhum NFT encontrado' })).toBeVisible()
    await page.getByRole('button', { name: 'Limpar filtros' }).last().click()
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
      await page.goto('/?q=dj')
      await page.getByRole('searchbox', { name: 'Buscar NFTs' }).fill('rei')
      await expect(page).toHaveURL(/q=rei/)
      const grid = page.getByTestId('catalog-grid')
      await expect(grid.getByTestId('nft-card').first()).toContainText('Rei da Selva')
      // Espera além da latência máxima: a resposta de "dj" já chegou e foi descartada.
      await page.waitForTimeout(3000)
      for (const card of await grid.getByTestId('nft-card').all()) {
        await expect(card).toContainText('Rei da Selva')
      }
      await expect(page.getByRole('searchbox', { name: 'Buscar NFTs' })).toHaveValue('rei')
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

  test('rota inexistente', async ({ page }) => {
    await page.goto('/rota/que-nao-existe')
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
    await page.getByRole('link', { name: 'Ir para o início' }).click()
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible()
  })
})
