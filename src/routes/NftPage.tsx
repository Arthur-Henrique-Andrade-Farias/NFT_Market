import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Link as LinkIcon, Mail, ShoppingCart, Star } from 'lucide-react'
import { useState } from 'react'
import { Breadcrumb } from '@/components/Breadcrumb'
import { MobileTopBar, roundButton } from '@/components/layout/MobileTopBar'
import { FavoriteButton } from '@/components/FavoriteButton'
import { NftImage } from '@/components/NftImage'
import { NftRow } from '@/components/NftRow'
import { QuantityStepper } from '@/components/QuantityStepper'
import { EmptyState, ErrorState, Notice, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LISTING_NETWORK_LABEL, type Edition, type NftDetail } from '@/contracts'
import { useAddToCart, useCart } from '@/features/cart'
import { useNft, useNftList } from '@/features/catalog'
import { toApiError } from '@/lib/api-error'
import { formatEth } from '@/lib/eth'
import { toast } from '@/lib/notify'
import { pillButton } from '@/lib/styles'
import { useIsMobile } from '@/lib/use-is-mobile'
import { useTitle } from '@/lib/use-title'
import { cn } from '@/lib/utils'
import { searchToQuery } from './home-search'

const isBuyable = (edition: Edition) => edition.available && edition.stock > 0

function DetailSkeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[minmax(0,572px)_minmax(0,1fr)]" aria-busy="true" aria-label="Carregando NFT" data-testid="detail-skeleton">
      <div className="grid grid-cols-[72px_1fr] gap-4 sm:grid-cols-[100px_1fr] sm:gap-7">
        <div className="grid content-start gap-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="aspect-square w-full" />
          ))}
        </div>
        <Skeleton className="aspect-square w-full rounded-none" />
      </div>
      <div className="grid content-start gap-4">
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-7 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-20 w-2/3" />
      </div>
    </div>
  )
}

function Gallery({ nft }: { nft: NftDetail }) {
  const [selected, setSelected] = useState(0)
  const current = nft.gallery[selected] ?? nft.gallery[0]
  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-[100px_minmax(0,1fr)] md:gap-7">
      <div role="group" aria-label="Imagens do NFT" className="order-2 flex gap-3 md:order-none md:grid md:content-start md:gap-4">
        {nft.gallery.map((item, index) => (
          <button
            key={item.image.small}
            type="button"
            aria-label={`Mostrar imagem ${index + 1} de ${nft.gallery.length}: ${item.alt}`}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={cn('w-14 overflow-hidden rounded-md border-2 md:w-auto', index === selected ? 'border-primary' : 'border-transparent opacity-80 hover:opacity-100')}
          >
            <img src={item.image.small} alt="" width={480} height={480} className="aspect-square w-full object-cover" />
          </button>
        ))}
      </div>
      {current ? (
        <div className="grid aspect-square min-w-0 place-items-center md:bg-card md:p-5">
          <NftImage
            image={current.image}
            sizes="(min-width: 768px) 404px, 92vw"
            alt={current.alt}
            fetchPriority="high"
            className="aspect-square w-full rounded-3xl object-cover"
            data-testid="gallery-main"
            data-view={selected}
          />
        </div>
      ) : null}
    </div>
  )
}

function Rating({ rating, compact = false }: { rating: NftDetail['rating']; compact?: boolean }) {
  const rounded = Math.round(rating.average)
  const average = rating.average.toFixed(1).replace('.', ',')
  if (compact) {
    return (
      <p className="flex shrink-0 items-center gap-1 rounded-full border border-primary/60 px-2.5 py-0.5 text-sm">
        <Star aria-hidden="true" className="size-3.5 fill-primary text-primary" />
        <span className="sr-only">Nota </span>
        <span className="font-medium">{average}</span>
        <span className="text-muted-foreground">
          ({rating.count})<span className="sr-only"> avaliações</span>
        </span>
      </p>
    )
  }
  return (
    <p className="flex flex-wrap items-center gap-1 text-[15px] tracking-wide">
      <span className="sr-only">Nota {average} de 5.</span>
      <span aria-hidden="true" className="flex gap-1">
        {Array.from({ length: 5 }, (_, index) => (
          <Star key={index} className={cn('size-[15px]', index < rounded ? 'fill-primary text-primary' : 'text-subtle')} />
        ))}
      </span>
      <span className="ml-1">{rating.count} avaliações de colecionadores</span>
    </p>
  )
}

