import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ShoppingCart, Star } from 'lucide-react'
import { useState } from 'react'
import { Breadcrumb } from '@/components/Breadcrumb'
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
    <div className="grid min-w-0 grid-cols-[72px_minmax(0,1fr)] gap-4 sm:grid-cols-[100px_minmax(0,1fr)] sm:gap-7">
      <div role="group" aria-label="Imagens do NFT" className="grid content-start gap-4">
        {nft.gallery.map((item, index) => (
          <button
            key={item.image.small}
            type="button"
            aria-label={`Mostrar imagem ${index + 1} de ${nft.gallery.length}: ${item.alt}`}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={cn('overflow-hidden rounded-md border-2', index === selected ? 'border-primary' : 'border-transparent opacity-80 hover:opacity-100')}
          >
            <img src={item.image.small} alt="" width={480} height={480} className="aspect-square w-full object-cover" />
          </button>
        ))}
      </div>
      {current ? (
        <div className="grid aspect-square min-w-0 place-items-center bg-card p-3 sm:p-5">
          <NftImage
            image={current.image}
            sizes="(min-width: 768px) 404px, 70vw"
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

function Rating({ rating }: { rating: NftDetail['rating'] }) {
  const rounded = Math.round(rating.average)
  return (
    <p className="flex flex-wrap items-center gap-1 text-[15px] tracking-wide">
      <span className="sr-only">Nota {rating.average.toFixed(1).replace('.', ',')} de 5.</span>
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

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-primary/30 pb-2">
        <p className="text-[22px] font-bold text-highlight" data-testid="detail-price">
          {formatEth(edition.priceEth)}
        </p>
        <Rating rating={nft.rating} />
      </div>

      <div>
        <h2 className="text-[15px] font-bold">Sobre este NFT:</h2>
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
    </div>
  )
}

function Related({ nft }: { nft: NftDetail }) {
  // Mesma coleção primeiro; se houver poucos, completa com a mesma rede.
  const related = useNftList({ ...searchToQuery({}), network: [nft.network], pageSize: 12 })
  const all = related.data?.items.filter((item) => item.id !== nft.id) ?? []
  const items = [...all.filter((item) => item.collection.id === nft.collection.id), ...all.filter((item) => item.collection.id !== nft.collection.id)].slice(0, 5)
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
      <Breadcrumb />
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[minmax(0,572px)_minmax(0,1fr)]">
        <Gallery nft={data} />
        <div className="grid min-w-0 content-start gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-bold tracking-wide">{data.name}</h1>
            <RefreshingBadge active={nft.isFetching} />
          </div>
          <PurchasePanel key={data.id} nft={data} />
        </div>
      </div>

      <section aria-labelledby="about-title" className="mt-16">
        <div className="border-b border-primary/30">
          <h2 id="about-title" className="inline-block border-b-2 border-primary pb-2 text-base text-highlight">
            Detalhes do NFT
          </h2>
        </div>
        <div className="mt-4 grid gap-5 text-sm leading-6 tracking-wide text-muted-foreground">
          <p>{data.description}</p>
          <p>
            A propriedade inclui a arte em alta resolução, lançamentos exclusivos para colecionadores e um registro permanente de procedência registrada na rede. {data.creator} recebe{' '}
            {data.royaltyPercent}% de direitos autorais nas vendas secundárias, apoiando novos trabalhos e lançamentos da comunidade.
          </p>
          <dl className="grid gap-4">
            <div>
              <dt className="font-bold text-foreground">Rede:</dt>
              <dd>Cunhado na {LISTING_NETWORK_LABEL[data.network]} com procedência imutável e metadados armazenados no IPFS.</dd>
            </div>
            <div>
              <dt className="font-bold text-foreground">Direitos autorais:</dt>
              <dd>Direitos autorais do criador: {data.royaltyPercent}% nas vendas secundárias, pagos automaticamente pelos mercados compatíveis.</dd>
            </div>
            <div>
              <dt className="font-bold text-foreground">Contrato:</dt>
              <dd>{data.contractAddress} · Contrato inteligente ERC-721 (simulado).</dd>
            </div>
          </dl>
        </div>
      </section>

      <Related nft={data} />
    </>
  )
}
