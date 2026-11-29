import { expect, login, logout, mock, test, USERS } from '../support/app'

test.describe('Conta e sessão', () => {
  test('cadastro cria a conta, autentica e retorna ao fluxo anterior', async ({ page }) => {
    await page.goto('/signup?redirect=%2Fnft%2Fape-03')
    await page.getByLabel('Nome de usuário').fill('Carla Dias')
    await page.getByLabel('E-mail').fill('carla@jungle.test')
    await page.getByLabel('Senha', { exact: true }).fill('Senha@789')
    await page.getByLabel('Confirmar senha').fill('Senha@789')
    await page.getByRole('button', { name: 'Criar perfil' }).click()

    await expect(page).toHaveURL(/\/nft\/ape-03/)
    await expect(page.getByRole('link', { name: 'Minha conta: Carla Dias' })).toBeVisible()

    // A senha nunca fica em claro nos dados simulados nem no navegador.
    const state = await mock<{ users: { email: string; hasPlainPassword: boolean }[] }>(page, 'GET', '/state')
    expect(state.users.find((user) => user.email === 'carla@jungle.test')?.hasPlainPassword).toBe(false)
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))
    expect(stored).not.toContain('Senha@789')

    // Sessão recuperável após refresh.
    await page.reload()
    await expect(page.getByRole('link', { name: 'Minha conta: Carla Dias' })).toBeVisible()
  })

  test('cadastro valida campos e trata conflito de e-mail', async ({ page }) => {
    await page.goto('/signup')
    await page.getByRole('button', { name: 'Criar perfil' }).click()
    await expect(page.getByText('Informe o nome de usuário')).toBeVisible()
    await expect(page.getByText('Informe o e-mail')).toBeVisible()

    await page.getByLabel('Nome de usuário').fill('Outra Ana')
    await page.getByLabel('E-mail').fill(USERS.ana.email)
    await page.getByLabel('Senha', { exact: true }).fill('curta')
    await page.getByLabel('Confirmar senha').fill('diferente')
    await page.getByRole('button', { name: 'Criar perfil' }).click()
    await expect(page.getByText('A senha deve ter pelo menos 8 caracteres')).toBeVisible()
    await expect(page.getByText('As senhas não conferem')).toBeVisible()

    await page.getByLabel('Senha', { exact: true }).fill('Senha@789')
    await page.getByLabel('Confirmar senha').fill('Senha@789')
    await page.getByRole('button', { name: 'Criar perfil' }).click()
    // Erro 409 da API associado ao campo.
    const email = page.getByLabel('E-mail')
    await expect(page.getByText('Já existe uma conta com este e-mail.')).toBeVisible()
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(page).toHaveURL(/\/signup/)
  })

  test('login valida credenciais e fluxo privado redireciona e retorna', async ({ page }) => {
    // Acesso direto a tela privada sem sessão.
    await page.goto('/account/wallets')
    await expect(page).toHaveURL(/\/login\?redirect=/)

    await page.getByLabel('E-mail').fill(USERS.ana.email)
    await page.getByLabel('Senha').fill('senha-errada')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()

    await page.getByLabel('Senha').fill(USERS.ana.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page).toHaveURL(/\/account\/wallets/)
    await expect(page.getByRole('heading', { level: 1, name: 'Carteiras' })).toBeVisible()
  })

  test('expiração de sessão durante a navegação preserva o contexto para retomada', async ({ page }) => {
    // Relógio controlado: a sessão (8 h) expira ao avançar o tempo, sem esperar.
    await page.clock.install()
    await login(page, USERS.ana)
    await page.goto('/favorites')
    await expect(page.getByTestId('favorites-grid').getByTestId('nft-card')).toHaveCount(3)

    await page.clock.fastForward('09:00:00')
    await page.goto('/orders')
    await expect(page).toHaveURL(/\/login\?redirect=/)
    await expect(page.getByText('Sua sessão expirou. Entre novamente para continuar de onde parou.')).toBeVisible()

    await page.getByLabel('E-mail').fill(USERS.ana.email)
    await page.getByLabel('Senha').fill(USERS.ana.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page).toHaveURL(/\/orders$/)
    await expect(page.getByRole('heading', { name: 'Meus pedidos' })).toBeVisible()
  })

  test('expiração detectada em uma chamada com a tela privada aberta', async ({ page }) => {
    await login(page, USERS.ana, '/account/profile')
    await expect(page.getByRole('heading', { name: 'Perfil do colecionador' })).toBeVisible()
    await mock(page, 'POST', '/sessions/expire')

    await page.getByLabel('Nome de exibição').fill('Ana S.')
    await page.getByRole('button', { name: 'Salvar perfil' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2Faccount%2Fprofile&reason=expired/)
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  })

  test('logout e troca de usuário não expõem dados da sessão anterior', async ({ page }) => {
    await login(page, USERS.ana, '/favorites')
    const grid = page.getByTestId('favorites-grid')
    await expect(grid.getByTestId('nft-card')).toHaveCount(3)
    await expect(grid).toContainText('Sage Nomad #002')

    await logout(page)
    // Dados privados saíram do cache: a tela privada exige login de novo.
    await page.goto('/favorites')
    await expect(page).toHaveURL(/\/login/)

    await login(page, USERS.bruno, '/favorites')
    await expect(grid.getByTestId('nft-card')).toHaveCount(1)
    await expect(grid).toContainText('Emerald Ape #001')
    await expect(grid).not.toContainText('Sage Nomad #002')

    await page.goto('/account/wallets')
    await expect(page.getByTestId('wallet-primary')).toContainText('Ledger')
    await expect(page.getByTestId('wallet-primary')).not.toContainText('Principal')
  })
})
