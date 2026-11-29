import { lazy, Suspense } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsMobile } from '@/lib/use-is-mobile'
import { useTitle } from '@/lib/use-title'

/**
 * O hero é estático e fica no bundle inicial: é o maior elemento da primeira
 * dobra (LCP). Catálogo, filtros e destaques (que trazem Select, Slider, Sheet…)
 * chegam em um chunk separado, com um esqueleto de mesmas dimensões.
 */
const HomeSections = lazy(() => import('./HomeSections'))

const HERO_SRCSET = '/nfts/emerald-0-480.webp 480w, /nfts/emerald-0-720.webp 720w, /nfts/emerald-0-960.webp 960w'

/** Indicadores do carrossel do layout (decorativos: há um único destaque). */
function Dots({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={className}>
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="size-2 rounded-full bg-primary" />
      ))}
    </span>
  )
}

/** Hero do frame mobile: cartão compacto com as duas artes sobrepostas. */
function MobileHero() {
  return (
    <section aria-labelledby="hero-title" className="relative mb-6 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#6b4526] via-[#4a2f1c] to-card p-4 pb-9">
      <div className="grid grid-cols-[1fr_138px] items-center gap-2">
        <div className="flex flex-col items-start">
          <p className="text-xs font-medium">Bem-vindo à Kurio</p>
          <h1 id="hero-title" className="mt-2 text-lg leading-8 font-bold uppercase">
            Seja dono da cultura digital
          </h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Descubra NFTs selecionados de criadores do mundo todo.</p>
          <a href="#catalogo" className="mt-2 text-xs font-bold text-highlight">
            EXPLORAR <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="relative">
          <img src="/nfts/emerald-0-480.webp" alt="Emerald Ape, destaque da coleção Kurio Apes" width={480} height={480} fetchPriority="high" className="aspect-square w-full rounded-2xl object-cover" />
          <img src="/nfts/sage-0-480.webp" alt="" width={480} height={480} className="absolute -bottom-2 -left-1 size-14 rounded-xl border-2 border-card object-cover" />
        </div>
      </div>
      <Dots className="absolute inset-x-0 bottom-3 flex justify-center gap-2 [&>span]:size-1.5" />
    </section>
  )
}

function DesktopHero() {
  return (
    <section aria-labelledby="hero-title" className="grid items-center gap-8 pb-24 md:grid-cols-2 lg:grid-cols-[1.15fr_450px] lg:pl-10">
      <div className="relative flex flex-col items-start">
        <p className="text-sm tracking-widest">Bem-vindo à Kurio</p>
        <h1 id="hero-title" className="mt-4 max-w-[560px] text-4xl leading-[1.6] font-bold tracking-wide uppercase lg:text-[44px]">
          Seja dono do futuro da arte digital
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-7 text-muted-foreground">
          Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.
        </p>
        <Button asChild className="mt-6 h-10 px-7 text-[15px] uppercase">
          <a href="#catalogo">Explorar</a>
        </Button>
        <Dots className="absolute right-6 -bottom-12 hidden gap-2.5 lg:flex" />
      </div>
      <img
        src="/nfts/emerald-0-720.webp"
        srcSet={HERO_SRCSET}
        sizes="(min-width: 1024px) 450px, 46vw"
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
  const isMobile = useIsMobile()
  return (
    <>
      {/* No mobile a busca e o botão de filtros ficam no topo (o catálogo os injeta aqui). */}
      {isMobile ? <div id="mobile-search-slot" className="mb-5 min-h-10" /> : null}
      {isMobile ? <MobileHero /> : <DesktopHero />}
      <Suspense fallback={<SectionsFallback />}>
        <HomeSections />
      </Suspense>
    </>
  )
}
