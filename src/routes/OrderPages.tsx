import { Link, useParams } from '@tanstack/react-router'
import { CircleCheck, CircleX, Copy, Loader } from 'lucide-react'
import { toast } from '@/lib/notify'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import { PricingSummary, PricingSummarySkeleton } from '@/components/PricingSummary'
import { EmptyState, ErrorState, RefreshingBadge } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { NETWORKS, type Order, type OrderStatus } from '@/contracts'
import { useFavorites } from '@/features/catalog'
import { useOrder, useOrders } from '@/features/orders'
import { toApiError } from '@/lib/api-error'
import { formatEth } from '@/lib/eth'
import { useTitle } from '@/lib/use-title'

const STATUS_LABEL: Record<OrderStatus, string> = { pending: 'Pendente', confirmed: 'Confirmado', declined: 'Recusado' }
const STATUS_ICON: Record<OrderStatus, string> = { pending: '…', confirmed: '✓', declined: '✕' }

function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge variant={status === 'confirmed' ? 'default' : 'secondary'} data-testid="order-status" data-status={status}>
      <span aria-hidden="true">{STATUS_ICON[status]}</span> {STATUS_LABEL[status]}
    </Badge>
  )
}

const formatDate = (iso: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))

function Receipt({ order }: { order: Order }) {
  return (
    <>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Itens do pedido</caption>
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="pb-2 font-medium">Item</th>
            <th scope="col" className="pb-2 text-right font-medium">Qtd.</th>
            <th scope="col" className="pb-2 text-right font-medium">Valor</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="border-t" data-testid="receipt-item">
              <td className="py-2">
                <div className="flex items-center gap-3">
                  <img src={item.image} alt="" width={600} height={600} className="size-10 rounded object-cover" />
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.editionName} · {formatEth(item.unitPriceEth)}
                    </p>
                  </div>
                </div>
              </td>
              <td className="py-2 text-right tabular-nums">{item.quantity}</td>
              <td className="py-2 text-right tabular-nums">{formatEth(item.lineTotalEth)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <PricingSummary summary={order.summary} coupon={order.coupon} />
    </>
  )
}

