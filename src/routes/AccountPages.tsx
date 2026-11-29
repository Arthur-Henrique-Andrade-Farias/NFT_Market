import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { CircleAlert, Download, Heart, ImageIcon, LogOut, MapPin, ReceiptText, ShoppingCart, Tag, User as UserIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { signOut } from '@/auth/session'
import { useAuth } from '@/auth/session-store'
import { Field, inputClass, PasswordField, TextField } from '@/components/FormField'
import { MobileTopBar } from '@/components/layout/MobileTopBar'
import { ErrorState, Notice } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  NETWORKS,
  networkIdSchema,
  passwordChangeInputSchema,
  profileInputSchema,
  WALLET_PROVIDER_LABEL,
  WALLET_SLOT_LABEL,
  walletInputSchema,
  walletProviderSchema,
  type Wallet,
  type WalletSlot,
} from '@/contracts'
import { useChangePassword, useSaveWallet, useUpdateAvatar, useUpdateProfile, useWallets } from '@/features/account'
import { announce } from '@/lib/announcer'
import { errorMessage, toApiError } from '@/lib/api-error'
import { applyApiErrors } from '@/lib/form-errors'
import { toast } from '@/lib/notify'
import { useTitle } from '@/lib/use-title'
import { cn } from '@/lib/utils'

const ACCOUNT_NAV = [
  { to: '/account/profile', label: 'Dados do perfil', icon: UserIcon },
  { to: '/account/wallets', label: 'Carteiras', icon: MapPin },
  { to: '/orders', label: 'Pedidos', icon: ReceiptText },
  { to: '/favorites', label: 'Lista de interesse', icon: Heart },
] as const

// Itens do layout que estão fora do escopo da entrega: visíveis, mas sem navegação.
const UNAVAILABLE_NAV = [
  { label: 'Atividade', icon: ShoppingCart },
  { label: 'Ofertas', icon: Tag },
  { label: 'Arquivos baixados', icon: Download },
  { label: 'Suporte', icon: CircleAlert },
]

const navRow = 'flex items-center gap-4 border-l-[6px] border-transparent px-3 py-3 text-[15px] tracking-wide whitespace-nowrap'

