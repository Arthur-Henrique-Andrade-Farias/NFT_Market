import { Skeleton } from '@/components/ui/skeleton'
import { NETWORKS, type Coupon, type PricingSummary as Summary } from '@/contracts'
import { formatEth } from '@/lib/eth'

/** Resumo de valores — sempre os números devolvidos pela API (carrinho, cotação ou pedido). */
export function PricingSummary({ summary, coupon, estimated = false }: { summary: Summary; coupon: Coupon | null; estimated?: boolean }) {
  return (
    <dl className="grid gap-3" data-testid="pricing-summary">
      <div className="flex justify-between gap-4">
        <dt>
          Subtotal <span className="sr-only">({summary.itemCount} {summary.itemCount === 1 ? 'item' : 'itens'})</span>
        </dt>
        <dd className="text-lg tabular-nums" data-testid="summary-subtotal">{formatEth(summary.subtotalEth)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>Desconto do lançamento{coupon ? ` (${coupon.code})` : ''}</dt>
        <dd className="tabular-nums" data-testid="summary-discount">
          {coupon ? `− ${formatEth(summary.discountEth)}` : '(−) 0,00'}
        </dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>
          Taxa de rede <span className="text-sm text-subtle">({NETWORKS[summary.network].label})</span>
        </dt>
        <dd className="text-lg tabular-nums" data-testid="summary-fee">{formatEth(summary.networkFeeEth)}</dd>
      </div>
      {estimated ? <p className="-mt-2 text-right text-xs text-highlight">Taxa estimada</p> : null}
      <div className="mt-1 flex justify-between gap-4 border-t pt-4 text-lg font-bold">
        <dt>Total</dt>
        <dd className="tabular-nums text-highlight" data-testid="summary-total">{formatEth(summary.totalEth)}</dd>
      </div>
    </dl>
  )
}

export function PricingSummarySkeleton() {
  return (
    <div className="grid gap-3" data-testid="summary-skeleton">
      <Skeleton className="h-7 w-full" />
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-7 w-full" />
      <Skeleton className="mt-1 h-11 w-full" />
    </div>
  )
}
