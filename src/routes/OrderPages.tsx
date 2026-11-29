import { Link, useParams } from '@tanstack/react-router'
import { CircleX, Copy, Loader, X } from 'lucide-react'
import { toast } from '@/lib/notify'
import { MobileTopBar } from '@/components/layout/MobileTopBar'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import { PricingSummary, PricingSummarySkeleton } from '@/components/PricingSummary'
import { EmptyState, ErrorState, RefreshingBadge } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { NETWORKS, WALLET_PROVIDER_LABEL, type Order, type OrderStatus } from '@/contracts'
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

const shortHash = (hash: string) => `${hash.slice(0, 6)}…${hash.slice(-4)}`
const formatDay = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso))

function Receipt({ order }: { order: Order }) {
  return (
    <div className="grid gap-3 px-6 sm:px-11">
      <h2 className="text-[15px]">Detalhes da transação</h2>
      <table className="w-full text-left">
        <caption className="sr-only">Itens do pedido</caption>
        <thead>
          <tr className="border-b border-primary/30 text-base">
            <th scope="col" className="pb-2 font-bold">NFTs</th>
            <th scope="col" className="pb-2 text-center font-bold">Edições</th>
            <th scope="col" className="pb-2 text-right font-bold">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} data-testid="receipt-item">
              <td className="py-2">
                <div className="flex items-center gap-3">
                  <img src={item.image.small} alt="" width={480} height={480} className="size-[65px] rounded-md object-cover" />
                  <div>
                    <p className="font-bold">{item.name}</p>
                    <p className="text-sm text-subtle">
                      ID do token: {item.tokenId} · {item.editionName} · {formatEth(item.unitPriceEth)}
                    </p>
                  </div>
                </div>
              </td>
              <td className="py-2 text-center text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                (x {item.quantity})
              </td>
              <td className="py-2 text-right text-lg font-bold whitespace-nowrap text-highlight tabular-nums">{formatEth(item.lineTotalEth)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-b border-primary/30 pb-3 sm:pl-[30%]">
        <PricingSummary summary={order.summary} coupon={order.coupon} />
      </div>
    </div>
  )
}

