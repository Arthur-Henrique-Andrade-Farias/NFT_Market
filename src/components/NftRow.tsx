import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import type { NftSummary } from '@/contracts'

/** Faixa de 5 NFTs usada em "Mais desta coleção" e "Colecionadores também viram". */
export function NftRow({ title, titleId, items, loading }: { title: string; titleId: string; items: NftSummary[]; loading: boolean }) {
  return (
    <section aria-labelledby={titleId} className="mt-20">
      <h2 id={titleId} className="border-b border-primary/40 pb-4 text-base text-highlight">
        {title}
      </h2>
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-5">
        {loading ? Array.from({ length: 5 }, (_, index) => <NftCardSkeleton key={index} />) : items.map((item) => <NftCard key={item.id} nft={item} />)}
      </div>
    </section>
  )
}
