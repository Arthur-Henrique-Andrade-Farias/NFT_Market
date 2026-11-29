import { expect, login, logout, test, USERS } from '../support/app'

// PNG 1x1 válido.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test.describe('Perfil e carteiras', () => {
  test('edição de perfil persiste e trata erros de validação e conflito', async ({ page }) => {
    await login(page, USERS.ana, '/account/profile')
    const profile = page.getByRole('region', { name: 'Dados do colecionador' })
    await expect(profile.getByLabel('Nome de usuário')).toHaveValue('ana.souza')

    await profile.getByLabel('Nome de exibição').fill('An')
    await profile.getByLabel('Nome de usuário').fill('Ana Souza')
    await profile.getByRole('button', { name: 'Salvar perfil' }).click()
    await expect(profile.getByText('Informe o nome de exibição')).toBeVisible()
    await expect(profile.getByText('Use letras minúsculas, números, ponto, hífen ou sublinhado')).toBeVisible()

    // Conflitos devolvidos pela API (e-mail e nome de usuário do Bruno).
    await profile.getByLabel('Nome de exibição').fill('Ana Souza Lima')
    await profile.getByLabel('Nome de usuário').fill('bruno.lima')
    await profile.getByRole('button', { name: 'Salvar perfil' }).click()
    await expect(profile.getByText('Este nome de usuário já está em uso.')).toBeVisible()
    await profile.getByLabel('Nome de usuário').fill('ana.lima')
    await profile.getByLabel('E-mail').fill(USERS.bruno.email)
    await profile.getByRole('button', { name: 'Salvar perfil' }).click()
    await expect(profile.getByText('Este e-mail já está em uso.')).toBeVisible()
    await expect(profile.getByLabel('E-mail')).toHaveAttribute('aria-invalid', 'true')

    await profile.getByLabel('E-mail').fill('ana.lima@jungle.test')
    await profile.getByLabel('Nome ENS').fill('ana-lima')
    await profile.getByRole('button', { name: 'Salvar perfil' }).click()
    await expect(page.getByRole('link', { name: 'Minha conta: Ana Souza Lima' })).toBeVisible()

    await page.reload()
    await expect(profile.getByLabel('Nome de exibição')).toHaveValue('Ana Souza Lima')
    await expect(profile.getByLabel('Nome de usuário')).toHaveValue('ana.lima')
    await expect(profile.getByLabel('E-mail')).toHaveValue('ana.lima@jungle.test')
    await expect(profile.getByLabel('Nome ENS')).toHaveValue('ana-lima')
  })

  test('avatar: validação do arquivo, envio, persistência e remoção', async ({ page }) => {
    await login(page, USERS.ana, '/account/profile')
    await expect(page.getByTestId('avatar-initials')).toContainText('AS')
    const input = page.locator('#avatar-file')

    await input.setInputFiles({ name: 'doc.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
    await expect(page.getByText('Use uma imagem PNG, JPG ou WebP.')).toBeVisible()
    await input.setInputFiles({ name: 'grande.png', mimeType: 'image/png', buffer: Buffer.alloc(600 * 1024, 1) })
    await expect(page.getByText('A imagem deve ter no máximo 512 KB.')).toBeVisible()

    await input.setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: PNG })
    await expect(page.getByTestId('avatar-image')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('avatar-image')).toHaveAttribute('src', /^data:image\/png;base64,/)

    await page.getByRole('region', { name: 'Avatar' }).getByRole('button', { name: 'Remover' }).click()
    await expect(page.getByTestId('avatar-initials')).toBeVisible()
  })

  test('alteração de senha valida e passa a valer no próximo login', async ({ page }) => {
    await login(page, USERS.bruno, '/account/profile')
    const form = page.getByRole('region', { name: 'Alterar senha' })

    await form.getByLabel('Senha atual').fill('errada')
    await form.getByLabel('Nova senha', { exact: true }).fill('NovaSenha1')
    await form.getByLabel('Confirmar nova senha').fill('Diferente1')
    await form.getByRole('button', { name: 'Alterar senha' }).click()
    await expect(form.getByText('As senhas não conferem')).toBeVisible()

    await form.getByLabel('Confirmar nova senha').fill('NovaSenha1')
    await form.getByRole('button', { name: 'Alterar senha' }).click()
    // Erro devolvido pela API no campo.
    await expect(form.getByText('Senha atual incorreta.')).toBeVisible()

    await form.getByLabel('Senha atual').fill(USERS.bruno.password)
    await form.getByRole('button', { name: 'Alterar senha' }).click()
    await expect(form.getByLabel('Senha atual')).toHaveValue('')

    await logout(page)
    await page.goto('/login')
    await page.getByLabel('E-mail').fill(USERS.bruno.email)
    await page.getByLabel('Senha').fill(USERS.bruno.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()
    await page.getByLabel('Senha').fill('NovaSenha1')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('link', { name: 'Minha conta: Bruno Lima' })).toBeVisible()
  })

  test('carteiras: cadastro da secundária e edição da principal com validação', async ({ page }) => {
    await login(page, USERS.bruno, '/account/wallets')
    const secondary = page.getByTestId('wallet-secondary')
    await expect(secondary).toContainText('Você ainda não adicionou uma carteira secundária.')

    await secondary.getByRole('button', { name: 'Cadastrar carteira secundária' }).click()
    const form = page.getByRole('form', { name: 'Cadastrar carteira secundária' })
    await expect(form.getByLabel('Apelido da carteira')).toBeFocused()
    await form.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(form.getByText('Informe um apelido para a carteira')).toBeVisible()
    await expect(form.getByText('Endereço deve começar com 0x e ter 40 caracteres hexadecimais')).toBeVisible()

    // Endereço já usado por outro usuário: conflito 409 da API.
    await form.getByLabel('Apelido da carteira').fill('Hot wallet')
    await form.getByLabel('Endereço da carteira').fill('0xA11ce00000000000000000000000000000000002')
    await form.getByLabel('Nome ENS').fill('Nome Inválido')
    await form.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(form.getByText('Use letras minúsculas, números ou hífen')).toBeVisible()
    await form.getByLabel('Nome ENS').fill('bruno-hot')
    await form.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(form.getByText('Este endereço já está cadastrado.')).toBeVisible()

    await form.getByLabel('Endereço da carteira').fill('0xB0b0000000000000000000000000000000000002')
    await form.getByRole('combobox', { name: 'Rede' }).click()
    await page.getByRole('option', { name: 'Base' }).click()
    await form.getByRole('combobox', { name: 'Tipo de carteira' }).click()
    await page.getByRole('option', { name: 'WalletConnect' }).click()
    await form.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(form).toBeHidden()
    await expect(secondary).toContainText('Hot wallet')
    await expect(secondary).toContainText('Rede padrão: Base')
    await expect(secondary).toContainText('WalletConnect · bruno-hot.eth')

    // Edição da principal; cancelar devolve o foco ao botão.
    const primary = page.getByTestId('wallet-primary')
    const editButton = primary.getByRole('button', { name: 'Editar carteira principal' })
    await editButton.click()
    const edit = page.getByRole('form', { name: 'Editar carteira principal' })
    await expect(edit.getByLabel('Apelido da carteira')).toHaveValue('Ledger')
    await edit.getByRole('button', { name: 'Cancelar' }).click()
    await expect(edit).toBeHidden()
    await expect(editButton).toBeFocused()

    await editButton.click()
    await edit.getByLabel('Apelido da carteira').fill('Ledger Nano')
    await edit.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(primary).toContainText('Ledger Nano')

    await page.reload()
    await expect(primary).toContainText('Ledger Nano')
    await expect(secondary).toContainText('Hot wallet')
  })

  test('o menu "Meu perfil" continua visível em todas as seções e marca a atual', async ({ page }) => {
    await login(page, USERS.ana, '/account/profile')
    const menu = page.getByRole('navigation', { name: 'Meu perfil' })
    const sections = [
      { link: 'Carteiras', url: /\/account\/wallets$/ },
      { link: 'Pedidos', url: /\/orders$/ },
      { link: 'Lista de interesse', url: /\/favorites$/ },
      { link: 'Dados do perfil', url: /\/account\/profile$/ },
    ]
    for (const section of sections) {
      await menu.getByRole('link', { name: section.link }).click()
      await expect(page).toHaveURL(section.url)
      await expect(menu).toBeVisible()
      // Só a seção aberta fica marcada como atual.
      await expect(menu.locator('[aria-current="page"]')).toHaveCount(1)
      await expect(menu.getByRole('link', { name: section.link })).toHaveAttribute('aria-current', 'page')
    }
  })
})
