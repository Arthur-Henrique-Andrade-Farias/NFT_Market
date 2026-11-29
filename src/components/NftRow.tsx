import { useState } from 'react'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import type { NftSummary } from '@/contracts'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 5

/**
 * Carrossel do layout ("Mais desta coleção", "Colecionadores também viram"):
 * páginas de 5 NFTs com os indicadores em forma de bolinha.
 */
export function NftRow({ title, titleId, items, loading }: { title: string; titleId: string; items: NftSummary[]; loading: boolean }) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const visible = items.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)
  return (
    <section aria-labelledby={titleId} className="mt-20">
      <h2 id={titleId} className="border-b border-primary/40 pb-4 text-base text-highlight">
        {title}
      </h2>
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-5" aria-live="polite" data-testid={`${titleId}-items`}>
        {loading ? Array.from({ length: PAGE_SIZE }, (_, index) => <NftCardSkeleton key={index} />) : visible.map((item) => <NftCard key={item.id} nft={item} />)}
      </div>
      {pages > 1 ? (
        <div role="group" aria-label={`Páginas de ${title}`} className="mt-8 flex justify-center gap-2.5">
          {Array.from({ length: pages }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Página ${index + 1} de ${pages}`}
              aria-current={index === current ? 'true' : undefined}
              onClick={() => setPage(index)}
              className="grid size-6 place-items-center"
            >
              <span className={cn('size-3 rounded-full border border-primary transition-colors', index === current && 'bg-primary')} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}