export function OrderPage() {
  const { orderId } = useParams({ from: '/auth/orders/$orderId' })
  const order = useOrder(orderId)
  useTitle(`Pedido ${orderId}`)

  if (order.isPending) {
    return (
      <div className="mx-auto grid max-w-xl gap-4 rounded-xl bg-card p-6" aria-busy="true" aria-label="Carregando pedido">
        <Skeleton className="mx-auto size-14 rounded-full" />
        <Skeleton className="mx-auto h-8 w-2/3" />
        <Skeleton className="h-32 w-full" />
        <PricingSummarySkeleton />
      </div>
    )
  }
  if (order.isError) {
    const code = toApiError(order.error).code
    if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
      return (
        <EmptyState
          title={code === 'FORBIDDEN' ? 'Você não tem acesso a este pedido' : 'Pedido não encontrado'}
          description={code === 'FORBIDDEN' ? 'Este pedido pertence a outra conta.' : 'Confira o número do pedido.'}
          action={
            <Button asChild>
              <Link to="/orders">Ver meus pedidos</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState error={order.error} onRetry={() => void order.refetch()} title="Não foi possível carregar o pedido" />
  }

  const data = order.data
  const copyHash = async () => {
    if (!data.txHash) return
    try {
      await navigator.clipboard.writeText(data.txHash)
      toast.success('Hash copiado.')
    } catch {
      toast.error('Não foi possível copiar o hash.')
    }
  }

  return (
    <article className="mx-auto grid max-w-xl gap-5 rounded-xl border-y-4 border-primary bg-card p-6" data-testid="order-view" data-order-id={data.id}>
      <header className="grid justify-items-center gap-2 text-center">
        {data.status === 'confirmed' ? (
          <CircleCheck aria-hidden="true" className="size-14 text-success" />
        ) : data.status === 'declined' ? (
          <CircleX aria-hidden="true" className="size-14 text-destructive" />
        ) : (
          <Loader aria-hidden="true" className="size-14 animate-spin text-primary" />
        )}
        <h1 className="text-2xl" data-testid="order-title">
          {data.status === 'confirmed' ? 'Compra confirmada!' : data.status === 'declined' ? 'Pagamento recusado' : 'Pagamento em processamento'}
        </h1>
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">Pedido {data.id}</p>
          <StatusBadge status={data.status} />
          <RefreshingBadge active={order.isFetching} />
        </div>
        <p className="text-sm text-muted-foreground" role="status">
          {data.status === 'pending'
            ? 'Aguardando a confirmação da rede simulada. Você pode sair desta página: o pedido continua sendo acompanhado.'
            : data.status === 'declined'
              ? `${data.declineReason ?? 'O pagamento não foi aprovado.'} Nenhum valor foi cobrado e seus itens continuam no carrinho.`
              : `Confirmado em ${formatDate(data.updatedAt)}.`}
        </p>
      </header>

      {data.status === 'confirmed' && data.txHash ? (
        <section aria-label="Transação" className="grid gap-1 rounded-md bg-background/60 p-3 text-sm">
          <p className="text-xs text-muted-foreground">Transação (simulada) · {NETWORKS[data.network].label}</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate font-mono text-xs" data-testid="tx-hash">{data.txHash}</code>
            <Button variant="ghost" size="icon-sm" aria-label="Copiar hash da transação" onClick={copyHash}>
              <Copy aria-hidden="true" />
            </Button>
          </div>
          <p className="text-xs break-all text-muted-foreground">Explorador simulado (não navegável): {data.explorerUrl}</p>
        </section>
      ) : null}

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Colecionador</dt>
          <dd>{data.collector.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Carteira</dt>
          <dd>{data.wallet.label}</dd>
          <dd className="font-mono text-xs break-all text-muted-foreground">{data.wallet.address}</dd>
        </div>
      </dl>

      <Receipt order={data} />

      <div className="flex flex-wrap justify-center gap-3">
        {data.status === 'declined' ? (
          <Button asChild>
            <Link to="/cart">Voltar ao carrinho</Link>
          </Button>
        ) : (
          <Button asChild>
            <Link to="/">Continuar comprando</Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link to="/orders">Meus pedidos</Link>
        </Button>
      </div>
    </article>
  )
}

export function OrdersPage() {
  useTitle('Pedidos')
  const orders = useOrders()
  return (
    <>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-3xl">Meus pedidos</h1>
        <RefreshingBadge active={orders.isFetching && !orders.isPending} />
      </div>
      {orders.isPending ? (
        <div className="grid gap-3" aria-busy="true" aria-label="Carregando pedidos">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full" />
          ))}
        </div>
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <EmptyState
          title="Você ainda não fez pedidos"
          action={
            <Button asChild>
              <Link to="/">Explorar catálogo</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3" aria-label="Pedidos">
          {orders.data.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-card p-4" data-testid="order-row">
              <div>
                <h2 className="font-sans text-base font-semibold tracking-normal">
                  <Link to="/orders/$orderId" params={{ orderId: order.id }} className="underline-offset-4 hover:underline">
                    Pedido {order.id}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {formatDate(order.createdAt)} · {order.summary.itemCount} {order.summary.itemCount === 1 ? 'item' : 'itens'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={order.status} />
                <p className="font-semibold tabular-nums">{formatEth(order.summary.totalEth)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function FavoritesPage() {
  useTitle('Favoritos')
  const favorites = useFavorites()
  return (
    <>
      <h1 className="mb-6 text-3xl">Favoritos</h1>
      {favorites.isPending ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4" aria-busy="true" aria-label="Carregando favoritos">
          {Array.from({ length: 4 }, (_, index) => (
            <NftCardSkeleton key={index} />
          ))}
        </div>
      ) : favorites.isError ? (
        <ErrorState error={favorites.error} onRetry={() => void favorites.refetch()} />
      ) : favorites.data.items.length === 0 ? (
        <EmptyState
          title="Nenhum favorito ainda"
          description="Toque no coração de um NFT para guardá-lo aqui."
          action={
            <Button asChild>
              <Link to="/">Explorar catálogo</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4" data-testid="favorites-grid">
          {favorites.data.items.map((nft) => (
            <li key={nft.id}>
              <NftCard nft={nft} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function NotFoundPage() {
  useTitle('Página não encontrada')
  return (
    <EmptyState
      title="Página não encontrada"
      description="O endereço acessado não existe neste marketplace."
      action={
        <Button asChild>
          <Link to="/">Ir para o início</Link>
        </Button>
      }
    />
  )
}
