import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Outlet, useNavigate } from '@tanstack/react-router'
import { CircleAlert, Download, Heart, ImageIcon, LogOut, MapPin, ReceiptText, ShoppingCart, Tag, User as UserIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { signOut } from '@/auth/session'
import { useAuth } from '@/auth/session-store'
import { Field, inputClass, PasswordField, TextField } from '@/components/FormField'
import { ErrorState, Notice } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  NETWORKS,
  networkIdSchema,
  passwordChangeInputSchema,
  profileInputSchema,
  WALLET_SLOT_LABEL,
  walletInputSchema,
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
  const handleLogout = async () => {
    await signOut()
    toast.success('Você saiu da sua conta.')
    await navigate({ to: '/' })
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7 md:grid-cols-[250px_minmax(0,1fr)] lg:grid-cols-[310px_minmax(0,1fr)]">
      <nav aria-label="Meu perfil" className="min-w-0 self-start bg-gradient-to-br from-card to-secondary pt-5">
        <p className="px-2.5 pb-1 text-lg font-bold">Meu perfil</p>
        <ul className="flex overflow-x-auto md:block">
          {ACCOUNT_NAV.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className={cn(navRow, 'text-highlight hover:text-foreground data-[status=active]:border-primary data-[status=active]:font-bold')}>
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
    defaultValues: { name: user?.name ?? '', username: user?.username ?? '', email: user?.email ?? '' },
  })
  const errors = form.formState.errors
  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    update.mutate(values, {
      onSuccess: (saved) => {
        form.reset({ name: saved.name, username: saved.username, email: saved.email })
        toast.success('Perfil atualizado.')
        announce('Perfil atualizado.')
      },
      onError: (error) => setFormError(applyApiErrors(form, error, ['name', 'username', 'email'])),
    })
  })
  return (
    <section aria-label="Dados do colecionador">
      <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
        <form onSubmit={onSubmit} noValidate className="contents">
          {formError ? <Notice tone="error" className="sm:col-span-2">{formError}</Notice> : null}
          <TextField label="Nome de exibição" required autoComplete="name" error={errors.name?.message} {...form.register('name')} />
          <TextField label="Nome de usuário" required autoComplete="username" spellCheck={false} error={errors.username?.message} {...form.register('username')} />
          <TextField label="E-mail" required type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
          <div className="sm:row-span-2">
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
      <h1 className="text-base">Perfil do colecionador</h1>
      <ProfileForm />
      <PasswordForm />
    </div>
  )
}

function WalletDialog({ slot, wallet, onClose, opener }: { slot: WalletSlot; wallet: Wallet | undefined; onClose: () => void; opener: HTMLElement | null }) {
  const save = useSaveWallet()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({
    resolver: zodResolver(walletInputSchema),
    defaultValues: { slot, label: wallet?.label ?? '', address: wallet?.address ?? '', network: wallet?.network ?? ('ethereum' as const) },
  })
  const errors = form.formState.errors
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
        onError: (error) => setFormError(applyApiErrors(form, error, ['label', 'address', 'network'])),
      },
    )
  })
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* Sem <DialogTrigger>, o Radix não sabe para onde devolver o foco: fazemos isso aqui. */}
      <DialogContent
        className="rounded-none border-0 border-b-[10px] border-primary bg-card"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          opener?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {wallet ? 'Editar' : 'Cadastrar'} carteira {WALLET_SLOT_LABEL[slot].toLowerCase()}
          </DialogTitle>
          <DialogDescription>O endereço é usado apenas na simulação de compra.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-5">
          {formError ? <Notice tone="error">{formError}</Notice> : null}
          <TextField label="Apelido da carteira" required error={errors.label?.message} {...form.register('label')} />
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
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : 'Salvar carteira'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function WalletsPage() {
  useTitle('Carteiras')
  const wallets = useWallets()
  const [editing, setEditing] = useState<WalletSlot | null>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const slots: WalletSlot[] = ['primary', 'secondary']

  return (
    <div className="grid gap-8">
      <div>
        <h1 className="sr-only">Carteiras</h1>
        <p className="text-sm tracking-wide text-muted-foreground">Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.</p>
      </div>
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
            return (
              <section key={slot} aria-labelledby={`wallet-${slot}`} className="grid gap-3" data-testid={`wallet-${slot}`}>
                <div className="flex items-center justify-between gap-4">
                  <h2 id={`wallet-${slot}`} className="text-base">
                    Carteira {slotLabel}
                  </h2>
                  <button
                    type="button"
                    className="text-base font-medium text-highlight underline-offset-4 hover:underline"
                    aria-label={`${wallet ? 'Editar' : 'Cadastrar'} carteira ${slotLabel}`}
                    onClick={(event) => {
                      openerRef.current = event.currentTarget
                      setEditing(slot)
                    }}
                  >
                    {wallet ? 'Editar' : 'Adicionar'}
                  </button>
                </div>
                {wallet ? (
                  <dl className="grid gap-x-7 gap-y-4 bg-card p-5 text-[15px] sm:grid-cols-2">
                    <div>
                      <dt className="text-sm text-subtle">Apelido da carteira</dt>
                      <dd className="font-bold">{wallet.label}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-subtle">Rede</dt>
                      <dd>Rede padrão: {NETWORKS[wallet.network].label}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-sm text-subtle">Endereço da carteira</dt>
                      <dd className="break-all text-muted-foreground">{wallet.address}</dd>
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
      {editing ? <WalletDialog slot={editing} wallet={wallets.data?.find((candidate) => candidate.slot === editing)} onClose={() => setEditing(null)} opener={openerRef.current} /> : null}
    </div>
  )
}
