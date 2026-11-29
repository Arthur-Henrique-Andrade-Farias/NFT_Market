import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Breadcrumb } from '@/components/Breadcrumb'
import { MobileTopBar } from '@/components/layout/MobileTopBar'
import { NftRow } from '@/components/NftRow'
import { PricingSummary, PricingSummarySkeleton } from '@/components/PricingSummary'
import { QuantityStepper } from '@/components/QuantityStepper'
import { EmptyState, ErrorState, Notice, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Cart, CartItem } from '@/contracts'
import { useApplyCoupon, useCart, useRemoveCartItem, useRemoveCoupon, useUpdateCartItem } from '@/features/cart'
import { useNftList } from '@/features/catalog'
import { toApiError } from '@/lib/api-error'
import { goToCatalog } from '@/lib/catalog-scroll'
import { formatEth } from '@/lib/eth'
import { useIsMobile } from '@/lib/use-is-mobile'
import { useTitle } from '@/lib/use-title'
import { pillOnMobile } from '@/lib/styles'
import { cn } from '@/lib/utils'
import { searchToQuery } from './home-search'

const COLUMNS = 'grid-cols-[70px_minmax(0,1.6fr)_minmax(0,1fr)_auto_minmax(0,1fr)_auto]'

function CartRow({ item }: { item: CartItem }) {
  const update = useUpdateCartItem()
  const remove = useRemoveCartItem()
  const isMobile = useIsMobile()
  const busy = update.isPending || remove.isPending
  const issue = !item.available ? (
    <p className="mt-1 text-sm font-medium text-destructive">⚠ Indisponível — remova para continuar</p>
  ) : item.quantity > item.maxQuantity ? (
    <p className="mt-1 text-sm font-medium text-warning">⚠ Restam {item.maxQuantity} — reduza a quantidade</p>
  ) : null
  const title = (
    <h2 className="truncate text-[15px] font-bold md:text-base">
      <Link to="/nft/$nftId" params={{ nftId: item.nftId }} search={{ edition: item.editionId }} className="underline-offset-4 hover:underline">
        {item.name}
      </Link>
    </h2>
  )
  const stepper = (
    <QuantityStepper
      size="sm"
      value={item.quantity}
      max={Math.max(item.maxQuantity, 1)}
      label={`Quantidade de ${item.name}`}
      disabled={busy || !item.available}
      onChange={(quantity) => update.mutate({ itemId: item.id, quantity })}
    />
  )
  const removeButton = (
    <Button variant="ghost" size="icon" className="text-highlight" aria-label={`Remover ${item.name} do carrinho`} disabled={busy} onClick={() => remove.mutate({ itemId: item.id, name: item.name })}>
      <Trash2 aria-hidden="true" />
    </Button>
  )

  if (isMobile) {
    // Frame mobile: cartão com a arte à esquerda, edição, total da linha e quantidade à direita.
    return (
      <li className="grid grid-cols-[100px_minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-2xl bg-card pr-3" data-testid="cart-item" data-item-id={item.id}>
        <img src={item.image.small} alt={`Arte do NFT ${item.name}`} width={480} height={480} className="aspect-square w-full rounded-2xl object-cover" />
        <div className="min-w-0 py-2">
          {title}
          <p className="text-sm text-muted-foreground">Edição: {item.editionName}</p>
          <p className="sr-only">
            Preço unitário: <span data-testid="cart-unit-price">{formatEth(item.unitPriceEth)}</span>
          </p>
          <p className="mt-1 text-lg font-bold text-highlight tabular-nums" data-testid="cart-line-total">
            {formatEth(item.lineTotalEth)}
          </p>
          {issue}
        </div>
        <div className="grid justify-items-end gap-1">
          {stepper}
          {removeButton}
        </div>
      </li>
    )
  }

  return (
    <li className={`grid items-center gap-x-4 bg-card pr-5 ${COLUMNS}`} data-testid="cart-item" data-item-id={item.id}>
      <img src={item.image.small} alt={`Arte do NFT ${item.name}`} width={480} height={480} className="aspect-square w-full rounded-md object-cover" />
      <div className="min-w-0">
        {title}
        <p className="text-sm text-subtle">
          ID do token: {item.tokenId} · Edição: {item.editionName}
        </p>
        {issue}
      </div>
      <p className="font-bold text-highlight tabular-nums">
        <span className="sr-only">Preço unitário: </span>
        <span data-testid="cart-unit-price">{formatEth(item.unitPriceEth)}</span>
      </p>
      {stepper}
      <p className="font-bold text-highlight tabular-nums">
        <span className="sr-only">Total do item: </span>
        <span data-testid="cart-line-total">{formatEth(item.lineTotalEth)}</span>
      </p>
      {removeButton}
    </li>
  )
}

const couponSchema = z.object({ code: z.string().trim().min(1, 'Informe o código promocional') })