export function AccountLayout() {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const listRef = useRef<HTMLUListElement>(null)
  // No mobile o menu é uma faixa que rola para o lado: mantenho a seção atual à vista.
  // Rolo só a faixa (e não a página), para não tirar a pessoa do topo da tela.
  useEffect(() => {
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!list || !current || list.scrollWidth <= list.clientWidth) return
    list.scrollTo({ left: current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2 })
  }, [pathname])
  const handleLogout = async () => {
    await signOut()
    toast.success('Você saiu da sua conta.')
    await navigate({ to: '/' })
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7 md:grid-cols-[250px_minmax(0,1fr)] lg:grid-cols-[310px_minmax(0,1fr)]">
      <nav aria-label="Meu perfil" className="min-w-0 self-start bg-gradient-to-br from-card to-secondary pt-5">
        <p className="px-2.5 pb-1 text-lg font-bold">Meu perfil</p>
        <ul ref={listRef} className="relative flex overflow-x-auto md:block">
          {ACCOUNT_NAV.map((item) => (
            <li key={item.to}>
              <Link to={item.to} activeOptions={{ exact: true }} className={cn(navRow, 'text-highlight hover:text-foreground data-[status=active]:border-primary data-[status=active]:font-bold')}>
                <item.icon aria-hidden="true" className="size-[18px]" />
                {item.label}
              </Link>
            </li>
          ))}
          {UNAVAILABLE_NAV.map((item) => (
            <li key={item.label} className="hidden md:block">
              <span aria-disabled="true" title="Indisponível nesta demonstração" className={cn(navRow, 'cursor-not-allowed text-subtle')}>
                <item.icon aria-hidden="true" className="size-[18px]" />
                {item.label}
                <span className="sr-only"> (indisponível nesta demonstração)</span>
              </span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={handleLogout} className={cn(navRow, 'mt-0 w-full border-t border-l-0 border-t-border px-4 font-bold text-highlight hover:text-foreground')}>
          <LogOut aria-hidden="true" className="size-[18px]" />
          Sair da conta
        </button>
      </nav>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  )
}

function AvatarSection() {
  const { user } = useAuth()
  const updateAvatar = useUpdateAvatar()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const save = (dataUrl: string | null) =>
    updateAvatar.mutate(dataUrl, {
      onSuccess: () => {
        toast.success(dataUrl ? 'Avatar atualizado.' : 'Avatar removido.')
        announce(dataUrl ? 'Avatar atualizado.' : 'Avatar removido.')
      },
      onError: (failure) => setError(toApiError(failure).fields.avatar ?? errorMessage(failure)),
    })

  const onFile = (file: File | undefined) => {
    setError(null)
    if (!file) return
    if (!AVATAR_TYPES.includes(file.type)) return setError('Use uma imagem PNG, JPG ou WebP.')
    if (file.size > AVATAR_MAX_BYTES) return setError('A imagem deve ter no máximo 512 KB.')
    const reader = new FileReader()
    reader.onload = () => save(String(reader.result))
    reader.onerror = () => setError('Não foi possível ler o arquivo.')
    reader.readAsDataURL(file)
  }

  if (!user) return null
  const initials = user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  return (
    <section aria-label="Avatar" className="grid content-start gap-3">
      <h2 className="text-[15px] font-normal">Avatar</h2>
      <div className="flex flex-wrap items-center gap-6">
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={`Avatar de ${user.name}`} width={50} height={50} className="size-[50px] rounded-full object-cover" data-testid="avatar-image" />
        ) : (
          <span role="img" aria-label={`Sem avatar — iniciais ${initials}`} className="grid size-[50px] place-items-center rounded-full bg-secondary text-highlight" data-testid="avatar-initials">
            <ImageIcon aria-hidden="true" className="size-5" />
            <span className="sr-only">{initials}</span>
          </span>
        )}
        <input
          ref={inputRef}
          id="avatar-file"
          type="file"
          accept={AVATAR_TYPES.join(',')}
          className="sr-only"
          aria-describedby={error ? 'avatar-error' : 'avatar-hint'}
          onChange={(event) => {
            onFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <Button asChild className="h-10 px-6">
          <label htmlFor="avatar-file" tabIndex={0} onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && inputRef.current?.click()}>
            {updateAvatar.isPending ? 'Enviando…' : 'Alterar'}
          </label>
        </Button>
        {user.avatarUrl ? (
          <button type="button" className="text-sm underline-offset-4 hover:underline disabled:opacity-50" disabled={updateAvatar.isPending} onClick={() => save(null)}>
            Remover
          </button>
        ) : null}
      </div>
      <p id="avatar-hint" className="text-xs text-subtle">PNG, JPG ou WebP até 512 KB.</p>
      {error ? (
        <p id="avatar-error" role="alert" className="text-sm font-medium text-destructive">⚠ {error}</p>
      ) : null}
    </section>
  )
}

function ProfileForm() {
  const { user } = useAuth()
  const update = useUpdateProfile()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({
    resolver: zodResolver(profileInputSchema),
    defaultValues: { name: user?.name ?? '', username: user?.username ?? '', email: user?.email ?? '', ensName: user?.ensName ?? '' },
  })
  const errors = form.formState.errors
  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    update.mutate(values, {
      onSuccess: (saved) => {
        form.reset({ name: saved.name, username: saved.username, email: saved.email, ensName: saved.ensName })
        toast.success('Perfil atualizado.')
        announce('Perfil atualizado.')
      },
      onError: (error) => setFormError(applyApiErrors(form, error, ['name', 'username', 'email', 'ensName'])),
    })
  })
  return (
    <section aria-label="Dados do colecionador">
      <div className="grid gap-x-7 gap-y-6 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
        <form onSubmit={onSubmit} noValidate className="contents">
          {formError ? <Notice tone="error" className="sm:col-span-2">{formError}</Notice> : null}
          <TextField label="Nome de exibição" required autoComplete="name" error={errors.name?.message} {...form.register('name')} />
          <TextField label="Nome de usuário" required autoComplete="username" spellCheck={false} error={errors.username?.message} {...form.register('username')} />
          <TextField label="E-mail" required type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
          <EnsField label="Nome ENS" error={errors.ensName?.message} inputProps={form.register('ensName')} />
          <div className="sm:col-start-2 sm:row-start-3">
            <AvatarSection />
          </div>
          <Button type="submit" className="h-10 justify-self-start px-9" disabled={update.isPending}>
            {update.isPending ? 'Salvando…' : 'Salvar perfil'}
          </Button>
        </form>
      </div>
    </section>
  )
}

