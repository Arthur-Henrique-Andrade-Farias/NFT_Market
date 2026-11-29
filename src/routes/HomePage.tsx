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
    <section aria-labelledby="hero-title" className="grid items-center gap-6 pb-10 md:grid-cols-[1.1fr_1fr] md:gap-10 md:pb-14">
      <div className="flex flex-col items-start gap-4">
        <p className="text-sm font-medium tracking-widest text-primary uppercase">Coleção Jungle</p>
        <h1 id="hero-title" className="text-4xl leading-tight font-bold uppercase sm:text-5xl">
          Seja dono do futuro da arte digital.
        </h1>
        <p className="max-w-md text-muted-foreground">
          Descubra, colecione e negocie primatas únicos. Edições limitadas, preços em ETH e atualização em tempo real.
        </p>
        <Button asChild size="lg">
          <a href="#catalogo">Explorar coleção</a>
        </Button>
      </div>
      <img
        src="/nfts/ape-03-0.svg"
        alt="Macaco Cool, destaque da coleção Jungle"
        width={600}
        height={600}
        fetchPriority="high"
        className="mx-auto aspect-square w-full max-w-md rounded-xl object-cover"
      />
    </section>
  )
}

function SectionsFallback() {
  return (
    <section aria-busy="true" aria-label="Carregando catálogo">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-4 h-9 w-full sm:max-w-xs" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]">
        <Skeleton className="hidden h-96 lg:block" />
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="aspect-square w-full" />
              <Skeleton className="h-5 w-3/4 sm:h-6" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-5 w-1/3" />
            </div>
          ))}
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
