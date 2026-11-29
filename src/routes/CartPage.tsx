import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { TextField } from '@/components/FormField'
import { PricingSummary, PricingSummarySkeleton } from '@/components/PricingSummary'
import { QuantityStepper } from '@/components/QuantityStepper'
import { EmptyState, ErrorState, Notice, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Cart, CartItem } from '@/contracts'
import { useApplyCoupon, useCart, useRemoveCartItem, useRemoveCoupon, useUpdateCartItem } from '@/features/cart'
import { toApiError } from '@/lib/api-error'
import { formatEth } from '@/lib/eth'
import { useTitle } from '@/lib/use-title'

function CartRow({ item }: { item: CartItem }) {
  const update = useUpdateCartItem()
  const remove = useRemoveCartItem()
  const busy = update.isPending || remove.isPending
  return (
    <li className="grid grid-cols-[64px_1fr] gap-3 rounded-lg bg-card p-3 sm:grid-cols-[72px_1fr_auto_auto_auto] sm:items-center sm:gap-4" data-testid="cart-item" data-item-id={item.id}>
      <img src={item.image} alt={`Arte do NFT ${item.name}`} width={600} height={600} className="aspect-square w-full rounded-md object-cover" />
      <div className="min-w-0">
        <h2 className="truncate font-sans text-base font-semibold tracking-normal">
          <Link to="/nft/$nftId" params={{ nftId: item.nftId }} search={{ edition: item.editionId }} className="underline-offset-4 hover:underline">
            {item.name}
          </Link>
        </h2>
        <p className="text-sm text-muted-foreground">
          Edição {item.editionName} · <span data-testid="cart-unit-price">{formatEth(item.unitPriceEth)}</span> cada
        </p>
        {!item.available ? (
          <p className="mt-1 text-sm font-medium text-destructive">⚠ Indisponível — remova para continuar</p>
        ) : item.quantity > item.maxQuantity ? (
          <p className="mt-1 text-sm font-medium text-warning">⚠ Restam {item.maxQuantity} — reduza a quantidade</p>
        ) : null}
      </div>
      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:contents">
        <QuantityStepper
          value={item.quantity}
          max={Math.max(item.maxQuantity, 1)}
          label={`Quantidade de ${item.name}`}
          disabled={busy || !item.available}
          onChange={(quantity) => update.mutate({ itemId: item.id, quantity })}
        />
        <p className="font-semibold tabular-nums sm:min-w-28 sm:text-right" data-testid="cart-line-total">
          {formatEth(item.lineTotalEth)}
        </p>
        <Button variant="ghost" size="icon" aria-label={`Remover ${item.name} do carrinho`} disabled={busy} onClick={() => remove.mutate({ itemId: item.id, name: item.name })}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  )
}

const couponSchema = z.object({ code: z.string().trim().min(1, 'Informe o código do cupom') })

function CouponForm({ cart }: { cart: Cart }) {
  const apply = useApplyCoupon()
  const remove = useRemoveCoupon()
  const form = useForm({ resolver: zodResolver(couponSchema), defaultValues: { code: '' } })

  if (cart.coupon) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border border-success/60 px-3 py-2 text-sm" data-testid="coupon-applied">
        <span>
          <span aria-hidden="true">✓ </span>Cupom <strong>{cart.coupon.code}</strong> — {cart.coupon.description}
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
      onError: (error) => form.setError('code', { message: toApiError(error).fields.code ?? toApiError(error).message }),
    }),
  )

  return (
    <form onSubmit={onSubmit} noValidate className="flex items-start gap-2">
      <TextField label="Cupom de desconto" placeholder="Ex.: APE10" autoComplete="off" fieldClassName="flex-1" error={form.formState.errors.code?.message} {...form.register('code')} />
      <Button type="submit" variant="outline" className="mt-[22px]" disabled={apply.isPending}>
        {apply.isPending ? 'Aplicando…' : 'Aplicar'}
      </Button>
    </form>
  )
}

function CartSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]" aria-busy="true" aria-label="Carregando carrinho">
      <div className="grid gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-[98px] w-full" />
        ))}
      </div>
      <div className="grid content-start gap-4 rounded-xl bg-card p-5">
        <Skeleton className="h-7 w-1/2" />
        <PricingSummarySkeleton />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}

export function CartPage() {
  useTitle('Carrinho')
  const cart = useCart()

  return (
    <>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-3xl">Carrinho</h1>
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
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="grid content-start gap-3">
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
          <aside aria-labelledby="summary-title" className="grid content-start gap-4 self-start rounded-xl bg-card p-5">
            <h2 id="summary-title" className="text-xl">
              Resumo
            </h2>
            <CouponForm cart={cart.data} />
            <PricingSummary summary={cart.data.summary} coupon={cart.data.coupon} feeLabel="Taxa de rede estimada (Ethereum)" />
            {cart.data.issues.length > 0 ? (
              <Button size="lg" disabled>
                Finalizar compra
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link to="/checkout">Finalizar compra</Link>
              </Button>
            )}
            <Button asChild variant="link">
              <Link to="/">Continuar comprando</Link>
            </Button>
          </aside>
        </div>
      )}
    </>
  )
}
