import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Outlet } from '@tanstack/react-router'
import { Pencil, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from '@/lib/notify'
import { useAuth } from '@/auth/session-store'
import { Field, TextField } from '@/components/FormField'
import { ErrorState, Notice } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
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
import { useTitle } from '@/lib/use-title'

const ACCOUNT_NAV = [
  { to: '/account/profile', label: 'Perfil' },
  { to: '/account/wallets', label: 'Carteiras' },
  { to: '/orders', label: 'Pedidos' },
  { to: '/favorites', label: 'Favoritos' },
] as const

export function AccountLayout() {
  return (
    <div className="grid gap-8 md:grid-cols-[220px_1fr]">
      <nav aria-label="Minha conta" className="self-start rounded-xl bg-card p-3">
        <p className="px-3 py-2 font-display text-sm tracking-wide">Minha conta</p>
        <ul className="flex gap-1 overflow-x-auto md:grid">
          {ACCOUNT_NAV.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="block rounded-md border-l-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground data-[status=active]:border-primary data-[status=active]:bg-accent data-[status=active]:font-semibold data-[status=active]:text-foreground"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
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
    <section aria-labelledby="avatar-title" className="rounded-xl bg-card p-5">
      <h2 id="avatar-title" className="text-lg">Avatar</h2>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={`Avatar de ${user.name}`} width={72} height={72} className="size-18 rounded-full object-cover" data-testid="avatar-image" />
        ) : (
          <span role="img" aria-label={`Sem avatar — iniciais ${initials}`} className="grid size-18 place-items-center rounded-full bg-accent font-display text-xl" data-testid="avatar-initials">
            {initials}
          </span>
        )}
        <div className="grid gap-2">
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
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <label htmlFor="avatar-file" tabIndex={0} onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && inputRef.current?.click()}>
                {updateAvatar.isPending ? 'Enviando…' : 'Alterar foto'}
              </label>
            </Button>
            {user.avatarUrl ? (
              <Button variant="ghost" size="sm" disabled={updateAvatar.isPending} onClick={() => save(null)}>
                Remover
              </Button>
            ) : null}
          </div>
          <p id="avatar-hint" className="text-xs text-muted-foreground">PNG, JPG ou WebP até 512 KB.</p>
          {error ? (
            <p id="avatar-error" role="alert" className="text-sm font-medium text-destructive">⚠ {error}</p>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function ProfileForm() {
  const { user } = useAuth()
  const update = useUpdateProfile()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({
    resolver: zodResolver(profileInputSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', country: user?.country ?? '', bio: user?.bio ?? '' },
  })
  const errors = form.formState.errors
  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    update.mutate(values, {
      onSuccess: (saved) => {
        form.reset({ name: saved.name, email: saved.email, country: saved.country, bio: saved.bio })
        toast.success('Perfil atualizado.')
        announce('Perfil atualizado.')
      },
      onError: (error) => setFormError(applyApiErrors(form, error, ['name', 'email', 'country', 'bio'])),
    })
  })
  return (
    <section aria-labelledby="profile-title" className="rounded-xl bg-card p-5">
      <h2 id="profile-title" className="text-lg">Dados do colecionador</h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
        {formError ? <Notice tone="error" className="sm:col-span-2">{formError}</Notice> : null}
        <TextField label="Nome completo" autoComplete="name" error={errors.name?.message} {...form.register('name')} />
        <TextField label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
        <TextField label="País" autoComplete="country-name" error={errors.country?.message} {...form.register('country')} />
        <Field label="Bio" error={errors.bio?.message} hint="Até 160 caracteres." className="sm:col-span-2">
          {(aria) => <Textarea rows={3} {...aria} {...form.register('bio')} />}
        </Field>
        <Button type="submit" className="justify-self-start" disabled={update.isPending}>
          {update.isPending ? 'Salvando…' : 'Salvar perfil'}
        </Button>
      </form>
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
    <section aria-labelledby="password-title" className="rounded-xl bg-card p-5">
      <h2 id="password-title" className="text-lg">Alterar senha</h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 grid max-w-md gap-4">
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField label="Senha atual" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...form.register('currentPassword')} />
        <TextField label="Nova senha" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." error={errors.newPassword?.message} {...form.register('newPassword')} />
        <TextField label="Confirmar nova senha" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...form.register('confirmPassword')} />
        <Button type="submit" className="justify-self-start" disabled={change.isPending}>
          {change.isPending ? 'Alterando…' : 'Alterar senha'}
        </Button>
      </form>
    </section>
  )
}

export function ProfilePage() {
  useTitle('Perfil')
  return (
    <div className="grid gap-6">
      <h1 className="text-3xl">Perfil do colecionador</h1>
      <AvatarSection />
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
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          {formError ? <Notice tone="error">{formError}</Notice> : null}
          <TextField label="Apelido" error={errors.label?.message} {...form.register('label')} />
          <TextField label="Endereço" placeholder="0x…" autoComplete="off" spellCheck={false} className="font-mono text-sm" error={errors.address?.message} {...form.register('address')} />
          <Field label="Rede padrão" error={errors.network?.message}>
            {(aria) => (
              <Controller
                control={form.control}
                name="network"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger {...aria} className="w-full">
                      <SelectValue />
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
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl">Carteiras</h1>
        <p className="mt-1 text-sm text-muted-foreground">Cadastre uma carteira principal e uma secundária para usar no pagamento.</p>
      </div>
      {wallets.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Carregando carteiras">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : wallets.isError ? (
        <ErrorState error={wallets.error} onRetry={() => void wallets.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {slots.map((slot) => {
            const wallet = wallets.data.find((candidate) => candidate.slot === slot)
            return (
              <section key={slot} aria-labelledby={`wallet-${slot}`} className="flex min-h-44 flex-col gap-3 rounded-xl bg-card p-5" data-testid={`wallet-${slot}`}>
                <h2 id={`wallet-${slot}`} className="text-lg">
                  Carteira {WALLET_SLOT_LABEL[slot].toLowerCase()}
                </h2>
                {wallet ? (
                  <dl className="grid gap-1 text-sm">
                    <dt className="sr-only">Apelido</dt>
                    <dd className="font-semibold">{wallet.label}</dd>
                    <dt className="sr-only">Endereço</dt>
                    <dd className="font-mono text-xs break-all text-muted-foreground">{wallet.address}</dd>
                    <dt className="sr-only">Rede padrão</dt>
                    <dd className="text-muted-foreground">Rede padrão: {NETWORKS[wallet.network].label}</dd>
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">Nenhuma carteira cadastrada.</p>
                )}
                <Button variant="outline" className="mt-auto self-start" onClick={(event) => {
                    openerRef.current = event.currentTarget
                    setEditing(slot)
                  }}
                >
                  {wallet ? <Pencil aria-hidden="true" /> : <Plus aria-hidden="true" />}
                  {wallet ? 'Editar' : 'Cadastrar'} carteira {WALLET_SLOT_LABEL[slot].toLowerCase()}
                </Button>
              </section>
            )
          })}
        </div>
      )}
      {editing ? <WalletDialog slot={editing} wallet={wallets.data?.find((candidate) => candidate.slot === editing)} onClose={() => setEditing(null)} opener={openerRef.current} /> : null}
    </div>
  )
}
