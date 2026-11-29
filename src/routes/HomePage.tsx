import { lazy, Suspense } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useTitle } from '@/lib/use-title'

/**
 * O hero é estático e fica no bundle inicial: é o maior elemento da primeira
 * dobra (LCP). Catálogo, filtros e destaques (que trazem Select, Slider, Sheet…)
 * chegam em um chunk separado, com um esqueleto de mesmas dimensões.
 */
const HomeSections = lazy(() => import('./HomeSections'))

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="grid items-center gap-8 pb-12 md:grid-cols-2 md:pb-24 lg:grid-cols-[1.15fr_450px] lg:pl-10">
      <div className="flex flex-col items-start">
        <p className="text-sm tracking-widest">Bem-vindo à Kurio</p>
        <h1 id="hero-title" className="mt-4 max-w-[560px] text-4xl leading-[1.6] font-bold tracking-wide uppercase sm:text-[44px]">
          Seja dono do futuro da arte digital
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-7 text-muted-foreground">
          Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.
        </p>
        <Button asChild className="mt-6 h-10 px-7 text-[15px] uppercase">
          <a href="#catalogo">Explorar</a>
        </Button>
      </div>
      <img
        src="/nfts/emerald-0-720.webp"
        srcSet="/nfts/emerald-0-480.webp 480w, /nfts/emerald-0-720.webp 720w, /nfts/emerald-0-960.webp 960w"
        sizes="(min-width: 1024px) 450px, (min-width: 768px) 46vw, 92vw"
        alt="Emerald Ape, destaque da coleção Kurio Apes"
        width={960}
        height={960}
        fetchPriority="high"
        className="mx-auto aspect-square w-full max-w-[450px] rounded-3xl object-cover"
      />
    </section>
  )
}

function SectionsFallback() {
  return (
    <section aria-busy="true" aria-label="Carregando catálogo">
      <div className="grid gap-12 lg:grid-cols-[310px_1fr]">
        <Skeleton className="hidden h-[560px] rounded-none lg:block" />
        <div>
          <Skeleton className="h-7 w-full max-w-md" />
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-8 md:grid-cols-3">
            {Array.from({ length: 9 }, (_, index) => (
              <div key={index} className="flex flex-col">
                <Skeleton className="aspect-square w-full rounded-none" />
                <Skeleton className="mt-4 h-6 w-3/4" />
                <Skeleton className="mt-1 h-7 w-1/3" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  useTitle()
  return (
    <>
      <Hero />
      <Suspense fallback={<SectionsFallback />}>
        <HomeSections />
      </Suspense>
    </>
  )
}