function PasswordForm() {
  const change = useChangePassword()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({ resolver: zodResolver(passwordChangeInputSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } })
  const errors = form.formState.errors
  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    change.mutate(values, {
      onSuccess: () => {
        form.reset()
        toast.success('Senha alterada.')
        announce('Senha alterada.')
      },
      onError: (error) => setFormError(applyApiErrors(form, error, ['currentPassword', 'newPassword'])),
    })
  })
  return (
    <section aria-labelledby="password-title">
      <h2 id="password-title" className="text-base">Alterar senha</h2>
      <form onSubmit={onSubmit} noValidate className="mt-5 grid max-w-[417px] gap-5">
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <PasswordField label="Senha atual" autoComplete="current-password" error={errors.currentPassword?.message} {...form.register('currentPassword')} />
        <PasswordField label="Nova senha" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." error={errors.newPassword?.message} {...form.register('newPassword')} />
        <PasswordField label="Confirmar nova senha" autoComplete="new-password" error={errors.confirmPassword?.message} {...form.register('confirmPassword')} />
        <Button type="submit" className="mt-2 h-10 justify-self-start px-9" disabled={change.isPending}>
          {change.isPending ? 'Alterando…' : 'Alterar senha'}
        </Button>
      </form>
    </section>
  )
}

export function ProfilePage() {
  useTitle('Perfil')
  return (
    <div className="grid gap-8">
      <MobileTopBar title="Meu perfil" />
      <h1 className="text-base">Perfil do colecionador</h1>
      <ProfileForm />
      <PasswordForm />
    </div>
  )
}

/** Sufixo fixo do nome ENS, como o seletor ".eth" do layout. */
function EnsField({ label, error, inputProps }: { label: string; error?: string; inputProps: React.ComponentProps<'input'> }) {
  return (
    <Field label={label} error={error} hint="Opcional.">
      {(aria) => (
        <div className="flex gap-2.5">
          <span aria-hidden="true" className="grid h-10 w-[78px] shrink-0 place-items-center rounded-[3px] border border-border text-[15px]">
            .eth
          </span>
          <input {...aria} spellCheck={false} autoComplete="off" className={cn(inputClass, 'min-w-0 flex-1 rounded-[3px] border px-3 outline-none focus-visible:border-ring aria-invalid:border-destructive')} {...inputProps} />
        </div>
      )}
    </Field>
  )
}