function CouponForm({ cart }: { cart: Cart }) {
  const id = useId()
  const apply = useApplyCoupon()
  const remove = useRemoveCoupon()
  const form = useForm({ resolver: zodResolver(couponSchema), defaultValues: { code: '' } })
  const error = form.formState.errors.code?.message

  if (cart.coupon) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[3px] border border-success/60 px-3 py-2 text-sm" data-testid="coupon-applied">
        <span>
          <span aria-hidden="true">✓ </span>Código <strong>{cart.coupon.code}</strong> — {cart.coupon.description}
        </span>
        <Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(undefined)}>
          Remover
        </Button>
      </div>
    )
  }

  const onSubmit = form.handleSubmit(({ code }) =>
    apply.mutate(code, {
      onSuccess: () => form.reset(),
      onError: (failure) => form.setError('code', { message: toApiError(failure).fields.code ?? toApiError(failure).message }),
    }),
  )

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-2">
      <label htmlFor={id} className="text-sm font-bold max-md:sr-only">
        Código promocional
      </label>
      <div className="flex">
        <input
          id={id}
          placeholder="Digite o código promocional..."
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10 min-w-0 flex-1 rounded-l-[3px] border border-r-0 border-primary/60 bg-background px-2 text-xs placeholder:text-subtle aria-invalid:border-destructive max-md:h-12 max-md:rounded-l-full max-md:border-border max-md:bg-background/60 max-md:px-4 max-md:text-[13px]"
          {...form.register('code')}
        />
        <Button type="submit" className="h-10 rounded-l-none px-5 text-base max-md:-ml-6 max-md:h-12 max-md:rounded-full max-md:bg-gradient-to-r max-md:from-primary max-md:to-[#b0713d]" disabled={apply.isPending}>
          {apply.isPending ? 'Aplicando…' : 'Aplicar'}
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      ) : null}
    </form>
  )
}

function CartSkeleton() {
  return (
    <div className="grid gap-x-20 gap-y-8 lg:grid-cols-[1fr_332px]" aria-busy="true" aria-label="Carregando carrinho">
      <div className="grid content-start gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-[70px] w-full rounded-none" />
        ))}
      </div>
      <div className="grid content-start gap-5">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-16 w-full" />
        <PricingSummarySkeleton />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}

function AlsoViewed() {
  const list = useNftList({ ...searchToQuery({}), tab: 'trending', pageSize: 15 })
  if (list.isError) return null
  return <NftRow title="Colecionadores também viram" titleId="also-viewed-title" items={list.data?.items ?? []} loading={list.isPending} />
}

export function CartPage() {
  useTitle('Carrinho')
  const cart = useCart()

  return (
    <>
      <MobileTopBar title="Carrinho de NFTs" />
      <div className="max-md:hidden">
        <Breadcrumb current="Carrinho" />
      </div>
      <div className="flex items-center gap-3">
        <h1 className="sr-only">Carrinho de NFTs</h1>
        <RefreshingBadge active={cart.isFetching && !cart.isPending} />
      </div>
      {cart.isPending ? (
        <CartSkeleton />
      ) : cart.isError ? (
        <ErrorState error={cart.error} onRetry={() => void cart.refetch()} title="Não foi possível carregar o carrinho" />
      ) : cart.data.items.length === 0 ? (
        <EmptyState
          title="Seu carrinho está vazio"
          description="Explore o catálogo e adicione seus NFTs favoritos."
          action={
            <Button asChild>
              <Link to="/">Explorar catálogo</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-x-20 gap-y-10 lg:grid-cols-[1fr_332px]">
          <div className="grid content-start gap-3">
            <div aria-hidden="true" className={`hidden items-end gap-x-4 border-b border-primary/30 pr-5 pb-2 text-base font-bold md:grid ${COLUMNS}`}>
              <span className="col-span-2">NFTs</span>
              <span>Preço</span>
              <span>Edições</span>
              <span>Total</span>
              <span className="w-9" />
            </div>
            {cart.data.issues.length > 0 ? (
              <Notice tone="warning">
                <ul>
                  {cart.data.issues.map((issue) => (
                    <li key={issue.itemId}>{issue.message}</li>
                  ))}
                </ul>
              </Notice>
            ) : null}
            <ul className="grid gap-3" aria-label="Itens do carrinho">
              {cart.data.items.map((item) => (
                <CartRow key={item.id} item={item} />
              ))}
            </ul>
          </div>
          <aside aria-labelledby="summary-title" className="grid content-start gap-5 self-start max-md:-mx-4 max-md:rounded-t-[28px] max-md:bg-card max-md:px-6 max-md:pt-6 max-md:pb-8">
            <h2 id="summary-title" className="border-b border-primary/30 pb-2 text-lg max-md:sr-only">
              Resumo da carteira
            </h2>
            <CouponForm cart={cart.data} />
            <PricingSummary summary={cart.data.summary} coupon={cart.data.coupon} estimated />
            {cart.data.issues.length > 0 ? (
              <Button className="h-10 text-[15px]" disabled>
                Conectar e finalizar
              </Button>
            ) : (
              <Button asChild className={cn('h-10 text-[15px]', pillOnMobile)}>
                <Link to="/checkout">Conectar e finalizar</Link>
              </Button>
            )}
            <Link to="/" onClick={goToCatalog} className="text-center text-[15px] text-highlight underline-offset-4 hover:underline">
              Continuar explorando
            </Link>
          </aside>
        </div>
      )}
      <AlsoViewed />
    </>
  )
}