function PurchasePanel({ nft }: { nft: NftDetail }) {
  const { edition: requestedId } = useSearch({ from: '/nft/$nftId' })
  const navigate = useNavigate({ from: '/nft/$nftId' })
  const cart = useCart()
  const addToCart = useAddToCart()
  const [quantity, setQuantity] = useState(1)
  const isMobile = useIsMobile()
  const cartCount = cart.data?.summary.itemCount ?? 0

  const requested = nft.editions.find((edition) => edition.id === requestedId)
  const fallback = nft.editions.find(isBuyable) ?? nft.editions[0]
  // Edição pedida na URL inexistente ou indisponível: cai para a primeira comprável e avisa.
  const edition = requested && isBuyable(requested) ? requested : fallback
  const requestedUnavailable = Boolean(requestedId) && edition?.id !== requestedId

  if (!edition) return <Notice tone="warning">Este NFT não possui edições cadastradas.</Notice>

  const inCart = cart.data?.items.find((item) => item.nftId === nft.id && item.editionId === edition.id)?.quantity ?? 0
  const limit = isBuyable(edition) ? Math.min(edition.stock, edition.maxPerOrder) : 0
  const remaining = Math.max(limit - inCart, 0)
  const safeQuantity = Math.min(quantity, Math.max(remaining, 1))
  const canBuy = remaining > 0

  const add = (thenGoToCart: boolean) =>
    addToCart.mutate(
      { nftId: nft.id, editionId: edition.id, quantity: safeQuantity },
      {
        onSuccess: () => {
          setQuantity(1)
          if (thenGoToCart) void navigate({ to: '/cart' })
          else toast.success(`${nft.name} (${edition.name}) adicionado ao carrinho.`)
        },
      },
    )

  const selectEdition = (id: string) => {
    setQuantity(1)
    void navigate({ search: { edition: id }, replace: true, resetScroll: false })
  }

  return (
    <div className="grid min-w-0 gap-4 [&>*]:min-w-0">
      {requestedUnavailable ? (
        <Notice tone="warning">
          {requested ? `A edição ${requested.name} está indisponível.` : 'A edição solicitada não existe.'} Mostrando {edition.name}.
        </Notice>
      ) : null}

      {isMobile ? null : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-primary/30 pb-2">
          <p className="text-[22px] font-bold text-highlight" data-testid="detail-price">
            {formatEth(edition.priceEth)}
          </p>
          <Rating rating={nft.rating} />
        </div>
      )}

      <div>
        <h2 className="text-[15px] font-bold max-md:sr-only">Sobre este NFT:</h2>
        <p className="mt-2 text-sm leading-6 tracking-wide text-muted-foreground">{nft.summary}</p>
      </div>

      <fieldset>
        <legend className="text-[15px] font-bold">Edição:</legend>
        {/* Pílulas do layout com semântica de radiogroup (setas alternam a seleção). */}
        <div role="radiogroup" aria-label="Edição" className="mt-3 flex flex-wrap gap-2">
          {nft.editions.map((option, index) => {
            const buyable = isBuyable(option)
            const checked = option.id === edition.id
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                id={`edition-${option.id}`}
                aria-checked={checked}
                aria-label={`${option.name} — ${buyable ? `${formatEth(option.priceEth)}, ${option.stock} disponíveis` : 'esgotada'}`}
                disabled={!buyable}
                tabIndex={checked ? 0 : -1}
                onClick={() => selectEdition(option.id)}
                onKeyDown={(event) => {
                  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
                  if (!step) return
                  event.preventDefault()
                  // Procura a próxima edição comprável na direção da seta.
                  for (let offset = 1; offset <= nft.editions.length; offset++) {
                    const candidate = nft.editions[(index + step * offset + nft.editions.length * offset) % nft.editions.length]
                    if (candidate && isBuyable(candidate)) {
                      selectEdition(candidate.id)
                      document.getElementById(`edition-${candidate.id}`)?.focus()
                      break
                    }
                  }
                }}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-sm uppercase transition-colors',
                  checked ? 'border-primary font-bold text-highlight' : 'border-border text-muted-foreground hover:border-primary',
                  !buyable && 'cursor-not-allowed line-through opacity-60',
                )}
              >
                {option.name}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-sm text-subtle" data-testid={`edition-${edition.id}-info`}>
          {isBuyable(edition) ? `${formatEth(edition.priceEth)} · ${edition.stock} disponíveis` : 'Esgotada'}
        </p>
      </fieldset>

      {!canBuy ? (
        <Notice tone="warning">
          {isBuyable(edition) ? `Você já tem no carrinho o limite de ${limit} unidade(s) desta edição.` : 'Este NFT está esgotado no momento.'}
        </Notice>
      ) : null}

      {isMobile ? (
        // Frame mobile: quantidade, preço e ações ficam fixos no rodapé da tela.
        <div className="fixed inset-x-0 bottom-0 z-30 grid gap-4 rounded-t-[28px] bg-card px-6 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(0_0_0/0.5)]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-[15px] font-medium text-muted-foreground">Qtd.</span>
              <QuantityStepper size="sm" value={safeQuantity} max={Math.max(remaining, 1)} onChange={setQuantity} label="Quantidade" disabled={addToCart.isPending || !canBuy} />
            </div>
            <p className="text-xl font-bold text-highlight" data-testid="detail-price">
              {formatEth(edition.priceEth)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" className={cn(pillButton, 'h-14 flex-1 text-base')} disabled={!canBuy || addToCart.isPending} onClick={() => add(true)}>
              Comprar NFT
            </button>
            <button type="button" className="relative grid size-14 shrink-0 place-items-center rounded-full bg-secondary text-highlight disabled:opacity-40" aria-label="Adicionar ao carrinho" disabled={!canBuy || addToCart.isPending} onClick={() => add(false)}>
              <ShoppingCart aria-hidden="true" className="size-5" />
              {cartCount > 0 ? (
                <span aria-hidden="true" data-testid="cart-count" className="absolute top-2 right-2 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {cartCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <QuantityStepper value={safeQuantity} max={Math.max(remaining, 1)} onChange={setQuantity} label="Quantidade" disabled={addToCart.isPending || !canBuy} />
          <div className="ml-auto flex flex-wrap gap-2">
            <Button className="h-10 px-8 uppercase" disabled={!canBuy || addToCart.isPending} onClick={() => add(true)}>
              Comprar
            </Button>
            <Button variant="outline" size="icon" className="size-10 border-primary bg-transparent" aria-label="Adicionar ao carrinho" disabled={!canBuy || addToCart.isPending} onClick={() => add(false)}>
              <ShoppingCart aria-hidden="true" />
            </Button>
            <FavoriteButton nftId={nft.id} name={nft.name} withLabel className="h-10 border-primary bg-transparent" />
          </div>
        </div>
      )}
      <p className="text-sm text-subtle" data-testid="quantity-limit">
        Limite de {limit} por pedido{inCart > 0 ? ` · ${inCart} no carrinho` : ''}
      </p>

      <dl className="grid gap-3 text-[15px] tracking-wide text-muted-foreground">
        <div className="flex gap-2">
          <dt>ID do token:</dt>
          <dd>{nft.tokenId}</dd>
        </div>
        <div className="flex gap-2">
          <dt>Coleção:</dt>
          <dd>
            {nft.series} · {nft.collection.name}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt>Atributos:</dt>
          <dd>{nft.attributes.join(', ')}</dd>
        </div>
      </dl>
      <Share nft={nft} />
    </div>
  )
}

/** "Compartilhar este NFT": links reais de compartilhamento e cópia do endereço. */
function Share({ nft }: { nft: NftDetail }) {
  const url = typeof window === 'undefined' ? '' : `${window.location.origin}/nft/${nft.id}`
  const text = `${nft.name} na Kurio`
  const link = 'grid size-7 place-items-center rounded text-foreground transition-colors hover:text-highlight'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copiado.')
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-1 text-[15px] font-bold tracking-wide max-md:hidden">
      <span className="mr-1">Compartilhar este NFT:</span>
      <a className={link} href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no LinkedIn (abre em nova aba)">
        <span aria-hidden="true" className="text-sm font-bold">in</span>
      </a>
      <a className={link} href={`mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}`} aria-label="Compartilhar por e-mail">
        <Mail aria-hidden="true" className="size-4" />
      </a>
      <a className={link} href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no X (abre em nova aba)">
        <span aria-hidden="true" className="text-sm font-bold">𝕏</span>
      </a>
      <button type="button" className={link} onClick={copy} aria-label="Copiar link do NFT">
        <LinkIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}

const formatDay = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso))

/** Abas do layout: "Detalhes do NFT" e "Avaliações de colecionadores (N)". */
function DetailTabs({ nft }: { nft: NftDetail }) {
  const [tab, setTab] = useState<'details' | 'reviews'>('details')
  const tabs = [
    { id: 'details' as const, label: 'Detalhes do NFT' },
    { id: 'reviews' as const, label: `Avaliações de colecionadores (${nft.rating.count})` },
  ]
  return (
    <section aria-label="Informações do NFT" className="mt-16">
      <div role="tablist" aria-label="Informações do NFT" className="flex flex-wrap gap-x-8 border-b border-primary/30">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
              const next = item.id === 'details' ? 'reviews' : 'details'
              setTab(next)
              document.getElementById(`tab-${next}`)?.focus()
            }}
            className={cn('-mb-px border-b-2 pb-2 text-base tracking-wide transition-colors hover:text-highlight', tab === item.id ? 'border-primary font-bold text-highlight' : 'border-transparent')}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'details' ? (
        <div role="tabpanel" id="panel-details" aria-labelledby="tab-details" className="mt-4 grid gap-5 text-sm leading-6 tracking-wide text-muted-foreground">
          <p>{nft.description}</p>
          <p>
            A propriedade inclui a arte em alta resolução, lançamentos exclusivos para colecionadores e um registro permanente de procedência registrada na rede. {nft.creator} recebe{' '}
            {nft.royaltyPercent}% de direitos autorais nas vendas secundárias, apoiando novos trabalhos e lançamentos da comunidade.
          </p>
          <dl className="grid gap-4">
            <div>
              <dt className="font-bold text-foreground">Rede:</dt>
              <dd>Cunhado na {LISTING_NETWORK_LABEL[nft.network]} com procedência imutável e metadados armazenados no IPFS.</dd>
            </div>
            <div>
              <dt className="font-bold text-foreground">Contrato:</dt>
              <dd>Direitos autorais do criador: {nft.royaltyPercent}% nas vendas secundárias, pagos automaticamente pelos mercados compatíveis.</dd>
            </div>
            <div>
              <dt className="font-bold text-foreground">Direitos autorais:</dt>
              <dd>{nft.contractAddress} · Contrato inteligente ERC-721 verificado (simulado).</dd>
            </div>
          </dl>
        </div>
      ) : (
        <div role="tabpanel" id="panel-reviews" aria-labelledby="tab-reviews" className="mt-4 grid gap-4">
          <p className="text-sm text-muted-foreground">
            Nota média {nft.rating.average.toFixed(1).replace('.', ',')} de 5, em {nft.rating.count} avaliações. Exibindo as mais recentes.
          </p>
          <ul className="grid gap-3">
            {nft.reviews.map((review) => (
              <li key={review.id} className="bg-card p-4" data-testid="review">
                <p className="flex flex-wrap items-center gap-x-3 text-sm">
                  <span className="font-bold">@{review.author}</span>
                  <span className="text-highlight" aria-label={`Nota ${review.rating} de 5`}>
                    {'★'.repeat(review.rating)}
                    <span className="text-subtle">{'★'.repeat(5 - review.rating)}</span>
                  </span>
                  <span className="text-subtle">{formatDay(review.date)}</span>
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{review.text}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Related({ nft }: { nft: NftDetail }) {
  // Mesma coleção primeiro; se houver poucos, completa com a mesma rede.
  const related = useNftList({ ...searchToQuery({}), network: [nft.network], pageSize: 16 })
  const all = related.data?.items.filter((item) => item.id !== nft.id) ?? []
  const items = [...all.filter((item) => item.collection.id === nft.collection.id), ...all.filter((item) => item.collection.id !== nft.collection.id)].slice(0, 15)
  if (related.isError || (related.isSuccess && items.length === 0)) return null
  return <NftRow title="Mais desta coleção" titleId="related-title" items={items} loading={related.isPending} />
}

export function NftPage() {
  const { nftId } = useParams({ from: '/nft/$nftId' })
  const nft = useNft(nftId)
  useTitle(nft.data?.name ?? 'NFT')

  if (nft.isPending) return <DetailSkeleton />
  if (nft.isError) {
    if (toApiError(nft.error).code === 'NOT_FOUND') {
      return (
        <EmptyState
          title="NFT não encontrado"
          description="O link pode estar incorreto ou o NFT foi removido do catálogo."
          action={
            <Button asChild>
              <Link to="/">Voltar ao catálogo</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState error={nft.error} onRetry={() => void nft.refetch()} title="Não foi possível carregar o NFT" />
  }

  const data = nft.data
  return (
    <>
      <MobileTopBar action={<FavoriteButton nftId={data.id} name={data.name} className={cn(roundButton, 'bg-card')} />} />
      <div className="max-md:hidden">
        <Breadcrumb />
      </div>
      <div className="grid gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,572px)_minmax(0,1fr)]">
        <Gallery nft={data} />
        {/* No mobile as informações ficam em um painel arredondado, como no frame. */}
        <div className="grid min-w-0 content-start gap-2 max-md:-mx-4 max-md:rounded-t-[28px] max-md:bg-card max-md:px-6 max-md:pt-8 max-md:pb-6">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl font-bold tracking-wide md:text-[28px]">{data.name}</h1>
            <div className="md:hidden">
              <Rating rating={data.rating} compact />
            </div>
            <RefreshingBadge active={nft.isFetching} />
          </div>
          <PurchasePanel key={data.id} nft={data} />
        </div>
      </div>

      <DetailTabs nft={data} />

      <Related nft={data} />
      {/* Espaço para a barra fixa de compra do mobile. */}
      <div aria-hidden="true" className="h-40 md:hidden" />
    </>
  )
}