export function OrderPage() {
  const { orderId } = useParams({ from: '/auth/orders/$orderId' })
  const order = useOrder(orderId)
  useTitle(`Pedido ${orderId}`)

  if (order.isPending) {
    return (
      <div className="mx-auto grid max-w-[578px] gap-4 bg-card p-6" aria-busy="true" aria-label="Carregando pedido">
        <Skeleton className="mx-auto size-20" />
        <Skeleton className="mx-auto h-7 w-2/3" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-40 w-full" />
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
  const networkLabel = NETWORKS[data.network].label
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
    <article className="relative mx-auto grid max-w-[578px] gap-6 border-b-[10px] border-primary bg-card pt-6 pb-10 md:mt-16" data-testid="order-view" data-order-id={data.id}>
      <Link to="/" aria-label="Fechar e voltar ao início" className="absolute top-4 right-4 grid size-8 place-items-center text-highlight">
        <X aria-hidden="true" className="size-5" />
      </Link>
      <header className="grid justify-items-center gap-3 px-6 text-center">
        {data.status === 'confirmed' ? (
          <img src="/thank-you.svg" alt="" width={80} height={80} />
        ) : data.status === 'declined' ? (
          <CircleX aria-hidden="true" className="size-16 text-destructive" />
        ) : (
          <Loader aria-hidden="true" className="size-16 animate-spin text-highlight" />
        )}
        <h1 className="text-base tracking-wide text-muted-foreground" data-testid="order-title">
          {data.status === 'confirmed' ? 'Seus NFTs agora estão na sua carteira' : data.status === 'declined' ? 'Pagamento recusado' : 'Pagamento em processamento'}
        </h1>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <p className="text-sm text-subtle">Pedido {data.id}</p>
          <StatusBadge status={data.status} />
          <RefreshingBadge active={order.isFetching} />
        </div>
        {data.status !== 'confirmed' ? (
          <p className="text-sm leading-6 text-muted-foreground" role="status">
            {data.status === 'pending'
              ? 'Aguardando a confirmação da rede simulada. Você pode sair desta página: o pedido continua sendo acompanhado.'
              : `${data.declineReason ?? 'O pagamento não foi aprovado.'} Nenhum valor foi cobrado e seus itens continuam no carrinho.`}
          </p>
        ) : null}
      </header>

      <dl className="grid grid-cols-2 gap-y-3 border-y border-primary px-6 py-4 text-sm sm:grid-cols-[1.35fr_1fr_1fr_1fr] sm:px-9">
        <div className="sm:pr-3">
          <dt className="font-bold text-muted-foreground">ID da transação</dt>
          <dd className="text-muted-foreground">
            {data.txHash ? (
              <>
                <span title={data.txHash} data-testid="tx-hash-short">{shortHash(data.txHash)}</span>
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className="sm:border-l sm:border-primary sm:px-3">
          <dt className="text-muted-foreground">Data</dt>
          <dd className="text-muted-foreground">{formatDay(data.updatedAt)}</dd>
        </div>
        <div className="sm:border-l sm:border-primary sm:px-3">
          <dt className="text-muted-foreground">Total</dt>
          <dd className="text-muted-foreground tabular-nums">{formatEth(data.summary.totalEth)}</dd>
        </div>
        <div className="sm:border-l sm:border-primary sm:pl-3">
          <dt className="font-bold text-muted-foreground">Carteira</dt>
          <dd className="text-muted-foreground">
            {WALLET_PROVIDER_LABEL[data.wallet.provider]}
            <span className="sr-only">
              {' '}— {data.wallet.label}, {data.wallet.address}
            </span>
          </dd>
        </div>
      </dl>

      <Receipt order={data} />

      <div className="grid justify-items-center gap-5 px-6 sm:px-11">
        {data.status === 'confirmed' ? (
          <>
            <p className="text-center text-sm leading-6 tracking-wide text-muted-foreground">
              Transação confirmada na {networkLabel}. A propriedade foi transferida para sua carteira conectada e registrada na rede.
            </p>
            {/* O explorador é simulado: o botão abre a transação aqui mesmo, sem sair do site. */}
            <Dialog>
              <DialogTrigger asChild>
                <Button className="h-12 px-4 text-base">Ver no Etherscan</Button>
              </DialogTrigger>
              <DialogContent className="rounded-none border-0 border-b-[10px] border-primary bg-card sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Etherscan (simulado)</DialogTitle>
                  <DialogDescription>Transação de demonstração: não existe em uma rede real.</DialogDescription>
                </DialogHeader>
                <dl className="grid gap-3 text-sm" data-testid="explorer">
                  <div>
                    <dt className="text-subtle">Hash da transação</dt>
                    <dd className="break-all" data-testid="tx-hash">{data.txHash}</dd>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-subtle">Status</dt>
                      <dd className="text-success">✓ Sucesso</dd>
                    </div>
                    <div>
                      <dt className="text-subtle">Rede</dt>
                      <dd>{networkLabel}</dd>
                    </div>
                    <div>
                      <dt className="text-subtle">Valor</dt>
                      <dd className="tabular-nums">{formatEth(data.summary.totalEth)}</dd>
                    </div>
                    <div>
                      <dt className="text-subtle">Taxa de rede</dt>
                      <dd className="tabular-nums">{formatEth(data.summary.networkFeeEth)}</dd>
                    </div>
                  </div>
                  <div>
                    <dt className="text-subtle">Para (carteira do colecionador)</dt>
                    <dd className="break-all">{data.wallet.address}</dd>
                  </div>
                  <div>
                    <dt className="text-subtle">Endereço no explorador</dt>
                    <dd className="break-all text-muted-foreground">{data.explorerUrl}</dd>
                  </div>
                </dl>
                <Button variant="outline" className="justify-self-start border-primary" onClick={copyHash}>
                  <Copy aria-hidden="true" /> Copiar hash
                </Button>
              </DialogContent>
            </Dialog>
          </>
        ) : null}
        <div className="flex flex-wrap justify-center gap-3">
          {data.status === 'declined' ? (
            <Button asChild>
              <Link to="/cart">Voltar ao carrinho</Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="border-primary">
              <Link to="/">Continuar comprando</Link>
            </Button>
          )}
          <Button asChild variant="outline" className="border-primary">
            <Link to="/orders">Meus pedidos</Link>
          </Button>
        </div>
      </div>
    </article>
  )
}

export function OrdersPage() {
  useTitle('Pedidos')
  const orders = useOrders()
  return (
    <>
      <MobileTopBar title="Pedidos" />
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-base max-md:sr-only">Meus pedidos</h1>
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
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 bg-card p-4" data-testid="order-row">
              <div>
                <h2 className="text-base">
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
  useTitle('Lista de interesse')
  const favorites = useFavorites()
  return (
    <>
      <MobileTopBar title="Favoritos" />
      <h1 className="mb-6 text-base max-md:sr-only">Lista de interesse</h1>
      {favorites.isPending ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3" aria-busy="true" aria-label="Carregando favoritos">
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
        <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3" data-testid="favorites-grid">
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
      titleAs="h1"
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
