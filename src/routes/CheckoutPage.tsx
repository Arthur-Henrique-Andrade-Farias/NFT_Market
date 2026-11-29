import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { PlugZap, Unplug } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useAuth } from '@/auth/session-store'
import { Breadcrumb } from '@/components/Breadcrumb'
import { MobileTopBar } from '@/components/layout/MobileTopBar'
import { Field, inputClass, TextField } from '@/components/FormField'
import { PricingSummary, PricingSummarySkeleton } from '@/components/PricingSummary'
import { EmptyState, ErrorState, Notice, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  collectorSchema,
  NETWORKS,
  networkIdSchema,
  orderPendingDetailsSchema,
  WALLET_PROVIDER_LABEL,
  walletProviderSchema,
  type Collector,
  type NetworkId,
  type Quote,
  type WalletProvider,
} from '@/contracts'
import { useConnectWallet, useDisconnectWallet, useWallets } from '@/features/account'
import { useCart } from '@/features/cart'
import { clearDraft, readDraft, useCreateOrder, useQuote, writeDraft } from '@/features/checkout'
import { announce } from '@/lib/announcer'
import { errorMessage, toApiError } from '@/lib/api-error'
import { formatEth } from '@/lib/eth'
import { pillOnMobile } from '@/lib/styles'
import { useTitle } from '@/lib/use-title'
import { cn } from '@/lib/utils'

function QuoteItems({ quote }: { quote: Quote }) {
  return (
    <ul className="grid gap-3" aria-label="Itens do pedido">
      {quote.items.map((item) => (
        <li key={item.id} className="grid grid-cols-[70px_1fr_auto_auto] items-center gap-3 bg-card pr-3" data-testid="checkout-item">
          <img src={item.image.small} alt="" width={480} height={480} className="aspect-square w-full rounded-md object-cover" />
          <div className="min-w-0">
            <p className="font-bold">{item.name}</p>
            <p className="truncate text-sm text-subtle">
              ID do token: {item.tokenId} · {item.editionName}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            (x {item.quantity})<span className="sr-only"> de {formatEth(item.unitPriceEth)}</span>
          </p>
          <p className="text-lg font-bold text-highlight tabular-nums">{formatEth(item.lineTotalEth)}</p>
        </li>
      ))}
    </ul>
  )
}

const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

