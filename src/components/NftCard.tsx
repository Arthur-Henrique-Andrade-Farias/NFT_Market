import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Search, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { NftImage } from '@/components/NftImage'
import { Skeleton } from '@/components/ui/skeleton'
import { RARITY_LABEL, type NftSummary } from '@/contracts'
import { useAddToCart } from '@/features/cart'
import { nftDetailOptions } from '@/features/catalog'
import { announce } from '@/lib/announcer'
import { compareEth, formatEth } from '@/lib/eth'
import { toast } from '@/lib/notify'
import { cn } from '@/lib/utils'
import { FavoriteButton } from './FavoriteButton'

const actionButton = 'grid size-[35px] place-items-center rounded bg-secondary text-foreground transition-colors hover:bg-border focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40'

/**
 * Atalhos que aparecem sobre a arte quando o cursor passa (ou o foco entra) no card,
 * como no Figma: comprar, favoritar e ver detalhes. No mobile não há "passar o cursor",
 * então lá fica só o coração no canto, como nos frames mobile.
 *
 * O catálogo não traz as edições, então "adicionar ao carrinho" busca o detalhe e usa a
 * edição comprável mais barata: é a mesma que o preço "A partir de" do card promete.
 */
function CardActions({ nft }: { nft: NftSummary }) {
  const queryClient = useQueryClient()
  const addToCart = useAddToCart()
  const [busy, setBusy] = useState(false)

  const quickAdd = async () => {
    setBusy(true)
    try {
      const detail = await queryClient.fetchQuery({ ...nftDetailOptions(nft.id), staleTime: 10_000 })
      const buyable = detail.editions.filter((edition) => edition.available && edition.stock > 0).sort((a, b) => compareEth(a.priceEth, b.priceEth))[0]
      if (!buyable) {
        toast.error(`${nft.name} está esgotado.`)
        announce(`${nft.name} está esgotado.`)
        return
      }
      await addToCart.mutateAsync({ nftId: nft.id, editionId: buyable.id, quantity: 1 })
      toast.success(`${nft.name} (${buyable.name}) adicionado ao carrinho.`)
    } catch {
      // O erro já foi mostrado pela própria mutation (ou pela busca do detalhe, abaixo).
      if (!addToCart.isError) toast.error('Não foi possível adicionar agora. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="absolute inset-x-0 bottom-3 z-10 hidden justify-center gap-2.5 opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100 md:flex">
      <button type="button" className={actionButton} aria-label={`Adicionar ${nft.name} ao carrinho`} disabled={!nft.available || busy} onClick={() => void quickAdd()}>
        <ShoppingCart aria-hidden="true" className="size-5" />
      </button>
      <FavoriteButton nftId={nft.id} name={nft.name} className="size-[35px] rounded bg-secondary text-foreground backdrop-blur-none hover:bg-border" />
      <Link to="/nft/$nftId" params={{ nftId: nft.id }} className={actionButton} aria-label={`Ver detalhes de ${nft.name}`}>
        <Search aria-hidden="true" className="size-5" />
      </Link>
    </div>
  )
}

export function NftCard({ nft, priority = false, className }: { nft: NftSummary; priority?: boolean; className?: string }) {
  return (
    <article className={cn('group relative flex flex-col', className)} data-testid="nft-card" data-nft-id={nft.id}>
      <div className="relative grid aspect-square place-items-center bg-card p-1.5 max-md:rounded-2xl">
        <NftImage
          image={nft.image}
          sizes="(min-width: 1024px) 250px, (min-width: 640px) 30vw, 45vw"
          alt={`Arte do NFT ${nft.name}`}
          loading={priority ? 'eager' : 'lazy'}
          className={cn('aspect-square w-full rounded-2xl object-cover transition-transform duration-300 group-hover:scale-[1.02]', !nft.available && 'opacity-60 grayscale')}
        />
        {nft.rarity !== 'common' ? (
          <span className="absolute top-3 left-0 bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground uppercase">{RARITY_LABEL[nft.rarity]}</span>
        ) : null}
        {!nft.available ? <span className="absolute bottom-3 left-3 rounded bg-background px-2 py-0.5 text-xs font-bold">Esgotado</span> : null}
        <CardActions nft={nft} />
      </div>
      <h3 className="mt-4 truncate text-base font-normal">
        {/* O link cobre o card inteiro; o botão de favorito fica acima dele. */}
        <Link to="/nft/$nftId" params={{ nftId: nft.id }} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring">
          {nft.name}
        </Link>
      </h3>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3 font-bold">
        <span className="text-lg text-highlight" data-testid="nft-price">
          <span className="sr-only">A partir de </span>
          {formatEth(nft.priceFromEth)}
        </span>
        {nft.compareAtPriceEth ? (
          <s className="text-base font-normal text-subtle" data-testid="nft-old-price">
            <span className="sr-only">Preço anterior: </span>
            {formatEth(nft.compareAtPriceEth)}
          </s>
        ) : null}
      </p>
      <FavoriteButton nftId={nft.id} name={nft.name} className="absolute top-3 right-3 z-10 md:hidden" />
    </article>
  )
}

/** Mesmas dimensões do card real para não deslocar o layout ao carregar. */
export function NftCardSkeleton() {
  return (
    <div className="flex flex-col" data-testid="nft-card-skeleton">
      <Skeleton className="aspect-square w-full rounded-none" />
      <Skeleton className="mt-4 h-6 w-3/4" />
      <Skeleton className="mt-1 h-7 w-1/3" />
    </div>
  )
}
