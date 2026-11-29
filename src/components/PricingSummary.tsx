import { Skeleton } from '@/components/ui/skeleton'
import { NETWORKS, type Coupon, type PricingSummary as Summary } from '@/contracts'
import { formatEth } from '@/lib/eth'

/** Resumo de valores — sempre os números devolvidos pela API (carrinho, cotação ou pedido). */
export function PricingSummary({ summary, coupon, feeLabel }: { summary: Summary; coupon: Coupon | null; feeLabel?: string }) {
  return (
    <dl className="grid gap-2 text-sm" data-testid="pricing-summary">
      <div className="flex justify-between gap-4">
        <dt className="text-muted-foreground">Subtotal ({summary.itemCount} {summary.itemCount === 1 ? 'item' : 'itens'})</dt>
        <dd className="tabular-nums" data-testid="summary-subtotal">{formatEth(summary.subtotalEth)}</dd>
      </div>
      {coupon ? (
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Desconto ({coupon.code})</dt>
          <dd className="tabular-nums text-success" data-testid="summary-discount">− {formatEth(summary.discountEth)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between gap-4">
        <dt className="text-muted-foreground">{feeLabel ?? `Taxa de rede (${NETWORKS[summary.network].label})`}</dt>
        <dd className="tabular-nums" data-testid="summary-fee">{formatEth(summary.networkFeeEth)}</dd>
      </div>
      <div className="mt-1 flex justify-between gap-4 border-t pt-3 text-base font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums text-primary" data-testid="summary-total">{formatEth(summary.totalEth)}</dd>
      </div>
    </dl>
  )
}

export function PricingSummarySkeleton() {
  return (
    <div className="grid gap-2" data-testid="summary-skeleton">
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="mt-1 h-10 w-full" />
    </div>
  )
}
