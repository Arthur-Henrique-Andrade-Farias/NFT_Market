import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { toast } from '@/lib/notify'
import { FavoriteButton } from '@/components/FavoriteButton'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import { QuantityStepper } from '@/components/QuantityStepper'
import { EmptyState, ErrorState, Notice, RefreshingBadge } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { RARITY_LABEL, type Edition, type NftDetail } from '@/contracts'
import { useAddToCart, useCart } from '@/features/cart'
import { useNft, useNftList } from '@/features/catalog'
import { toApiError } from '@/lib/api-error'
import { formatEth } from '@/lib/eth'
import { useTitle } from '@/lib/use-title'
import { cn } from '@/lib/utils'
import { searchToQuery } from './home-search'

const isBuyable = (edition: Edition) => edition.available && edition.stock > 0

function DetailSkeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-[1.1fr_1fr]" aria-busy="true" aria-label="Carregando NFT" data-testid="detail-skeleton">
      <div className="grid grid-cols-[72px_1fr] gap-3">
        <div className="grid content-start gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="aspect-square w-full" />
          ))}
        </div>
        <Skeleton className="aspect-square w-full" />
      </div>
      <div className="grid content-start gap-4">
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}

function Gallery({ nft }: { nft: NftDetail }) {
  const [selected, setSelected] = useState(0)
  const current = nft.gallery[selected] ?? nft.gallery[0]
  return (
    <div className="grid grid-cols-[64px_1fr] gap-3 sm:grid-cols-[72px_1fr]">
      <div role="group" aria-label="Imagens do NFT" className="grid content-start gap-3">
        {nft.gallery.map((image, index) => (
          <button
            key={image.src}
            type="button"
            aria-label={`Mostrar imagem ${index + 1} de ${nft.gallery.length}: ${image.alt}`}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={cn('overflow-hidden rounded-md border-2', index === selected ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100')}
          >
            <img src={image.src} alt="" width={600} height={600} className="aspect-square w-full object-cover" />
          </button>
        ))}
      </div>
      {current ? (
        <img src={current.src} alt={current.alt} width={600} height={600} fetchPriority="high" className="aspect-square w-full rounded-xl object-cover" data-testid="gallery-main" />
      ) : null}
    </div>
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

  return (
    <div className="grid gap-5">
      {requestedUnavailable ? (
        <Notice tone="warning">
          {requested ? `A edição ${requested.name} está indisponível.` : 'A edição solicitada não existe.'} Mostrando {edition.name}.
        </Notice>
      ) : null}

      <p className="text-3xl font-semibold text-primary" data-testid="detail-price">
        {formatEth(edition.priceEth)}
      </p>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Edição</legend>
        <RadioGroup
          value={edition.id}
          onValueChange={(value) => {
            setQuantity(1)
            void navigate({ search: { edition: value }, replace: true, resetScroll: false })
          }}
          className="grid gap-2"
        >
          {nft.editions.map((option) => {
            const buyable = isBuyable(option)
            return (
              <div key={option.id} className={cn('flex items-center gap-3 rounded-md border bg-card px-3 py-2', option.id === edition.id && 'border-primary', !buyable && 'opacity-70')}>
                <RadioGroupItem id={`edition-${option.id}`} value={option.id} disabled={!buyable} />
                <Label htmlFor={`edition-${option.id}`} className="flex flex-1 flex-wrap items-center justify-between gap-2 font-normal">
                  <span className="font-medium">{option.name}</span>
                  <span className="text-sm text-muted-foreground" data-testid={`edition-${option.id}-info`}>
                    {buyable ? `${formatEth(option.priceEth)} · ${option.stock} disponíveis` : 'Esgotada'}
                  </span>
                </Label>
              </div>
            )
          })}
        </RadioGroup>
      </fieldset>

      {canBuy ? (
        <div className="flex flex-wrap items-center gap-3">
          <QuantityStepper value={safeQuantity} max={remaining} onChange={setQuantity} label="Quantidade" disabled={addToCart.isPending} />
          <p className="text-sm text-muted-foreground" data-testid="quantity-limit">
            Limite de {limit} por pedido{inCart > 0 ? ` · ${inCart} no carrinho` : ''}
          </p>
        </div>
      ) : (
        <Notice tone="warning">
          {isBuyable(edition) ? `Você já tem no carrinho o limite de ${limit} unidade(s) desta edição.` : 'Este NFT está esgotado no momento.'}
        </Notice>
      )}

      <div className="flex flex-wrap gap-3">
        <Button size="lg" className="flex-1" disabled={!canBuy || addToCart.isPending} onClick={() => add(true)}>
          Comprar agora
        </Button>
        <Button size="lg" variant="outline" className="flex-1" disabled={!canBuy || addToCart.isPending} onClick={() => add(false)}>
          <ShoppingCart aria-hidden="true" /> Adicionar ao carrinho
        </Button>
        <FavoriteButton nftId={nft.id} name={nft.name} withLabel className="h-10" />
      </div>
    </div>
  )
}

function Related({ nft }: { nft: NftDetail }) {
  const related = useNftList({ ...searchToQuery({}), collection: [nft.collection.id], pageSize: 6 })
  const items = related.data?.items.filter((item) => item.id !== nft.id).slice(0, 5) ?? []
  if (related.isError || (related.isSuccess && items.length === 0)) return null
  return (
    <section aria-labelledby="related-title" className="mt-14">
      <h2 id="related-title" className="border-b-2 border-primary pb-2 text-xl">
        Mais de {nft.collection.name}
      </h2>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {related.isPending ? Array.from({ length: 5 }, (_, index) => <NftCardSkeleton key={index} />) : items.map((item) => <NftCard key={item.id} nft={item} />)}
      </div>
    </section>
  )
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
      <nav aria-label="Trilha" className="mb-4 text-sm text-muted-foreground">
        <Link to="/" className="underline-offset-4 hover:underline">
          Início
        </Link>{' '}
        / <span aria-current="page">{data.name}</span>
      </nav>
      <div className="grid gap-8 md:grid-cols-[1.1fr_1fr]">
        <Gallery nft={data} />
        <div className="grid content-start gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl">{data.name}</h1>
            <RefreshingBadge active={nft.isFetching} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{data.collection.name}</span>
            <span aria-hidden="true">·</span>
            <span>por {data.creator}</span>
            <Badge variant="secondary">{RARITY_LABEL[data.rarity]}</Badge>
          </div>
          <PurchasePanel key={data.id} nft={data} />
        </div>
      </div>

      <section aria-labelledby="about-title" className="mt-12 grid gap-4">
        <h2 id="about-title" className="text-xl text-primary">
          Sobre este NFT
        </h2>
        <p className="max-w-3xl text-muted-foreground">{data.description}</p>
        <dl className="grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
          {data.attributes.map((attribute) => (
            <div key={attribute.trait} className="rounded-md bg-card p-3">
              <dt className="text-xs text-muted-foreground">{attribute.trait}</dt>
              <dd className="font-medium">{attribute.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Related nft={data} />
    </>
  )
}
