import { expect, test } from '../support/app'

test.describe('Detalhe do NFT', () => {
  test('acesso direto mostra galeria, informações e edições', async ({ page }) => {
    await page.goto('/nft/ape-03')
    await expect(page.getByRole('heading', { level: 1, name: 'Neon Vessel #003' })).toBeVisible()
    await expect(page.getByTestId('detail-price')).toHaveText('0,89 ETH')
    await expect(page.getByTestId('edition-standard-info')).toHaveText('0,89 ETH · 8 disponíveis')

    // Galeria: trocar a miniatura troca a imagem principal.
    const main = page.getByTestId('gallery-main')
    await expect(main).toHaveAttribute('data-view', '0')
    await page.getByRole('button', { name: /Mostrar imagem 2 de 4/ }).click()
    await expect(main).toHaveAttribute('data-view', '1')
    await expect(main).toHaveAttribute('src', '/nfts/baron-1-480.webp')
    await expect(main).toHaveAttribute('alt', /close do rosto/)

    // Troca de edição reflete na URL e no preço.
    await page.getByRole('radio', { name: /^1\/50/ }).check()
    await expect(page).toHaveURL(/edition=gold/)
    await expect(page.getByTestId('detail-price')).toHaveText('2,225 ETH')
  })

  test('NFT inexistente', async ({ page }) => {
    await page.goto('/nft/nao-existe')
    await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible()
    await page.getByRole('link', { name: 'Voltar ao catálogo' }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('edição indisponível pedida na URL cai para a primeira disponível', async ({ page }) => {
    await page.goto('/nft/ape-12?edition=gold')
    await expect(page.getByText('A edição 1/50 está indisponível. Mostrando Aberta.')).toBeVisible()
    await expect(page.getByRole('radio', { name: '1/50 — esgotada' })).toBeDisabled()
    await expect(page.getByRole('radio', { name: /^1\/50/ })).toBeDisabled()
    await expect(page.getByRole('radio', { name: /^Aberta/ })).toBeChecked()
  })

  test('NFT esgotado não pode ser comprado', async ({ page }) => {
    await page.goto('/nft/ape-07')
    await expect(page.getByText('Este NFT está esgotado no momento.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Comprar', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Adicionar ao carrinho' })).toBeDisabled()
  })

  test('limite de quantidade por pedido', async ({ page }) => {
    await page.goto('/nft/ape-03?edition=gold')
    await expect(page.getByTestId('quantity-limit')).toContainText('Limite de 2 por pedido')
    const plus = page.getByRole('button', { name: 'Aumentar quantidade' })
    await plus.click()
    await expect(page.getByTestId('quantity')).toHaveText('2')
    await expect(plus).toBeDisabled()

    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()
    await expect(page.getByTestId('cart-count')).toHaveText('2')
    await expect(page.getByText('Você já tem no carrinho o limite de 2 unidade(s) desta edição.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Adicionar ao carrinho' })).toBeDisabled()
  })
})
