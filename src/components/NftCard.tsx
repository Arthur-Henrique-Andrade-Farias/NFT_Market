import { Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { RARITY_LABEL, type NftSummary } from '@/contracts'
import { formatEth } from '@/lib/eth'
import { cn } from '@/lib/utils'
import { FavoriteButton } from './FavoriteButton'

export function NftCard({ nft, priority = false, className }: { nft: NftSummary; priority?: boolean; className?: string }) {
  return (
    <article className={cn('group relative flex flex-col gap-2', className)} data-testid="nft-card" data-nft-id={nft.id}>
      <div className="relative overflow-hidden rounded-lg bg-muted">
        <img
          src={nft.image}
          alt={`Arte do NFT ${nft.name}`}
          width={600}
          height={600}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className={cn('aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]', !nft.available && 'opacity-60 grayscale')}
        />
        {!nft.available ? (
          <Badge variant="secondary" className="absolute bottom-2 left-2 bg-background text-foreground">
            Esgotado
          </Badge>
        ) : null}
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-sans text-sm font-semibold tracking-normal sm:text-base">
            {/* O link cobre o card inteiro; o botão de favorito fica acima dele. */}
            <Link to="/nft/$nftId" params={{ nftId: nft.id }} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-ring">
              {nft.name}
            </Link>
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {nft.collection.name} · {RARITY_LABEL[nft.rarity]}
          </p>
        </div>
      </div>
      <p className="text-sm font-semibold text-primary" data-testid="nft-price">
        <span className="sr-only">A partir de </span>
        {formatEth(nft.priceFromEth)}
      </p>
      <FavoriteButton nftId={nft.id} name={nft.name} className="absolute top-2 right-2 z-10" />
    </article>
  )
}

/** Mesmas dimensões do card real para não deslocar o layout ao carregar. */
export function NftCardSkeleton() {
  return (
    <div className="flex flex-col gap-2" data-testid="nft-card-skeleton">
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="h-5 w-3/4 sm:h-6" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-5 w-1/3" />
    </div>
  )
}
