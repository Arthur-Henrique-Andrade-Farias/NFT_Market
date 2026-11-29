import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { PlugZap, Unplug } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useAuth } from '@/auth/session-store'
import { Field, TextField } from '@/components/FormField'
import { PricingSummary, PricingSummarySkeleton } from '@/components/PricingSummary'
import { EmptyState, ErrorState, Notice, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { collectorSchema, NETWORKS, networkIdSchema, orderPendingDetailsSchema, WALLET_SLOT_LABEL, type Collector, type NetworkId, type Quote } from '@/contracts'
import { useConnectWallet, useDisconnectWallet, useWallets } from '@/features/account'
import { useCart } from '@/features/cart'
import { clearDraft, readDraft, useCreateOrder, useQuote, writeDraft } from '@/features/checkout'
import { announce } from '@/lib/announcer'
import { errorMessage, toApiError } from '@/lib/api-error'
import { formatEth } from '@/lib/eth'
import { useTitle } from '@/lib/use-title'

function QuoteItems({ quote }: { quote: Quote }) {
  return (
    <ul className="grid gap-2" aria-label="Itens do pedido">
      {quote.items.map((item) => (
        <li key={item.id} className="grid grid-cols-[48px_1fr_auto] items-center gap-3 rounded-md bg-background/60 p-2" data-testid="checkout-item">
          <img src={item.image} alt="" width={600} height={600} className="aspect-square w-full rounded object-cover" />
          <div className="min-w-0 text-sm">
            <p className="truncate font-medium">{item.name}</p>
            <p className="text-xs text-muted-foreground">
              {item.editionName} · {item.quantity} × {formatEth(item.unitPriceEth)}
            </p>
          </div>
          <p className="text-sm font-semibold tabular-nums">{formatEth(item.lineTotalEth)}</p>
        </li>
      ))}
    </ul>
  )
}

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
      fullName: draft.collector.fullName ?? user?.name ?? '',
      email: draft.collector.email ?? user?.email ?? '',
      country: draft.collector.country ?? user?.country ?? '',
      taxId: draft.collector.taxId ?? '',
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
    writeDraft(userId, { walletId: id, network: wallet?.network ?? null })
    connect.reset()
  }
  const chooseNetwork = (value: NetworkId) => {
    setNetwork(value)
    writeDraft(userId, { walletId: selectedWallet?.id ?? null, network: value })
    connect.reset()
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
      { quoteFingerprint: reviewedFingerprint, network: activeNetwork, walletId: selectedWallet.id, collector },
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
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]" aria-busy="true" aria-label="Carregando pagamento">
        <div className="grid gap-4">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="grid content-start gap-4 rounded-xl bg-card p-5">
          <Skeleton className="h-16 w-full" />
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
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="grid content-start gap-6">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl">Pagamento</h1>
          <RefreshingBadge active={quote.isFetching && Boolean(quoteData)} />
        </div>

        {step === 'form' ? (
          <form onSubmit={goToReview} noValidate className="grid gap-6">
            <section aria-labelledby="collector-title" className="rounded-xl bg-card p-5">
              <h2 id="collector-title" className="text-lg">1. Dados do colecionador</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <TextField label="Nome completo" autoComplete="name" error={errors.fullName?.message} {...form.register('fullName')} />
                <TextField label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
                <TextField label="País" autoComplete="country-name" error={errors.country?.message} {...form.register('country')} />
                <TextField label="CPF" inputMode="numeric" placeholder="000.000.000-00" hint="Somente para emissão do recibo simulado." error={errors.taxId?.message} {...form.register('taxId')} />
                <Field label="Observações (opcional)" error={errors.notes?.message} className="sm:col-span-2">
                  {(aria) => <Textarea rows={3} {...aria} {...form.register('notes')} />}
                </Field>
              </div>
            </section>

            <section aria-labelledby="wallet-title" className="rounded-xl bg-card p-5">
              <h2 id="wallet-title" className="text-lg">2. Carteira e rede</h2>
              {walletList && walletList.length > 0 && selectedWallet ? (
                <div className="mt-4 grid gap-4">
                  <RadioGroup value={selectedWallet.id} onValueChange={chooseWallet} aria-label="Carteira" className="grid gap-2">
                    {walletList.map((wallet) => (
                      <div key={wallet.id} className="flex items-center gap-3 rounded-md border bg-background/60 px-3 py-2">
                        <RadioGroupItem id={`wallet-${wallet.id}`} value={wallet.id} />
                        <Label htmlFor={`wallet-${wallet.id}`} className="grid flex-1 gap-0.5 font-normal">
                          <span className="font-medium">
                            {wallet.label} <span className="text-muted-foreground">({WALLET_SLOT_LABEL[wallet.slot]})</span>
                          </span>
                          <span className="font-mono text-xs break-all text-muted-foreground">{wallet.address}</span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                  <Field label="Rede">
                    {(aria) => (
                      <Select value={activeNetwork ?? undefined} onValueChange={(value) => chooseNetwork(value as NetworkId)}>
                        <SelectTrigger {...aria} className="w-full sm:w-64">
                          <SelectValue placeholder="Selecione a rede" />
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
                  <Link to="/account/wallets" className="font-medium text-primary underline underline-offset-4">
                    Cadastrar carteira
                  </Link>
                </Notice>
              )}
            </section>

            {blocker ? <Notice tone="error">{blocker}</Notice> : null}
            <Button type="submit" size="lg" className="justify-self-start">
              Revisar pedido
            </Button>
          </form>
        ) : (
          <section aria-labelledby="review-title" className="grid gap-4 rounded-xl bg-card p-5">
            <h2 id="review-title" ref={reviewRef} tabIndex={-1} className="text-lg outline-none">
              3. Revisão do pedido
            </h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Colecionador</dt>
                <dd>{collector?.fullName}</dd>
                <dd className="text-muted-foreground">{collector?.email}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">País / CPF</dt>
                <dd>{collector?.country} · {collector?.taxId}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Carteira</dt>
                <dd>{selectedWallet?.label}</dd>
                <dd className="font-mono text-xs break-all text-muted-foreground">{selectedWallet?.address}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Rede</dt>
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

            <div className="flex flex-wrap gap-3">
              {hasIssues ? (
                <Button asChild size="lg">
                  <Link to="/cart">Ajustar carrinho</Link>
                </Button>
              ) : quoteChanged ? (
                <Button size="lg" onClick={acceptNewQuote} disabled={quote.isFetching}>
                  Aceitar novos valores
                </Button>
              ) : (
                <Button size="lg" onClick={confirm} disabled={locked || !connected || quote.isFetching || !quoteData} aria-busy={locked}>
                  {locked ? 'Confirmando…' : orderError && !staleError ? 'Tentar novamente' : 'Confirmar compra'}
                </Button>
              )}
              <Button variant="outline" size="lg" disabled={locked} onClick={() => { createOrder.reset(); setStep('form') }}>
                Voltar e editar
              </Button>
            </div>
          </section>
        )}
      </div>

      <aside aria-labelledby="order-summary-title" className="grid content-start gap-4 self-start rounded-xl bg-card p-5">
        <h2 id="order-summary-title" className="text-xl">Seu pedido</h2>
        {quote.isPending ? (
          <>
            <Skeleton className="h-16 w-full" />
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
            <PricingSummary summary={quoteData.summary} coupon={quoteData.coupon} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Selecione uma carteira e uma rede para ver a cotação.</p>
        )}
      </aside>
    </div>
  )
}
