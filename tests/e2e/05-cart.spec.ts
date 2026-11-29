import { addToCart, expect, login, test, USERS } from '../support/app'

test.describe('Carrinho', () => {
  test('quantidades, remoção, cupom e persistência após refresh e login', async ({ page }) => {
    await addToCart(page, 'ape-03', { quantity: 2 })
    await addToCart(page, 'ape-02')
    await page.goto('/cart')

    const items = page.getByTestId('cart-item')
    await expect(items).toHaveCount(2)
    await expect(page.getByTestId('summary-subtotal')).toHaveText('1,86 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('1,8642 ETH')

    // Alterar quantidade recalcula pela API.
    const first = items.filter({ hasText: 'Neon Vessel #003' })
    await first.getByRole('button', { name: 'Aumentar quantidade' }).click()
    await expect(first.getByTestId('quantity')).toHaveText('3')
    await expect(first.getByTestId('cart-line-total')).toHaveText('2,67 ETH')
    await expect(page.getByTestId('summary-subtotal')).toHaveText('2,75 ETH')

    // Cupom inválido e expirado.
    const coupon = page.getByLabel('Código promocional')
    await coupon.fill('NAOEXISTE')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByText('Cupom inválido.')).toBeVisible()
    await expect(coupon).toHaveAttribute('aria-invalid', 'true')
    await coupon.fill('EXPIRADO50')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByText('Este cupom expirou.')).toBeVisible()

    // Cupom válido: 10% de 2,75 = 0,275.
    await coupon.fill('ape10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByTestId('coupon-applied')).toContainText('APE10')
    await expect(page.getByTestId('summary-discount')).toHaveText('− 0,275 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('2,4792 ETH')

    // Refresh mantém itens, quantidades e cupom do visitante.
    await page.reload()
    await expect(items).toHaveCount(2)
    await expect(first.getByTestId('quantity')).toHaveText('3')
    await expect(page.getByTestId('summary-total')).toHaveText('2,4792 ETH')

    // Remover cupom e remover item.
    await page.getByTestId('coupon-applied').getByRole('button', { name: 'Remover' }).click()
    await expect(page.getByTestId('summary-total')).toHaveText('2,7542 ETH')
    await page.getByRole('button', { name: 'Remover Sage Nomad #002 do carrinho' }).click()
    await expect(items).toHaveCount(1)
    await expect(page.getByTestId('summary-total')).toHaveText('2,6742 ETH')

    // Autenticar preserva os itens do visitante.
    await login(page, USERS.ana, '/cart')
    await expect(items).toHaveCount(1)
    await expect(first.getByTestId('quantity')).toHaveText('3')
    await page.reload()
    await expect(first.getByTestId('quantity')).toHaveText('3')
  })

  test('respeita a disponibilidade por edição', async ({ page }) => {
    await addToCart(page, 'ape-03', { edition: 'gold', quantity: 2 })
    await page.goto('/cart')
    const row = page.getByTestId('cart-item')
    await expect(row).toContainText('Edição: 1/50')
    // Gold: limite de 2 por pedido.
    await expect(row.getByRole('button', { name: 'Aumentar quantidade' })).toBeDisabled()
    await row.getByRole('button', { name: 'Diminuir quantidade' }).click()
    await expect(row.getByTestId('quantity')).toHaveText('1')
    await expect(row.getByRole('button', { name: 'Diminuir quantidade' })).toBeDisabled()
  })

  test('carrinho vazio e checkout exige autenticação', async ({ page }) => {
    await page.goto('/cart')
    await expect(page.getByRole('heading', { name: 'Seu carrinho está vazio' })).toBeVisible()
    await addToCart(page, 'ape-02')
    await page.goto('/cart')
    await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2Fcheckout/)
  })
})