function WalletForm({ slot, wallet, onClose }: { slot: WalletSlot; wallet: Wallet | undefined; onClose: () => void }) {
  const save = useSaveWallet()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({
    resolver: zodResolver(walletInputSchema),
    defaultValues: {
      slot,
      label: wallet?.label ?? '',
      address: wallet?.address ?? '',
      network: wallet?.network ?? ('ethereum' as const),
      provider: wallet?.provider ?? ('metamask' as const),
      ens: wallet?.ens ?? '',
    },
  })
  const errors = form.formState.errors
  const slotLabel = WALLET_SLOT_LABEL[slot].toLowerCase()
  const onSubmit = form.handleSubmit((input) => {
    setFormError(null)
    save.mutate(
      { input, walletId: wallet?.id },
      {
        onSuccess: () => {
          toast.success(wallet ? 'Carteira atualizada.' : 'Carteira cadastrada.')
          announce(wallet ? 'Carteira atualizada.' : 'Carteira cadastrada.')
          onClose()
        },
        onError: (error) => setFormError(applyApiErrors(form, error, ['label', 'address', 'network', 'provider', 'ens'])),
      },
    )
  })
  return (
    <form onSubmit={onSubmit} noValidate aria-label={`${wallet ? 'Editar' : 'Cadastrar'} carteira ${slotLabel}`} className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
      {formError ? <Notice tone="error" className="sm:col-span-2">{formError}</Notice> : null}
      <TextField label="Apelido da carteira" required autoFocus error={errors.label?.message} {...form.register('label')} />
      <Field label="Rede" required error={errors.network?.message}>
        {(aria) => (
          <Controller
            control={form.control}
            name="network"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger {...aria} className={cn(inputClass, 'w-full data-[size=default]:h-10')}>
                  <SelectValue placeholder="Selecione uma rede" />
                </SelectTrigger>
                <SelectContent>
                  {networkIdSchema.options.map((network) => (
                    <SelectItem key={network} value={network}>
                      {NETWORKS[network].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Field>
      <TextField label="Endereço da carteira" required placeholder="Endereço 0x da carteira" autoComplete="off" spellCheck={false} error={errors.address?.message} {...form.register('address')} />
      <Field label="Tipo de carteira" required error={errors.provider?.message}>
        {(aria) => (
          <Controller
            control={form.control}
            name="provider"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger {...aria} className={cn(inputClass, 'w-full data-[size=default]:h-10')}>
                  <SelectValue placeholder="Selecione uma carteira" />
                </SelectTrigger>
                <SelectContent>
                  {walletProviderSchema.options.map((provider) => (
                    <SelectItem key={provider} value={provider}>
                      {WALLET_PROVIDER_LABEL[provider]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Field>
      <EnsField label="Nome ENS" error={errors.ens?.message} inputProps={form.register('ens')} />
      <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
        <Button type="submit" className="h-10 px-4" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar carteira'}
        </Button>
        <Button type="button" variant="outline" className="h-10 border-primary" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

export function WalletsPage() {
  useTitle('Carteiras')
  const wallets = useWallets()
  const [editing, setEditing] = useState<WalletSlot | null>(null)
  const slots: WalletSlot[] = ['primary', 'secondary']
  // Ao fechar o formulário, o foco volta para o botão que o abriu (ele é recriado ao fechar).
  const close = (slot: WalletSlot) => {
    setEditing(null)
    requestAnimationFrame(() => document.getElementById(`wallet-${slot}-action`)?.focus())
  }

  return (
    <div className="grid gap-8">
      <MobileTopBar title="Carteiras" />
      <h1 className="sr-only">Carteiras</h1>
      {wallets.isPending ? (
        <div className="grid gap-8" aria-busy="true" aria-label="Carregando carteiras">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : wallets.isError ? (
        <ErrorState error={wallets.error} onRetry={() => void wallets.refetch()} />
      ) : (
        <div className="grid gap-10">
          {slots.map((slot) => {
            const wallet = wallets.data.find((candidate) => candidate.slot === slot)
            const slotLabel = WALLET_SLOT_LABEL[slot].toLowerCase()
            const open = editing === slot
            return (
              <section key={slot} aria-labelledby={`wallet-${slot}`} className="grid gap-4" data-testid={`wallet-${slot}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 id={`wallet-${slot}`} className="text-base">
                      Carteira {slotLabel}
                    </h2>
                    {slot === 'primary' ? (
                      <p className="mt-1 text-sm tracking-wide text-muted-foreground">Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.</p>
                    ) : null}
                  </div>
                  {open ? null : (
                    <button
                      type="button"
                      className="shrink-0 text-base font-medium text-highlight underline-offset-4 hover:underline"
                      aria-label={`${wallet ? 'Editar' : 'Cadastrar'} carteira ${slotLabel}`}
                      id={`wallet-${slot}-action`}
                      onClick={() => setEditing(slot)}
                    >
                      {wallet ? 'Editar' : 'Adicionar'}
                    </button>
                  )}
                </div>
                {open ? (
                  <WalletForm slot={slot} wallet={wallet} onClose={() => close(slot)} />
                ) : wallet ? (
                  <dl className="grid gap-x-7 gap-y-4 bg-card p-5 text-[15px] sm:grid-cols-2">
                    <div>
                      <dt className="text-sm text-subtle">Apelido da carteira</dt>
                      <dd className="font-bold">{wallet.label}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-subtle">Rede</dt>
                      <dd>Rede padrão: {NETWORKS[wallet.network].label}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-subtle">Endereço da carteira</dt>
                      <dd className="break-all text-muted-foreground">{wallet.address}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-subtle">Tipo de carteira</dt>
                      <dd>
                        {WALLET_PROVIDER_LABEL[wallet.provider]}
                        {wallet.ens ? ` · ${wallet.ens}.eth` : ''}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm tracking-wide text-muted-foreground">Você ainda não adicionou uma carteira {slotLabel}.</p>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