export function CheckoutPage() {
  useTitle('Pagamento')
  const { user } = useAuth()
  const userId = user?.id ?? 'guest'
  const navigate = useNavigate()
  const cart = useCart()
  const wallets = useWallets()
  const connect = useConnectWallet()
  const disconnect = useDisconnectWallet()
  const createOrder = useCreateOrder()

  const [draft] = useState(() => readDraft(userId))
  const [walletId, setWalletId] = useState<string | null>(draft.walletId)
  const [network, setNetwork] = useState<NetworkId | null>(draft.network)
  const [step, setStep] = useState<'form' | 'review'>('form')
  /** Assinatura da cotação que o usuário viu e aceitou na revisão. */
  const [reviewedFingerprint, setReviewedFingerprint] = useState<string | null>(null)
  const [reviewedTotal, setReviewedTotal] = useState<string | null>(null)
  const [collector, setCollector] = useState<Collector | null>(null)
  const [blocker, setBlocker] = useState<string | null>(null)
  const submitting = useRef(false)
  const reviewRef = useRef<HTMLHeadingElement>(null)

  const form = useForm({
    resolver: zodResolver(collectorSchema),
    defaultValues: {
      displayName: draft.collector.displayName ?? user?.name ?? '',
      username: draft.collector.username ?? user?.username ?? '',
      email: draft.collector.email ?? user?.email ?? '',
      referralCode: draft.collector.referralCode ?? '',
      notes: draft.collector.notes ?? '',
    },
  })

  // Persiste o rascunho a cada alteração: refresh ou expiração de sessão não perdem o que foi digitado.
  useEffect(() => {
    const subscription = form.watch((values) => writeDraft(userId, { collector: values }))
    return () => subscription.unsubscribe()
  }, [form, userId])

  // Carteira e rede padrão: a principal do usuário, na rede dela.
  const walletList = wallets.data
  const selectedWallet = walletList?.find((wallet) => wallet.id === walletId) ?? walletList?.[0]
  const activeNetwork = network ?? selectedWallet?.network ?? null
  // Aplicativo de carteira: sempre o cadastrado na carteira escolhida. Só dá para pagar
  // com um aplicativo que a pessoa tenha configurado em "Carteiras".
  const provider: WalletProvider = selectedWallet?.provider ?? 'metamask'
  const walletByProvider = (option: WalletProvider) => walletList?.find((wallet) => wallet.provider === option)
  const hasUnregisteredProvider = walletProviderSchema.options.some((option) => !walletByProvider(option))
  const connected = selectedWallet?.connection.status === 'connected' && selectedWallet.connection.network === activeNetwork

  const hasItems = (cart.data?.items.length ?? 0) > 0
  const quote = useQuote(activeNetwork, hasItems)
  const quoteData = quote.data
  const quoteChanged = step === 'review' && Boolean(quoteData) && quoteData?.fingerprint !== reviewedFingerprint
  const hasIssues = (quoteData?.issues.length ?? 0) > 0

  useEffect(() => {
    if (step === 'review') reviewRef.current?.focus()
  }, [step])

  const chooseWallet = (id: string) => {
    setWalletId(id)
    const wallet = walletList?.find((candidate) => candidate.id === id)
    setNetwork(wallet?.network ?? null)
    writeDraft(userId, { walletId: id, network: wallet?.network ?? null, provider: null })
    connect.reset()
  }
  const chooseNetwork = (value: NetworkId) => {
    setNetwork(value)
    writeDraft(userId, { walletId: selectedWallet?.id ?? null, network: value })
    connect.reset()
  }
  // Escolher o aplicativo é escolher a carteira cadastrada com ele.
  const chooseProvider = (value: WalletProvider) => {
    const wallet = walletByProvider(value)
    if (wallet && wallet.id !== selectedWallet?.id) chooseWallet(wallet.id)
  }

  const goToReview = form.handleSubmit((values) => {
    setBlocker(null)
    if (!selectedWallet || !activeNetwork) return setBlocker('Selecione uma carteira e uma rede.')
    if (!connected) return setBlocker('Conecte a carteira na rede selecionada antes de revisar o pedido.')
    if (!quoteData || quote.isFetching) return setBlocker('Aguarde a cotação ser atualizada.')
    if (hasIssues) return setBlocker('Há itens indisponíveis. Ajuste o carrinho para continuar.')
    setCollector(values)
    setReviewedFingerprint(quoteData.fingerprint)
    setReviewedTotal(quoteData.summary.totalEth)
    setStep('review')
  })

  const acceptNewQuote = () => {
    if (!quoteData) return
    setReviewedFingerprint(quoteData.fingerprint)
    setReviewedTotal(quoteData.summary.totalEth)
    createOrder.reset()
    announce('Novos valores aceitos. Confirme a compra para continuar.')
  }

  const confirm = () => {
    // Trava contra cliques repetidos: uma única submissão por vez.
    if (submitting.current || !collector || !selectedWallet || !activeNetwork || !reviewedFingerprint) return
    submitting.current = true
    createOrder.mutate(
      { quoteFingerprint: reviewedFingerprint, network: activeNetwork, walletId: selectedWallet.id, walletProvider: provider, collector },
      {
        onSuccess: (order) => {
          clearDraft(userId)
          void navigate({ to: '/orders/$orderId', params: { orderId: order.id } })
        },
        // A trava só é liberada em caso de erro: após o sucesso o botão permanece
        // bloqueado até a navegação para a tela do pedido.
        onError: (error) => {
          submitting.current = false
          const apiError = toApiError(error)
          const pending = orderPendingDetailsSchema.safeParse(apiError.details)
          if (apiError.code === 'ORDER_PENDING' && pending.success) {
            void navigate({ to: '/orders/$orderId', params: { orderId: pending.data.orderId } })
          }
        },
      },
    )
  }

  if (cart.isPending || wallets.isPending) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_405px]" aria-busy="true" aria-label="Carregando pagamento">
        <div className="grid content-start gap-4">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="grid content-start gap-4">
          <Skeleton className="h-[70px] w-full rounded-none" />
          <PricingSummarySkeleton />
        </div>
      </div>
    )
  }
  if (cart.isError) return <ErrorState error={cart.error} onRetry={() => void cart.refetch()} />
  if (wallets.isError) return <ErrorState error={wallets.error} onRetry={() => void wallets.refetch()} />
  if (!hasItems) {
    return (
      <EmptyState
        title="Nada para pagar"
        description="Seu carrinho está vazio."
        action={
          <Button asChild>
            <Link to="/">Explorar catálogo</Link>
          </Button>
        }
      />
    )
  }

  const errors = form.formState.errors
  const orderError = createOrder.error ? toApiError(createOrder.error) : null
  const staleError = orderError?.code === 'QUOTE_STALE' || orderError?.code === 'STOCK_CONFLICT'
  const locked = createOrder.isPending || createOrder.isSuccess

  return (
    <>
      <MobileTopBar title="Pagamento com carteira" />
      <div className="max-md:hidden">
        <Breadcrumb current="Pagamento" />
      </div>
      <div className="flex items-center gap-3">
        <h1 className="sr-only">Pagamento</h1>
        <RefreshingBadge active={quote.isFetching && Boolean(quoteData)} />
      </div>
      <form onSubmit={goToReview} noValidate className="grid gap-x-8 gap-y-8 md:gap-y-10 lg:grid-cols-[1fr_405px]">
        <div className="grid content-start gap-8 max-md:contents">
          {step === 'form' ? (
            <>
              <section aria-labelledby="collector-title" className="max-md:order-4">
                <h2 id="collector-title" className="text-base">
                  Perfil do colecionador
                </h2>
                <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  <TextField label="Nome de exibição" required autoComplete="name" error={errors.displayName?.message} {...form.register('displayName')} />
                  <TextField label="Nome de usuário" required autoComplete="username" spellCheck={false} error={errors.username?.message} {...form.register('username')} />
                  <TextField label="E-mail" required type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
                  <TextField label="Código de indicação" hint="Opcional." autoComplete="off" error={errors.referralCode?.message} {...form.register('referralCode')} />
                  <Field label="Observação do colecionador (opcional)" error={errors.notes?.message} className="sm:col-span-2 sm:max-w-md">
                    {(aria) => <Textarea rows={5} className={cn(inputClass, 'h-auto')} {...aria} {...form.register('notes')} />}
                  </Field>
                </div>
              </section>

              <section aria-labelledby="wallet-title" className="max-md:order-1">
                <div className="flex items-center justify-between gap-4">
                  <h2 id="wallet-title" className="text-base">
                    Carteira conectada
                  </h2>
                  <Link to="/account/wallets" className="text-sm font-bold text-highlight underline-offset-4 hover:underline md:hidden">
                    Trocar carteira
                  </Link>
                </div>
                {walletList && walletList.length > 0 && selectedWallet ? (
                  <div className="mt-4 grid gap-5">
                    <RadioGroup value={selectedWallet.id} onValueChange={chooseWallet} aria-label="Carteira" className="grid gap-3 sm:grid-cols-2">
                      {walletList.map((wallet) => (
                        <div key={wallet.id} className={cn('flex items-center gap-4 rounded-md bg-card px-4 py-3 max-md:rounded-2xl max-md:py-4', wallet.id === selectedWallet.id && 'outline outline-1 outline-primary/60')}>
                          <RadioGroupItem id={`wallet-${wallet.id}`} value={wallet.id} />
                          <Label htmlFor={`wallet-${wallet.id}`} className="grid flex-1 gap-1 font-normal">
                            <span className="text-base font-bold">{wallet.label}</span>
                            <span className="text-sm break-all text-muted-foreground">{wallet.ens ? `${wallet.ens}.eth` : shortAddress(wallet.address)}</span>
                            <span className="text-sm text-muted-foreground">Rede {wallet.slot === 'primary' ? 'principal ' : ''}{NETWORKS[wallet.network].label}</span>
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                    <Field label="Rede" required className="sm:max-w-[370px]">
                      {(aria) => (
                        <Select value={activeNetwork ?? undefined} onValueChange={(value) => chooseNetwork(value as NetworkId)}>
                          <SelectTrigger {...aria} className={cn(inputClass, 'w-full data-[size=default]:h-10')}>
                            <SelectValue placeholder="Selecione uma rede" />
                          </SelectTrigger>
                          <SelectContent>
                            {networkIdSchema.options.map((option) => (
                              <SelectItem key={option} value={option}>
                                {NETWORKS[option].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </Field>
                    <div className="flex flex-wrap items-center gap-3">
                      {connected ? (
                        <>
                          <p className="text-sm font-medium text-success" role="status" data-testid="wallet-status">
                            <span aria-hidden="true">✓ </span>Carteira conectada em {activeNetwork ? NETWORKS[activeNetwork].label : ''}
                          </p>
                          <Button type="button" variant="outline" size="sm" disabled={disconnect.isPending} onClick={() => disconnect.mutate(selectedWallet.id)}>
                            <Unplug aria-hidden="true" /> Desconectar
                          </Button>
                        </>
                      ) : (
                        <>
                          <p className="text-sm text-muted-foreground" role="status" data-testid="wallet-status">
                            <span aria-hidden="true">○ </span>Carteira desconectada
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="border-primary"
                            disabled={connect.isPending || !activeNetwork}
                            onClick={() => activeNetwork && connect.mutate({ walletId: selectedWallet.id, network: activeNetwork }, { onSuccess: () => setBlocker(null) })}
                          >
                            <PlugZap aria-hidden="true" /> {connect.isPending ? 'Conectando…' : 'Conectar carteira'}
                          </Button>
                        </>
                      )}
                    </div>
                    {connect.isError ? (
                      <Notice tone="error">
                        {toApiError(connect.error).code === 'WALLET_REJECTED'
                          ? 'A conexão foi recusada na carteira. Você pode tentar novamente ou escolher outra carteira.'
                          : errorMessage(connect.error)}
                      </Notice>
                    ) : null}
                  </div>
                ) : (
                  <Notice tone="warning" className="mt-4">
                    Você ainda não tem carteiras cadastradas.{' '}
                    <Link to="/account/wallets" className="font-medium text-highlight underline underline-offset-4">
                      Cadastrar carteira
                    </Link>
                  </Notice>
                )}
              </section>
            </>
          ) : (
            <section aria-labelledby="review-title" className="grid content-start gap-5 max-md:order-1">
              <h2 id="review-title" ref={reviewRef} tabIndex={-1} className="text-base outline-none">
                Revisão do pedido
              </h2>
              <dl className="grid gap-5 bg-card p-5 text-[15px] sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-subtle">Colecionador</dt>
                  <dd>{collector?.displayName}</dd>
                  <dd className="text-muted-foreground">@{collector?.username}</dd>
                </div>
                <div>
                  <dt className="text-sm text-subtle">E-mail</dt>
                  <dd className="break-all">{collector?.email}</dd>
                </div>
                <div>
                  <dt className="text-sm text-subtle">Carteira</dt>
                  <dd>
                    {selectedWallet?.label} · {WALLET_PROVIDER_LABEL[provider]}
                  </dd>
                  <dd className="text-sm break-all text-muted-foreground">{selectedWallet?.address}</dd>
                </div>
                <div>
                  <dt className="text-sm text-subtle">Rede</dt>
                  <dd>{activeNetwork ? NETWORKS[activeNetwork].label : ''}</dd>
                </div>
              </dl>

              {quoteChanged || staleError ? (
                <Notice tone="warning">
                  <p className="font-semibold" data-testid="quote-changed">Os valores do pedido mudaram desde a sua revisão.</p>
                  {quoteData && reviewedTotal && !hasIssues ? (
                    <p>
                      Total anterior: {formatEth(reviewedTotal)} · Novo total: <strong>{formatEth(quoteData.summary.totalEth)}</strong>
                    </p>
                  ) : null}
                  {hasIssues ? <p>Há itens indisponíveis: ajuste o carrinho para continuar.</p> : null}
                </Notice>
              ) : null}
              {!connected ? <Notice tone="warning">A carteira foi desconectada. Volte e conecte novamente.</Notice> : null}
              {orderError && !staleError ? (
                <Notice tone="error">
                  <p data-testid="order-error">{errorMessage(orderError)}</p>
                  {orderError.isTransient ? <p>Seus itens foram preservados. Ao tentar de novo, o mesmo pedido é recuperado — nada é cobrado em dobro.</p> : null}
                </Notice>
              ) : null}
              <Button type="button" variant="outline" className="justify-self-start border-primary" disabled={locked} onClick={() => { createOrder.reset(); setStep('form') }}>
                Voltar e editar
              </Button>
            </section>
          )}
        </div>

        <aside aria-labelledby="order-summary-title" className="grid content-start gap-4 self-start max-md:contents">
          <div className="grid gap-4 max-md:order-3">
          <h2 id="order-summary-title" className="text-base">
            Seus NFTs
          </h2>
          <div aria-hidden="true" className="flex justify-between border-b border-primary/30 pb-2 font-bold">
            <span>NFTs</span>
            <span>Subtotal</span>
          </div>
          {quote.isPending ? (
            <>
              <Skeleton className="h-[70px] w-full rounded-none" />
              <PricingSummarySkeleton />
            </>
          ) : quote.isError ? (
            <ErrorState error={quote.error} onRetry={() => void quote.refetch()} title="Não foi possível cotar o pedido" className="p-4" />
          ) : quoteData ? (
            <>
              <QuoteItems quote={quoteData} />
              {hasIssues ? (
                <Notice tone="warning">
                  <ul>
                    {quoteData.issues.map((issue) => (
                      <li key={issue.itemId}>{issue.message}</li>
                    ))}
                  </ul>
                </Notice>
              ) : null}
              <p className="text-center text-sm">
                Tem um código promocional?{' '}
                <Link to="/cart" className="underline-offset-4 hover:underline">
                  Aplique aqui
                </Link>
              </p>
              <PricingSummary summary={quoteData.summary} coupon={quoteData.coupon} estimated />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Selecione uma carteira e uma rede para ver a cotação.</p>
          )}

          </div>

          <fieldset disabled={step === 'review'} className="mt-2 max-md:order-2 max-md:mt-0">
            <legend className="mb-4 w-full text-center text-base font-bold max-md:text-left">Carteira e rede</legend>
            <RadioGroup value={provider} onValueChange={(value) => chooseProvider(value as WalletProvider)} aria-label="Aplicativo de carteira" className="grid gap-4">
              {walletProviderSchema.options.map((option) => {
                const registered = Boolean(walletByProvider(option))
                return (
                <div
                  key={option}
                  className={cn(
                    'flex h-[45px] items-center gap-3 rounded-[3px] border px-3 max-md:h-16 max-md:flex-row-reverse max-md:rounded-2xl max-md:border-transparent max-md:bg-card max-md:px-4',
                    option === provider ? 'border-foreground/80' : 'border-border',
                    !registered && 'opacity-60',
                  )}
                >
                  <RadioGroupItem id={`provider-${option}`} value={option} disabled={!registered} />
                  <Label htmlFor={`provider-${option}`} className="flex-1 text-[15px] font-normal max-md:gap-3 max-md:text-sm">
                    {/* Inicial do aplicativo, como no frame mobile. */}
                    <span aria-hidden="true" className="hidden size-10 place-items-center rounded-full bg-secondary text-sm font-bold text-highlight max-md:grid">
                      {WALLET_PROVIDER_LABEL[option][0]}
                    </span>
                    {WALLET_PROVIDER_LABEL[option]}
                    {!registered ? <span className="ml-auto text-xs text-subtle">não cadastrada</span> : null}
                  </Label>
                </div>
                )
              })}
            </RadioGroup>
            {hasUnregisteredProvider && step === 'form' ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Só é possível pagar com um aplicativo que esteja em uma das suas carteiras.{' '}
                <Link to="/account/wallets" className="font-medium text-highlight underline underline-offset-4">
                  Cadastrar ou alterar carteiras
                </Link>
              </p>
            ) : null}
          </fieldset>

          {step === 'form' ? (
            <>
              {blocker ? <Notice tone="error" className="max-md:order-5">{blocker}</Notice> : null}
              <Button type="submit" className={cn('mt-2 h-[45px] text-[15px] max-md:order-5', pillOnMobile)}>
                Revisar pedido
              </Button>
            </>
          ) : hasIssues ? (
            <Button asChild className={cn('mt-2 h-[45px] text-[15px] max-md:order-5', pillOnMobile)}>
              <Link to="/cart">Ajustar carrinho</Link>
            </Button>
          ) : quoteChanged ? (
            <Button type="button" className={cn('mt-2 h-[45px] text-[15px] max-md:order-5', pillOnMobile)} onClick={acceptNewQuote} disabled={quote.isFetching}>
              Aceitar novos valores
            </Button>
          ) : (
            <Button type="button" className={cn('mt-2 h-[45px] text-[15px] max-md:order-5', pillOnMobile)} onClick={confirm} disabled={locked || !connected || quote.isFetching || !quoteData} aria-busy={locked}>
              {locked ? 'Confirmando…' : orderError && !staleError ? 'Tentar novamente' : 'Confirmar compra'}
            </Button>
          )}
        </aside>
      </form>
    </>
  )
}
