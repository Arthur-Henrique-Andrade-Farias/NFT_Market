import { expect, login, setScenario, test, toasts, USERS } from '../support/app'

test.describe('Favoritos', () => {
  test('visitante é levado ao login ao favoritar', async ({ page }) => {
    await page.goto('/nft/ape-03')
    await page.getByRole('button', { name: 'Adicionar Neon Vessel #003 aos favoritos' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2Fnft%2Fape-03/)
  })

  test('favoritar e desfavoritar persiste para o usuário autenticado', async ({ page }) => {
    await login(page, USERS.ana, '/nft/ape-03')
    const add = page.getByRole('button', { name: 'Adicionar Neon Vessel #003 aos favoritos' })
    await add.click()
    const remove = page.getByRole('button', { name: 'Remover Neon Vessel #003 dos favoritos' })
    await expect(remove).toHaveAttribute('aria-pressed', 'true')

    await page.reload()
    await expect(remove).toHaveAttribute('aria-pressed', 'true')
    await page.goto('/favorites')
    await expect(page.getByTestId('favorites-grid').getByTestId('nft-card')).toHaveCount(4)

    await page.getByTestId('favorites-grid').getByRole('button', { name: 'Remover Neon Vessel #003 dos favoritos' }).click()
    await expect(page.getByTestId('favorites-grid').getByTestId('nft-card')).toHaveCount(3)
    await page.reload()
    await expect(page.getByTestId('favorites-grid').getByTestId('nft-card')).toHaveCount(3)
  })

  test.describe('cenário: falha na mutation', () => {
    test.use({ scenario: 'favorites-error' })

    test('atualização otimista é desfeita na falha e funciona após recuperar', async ({ page }) => {
      await login(page, USERS.ana, '/nft/ape-03')
      // Atrasa a resposta para observar o estado otimista antes do erro.
      await page.evaluate(() =>
        fetch('/api/__mock/scenario', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patch: { latency: { mode: 'fixed', minMs: 800, maxMs: 800 } } }),
        }),
      )
      const add = page.getByRole('button', { name: 'Adicionar Neon Vessel #003 aos favoritos' })
      await add.click()
      // Otimista: muda na hora, antes da resposta.
      await expect(page.getByRole('button', { name: 'Remover Neon Vessel #003 dos favoritos' })).toHaveAttribute('aria-pressed', 'true')
      // Rollback: a API falhou (500) e o estado volta.
      await expect(add).toHaveAttribute('aria-pressed', 'false')
      await expect(toasts(page).filter({ hasText: 'Não foi possível atualizar os favoritos de Neon Vessel #003.' })).toBeVisible()

      // Recuperação: com a API saudável a mesma ação persiste.
      await setScenario(page, 'instant')
      await add.click()
      await expect(page.getByRole('button', { name: 'Remover Neon Vessel #003 dos favoritos' })).toHaveAttribute('aria-pressed', 'true')
      await page.reload()
      await expect(page.getByRole('button', { name: 'Remover Neon Vessel #003 dos favoritos' })).toHaveAttribute('aria-pressed', 'true')
    })
  })
})
