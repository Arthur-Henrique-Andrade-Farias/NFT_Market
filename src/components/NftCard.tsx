import { Link } from '@tanstack/react-router'
import { NftImage } from '@/components/NftImage'
import { Skeleton } from '@/components/ui/skeleton'
import { RARITY_LABEL, type NftSummary } from '@/contracts'
import { formatEth } from '@/lib/eth'
import { cn } from '@/lib/utils'
import { FavoriteButton } from './FavoriteButton'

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
      <FavoriteButton nftId={nft.id} name={nft.name} className="absolute top-3 right-3 z-10" />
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
