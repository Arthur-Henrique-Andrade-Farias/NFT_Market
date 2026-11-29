import { Link } from '@tanstack/react-router'
import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { goToCatalog } from '@/lib/catalog-scroll'
import { useIsMobile } from '@/lib/use-is-mobile'
import { useTitle } from '@/lib/use-title'
import { cn } from '@/lib/utils'

/**
 * O hero é estático e fica no bundle inicial: é o maior elemento da primeira
 * dobra (LCP). Catálogo, filtros e destaques (que trazem Select, Slider, Sheet…)
 * chegam em um chunk separado, com um esqueleto de mesmas dimensões.
 */
const HomeSections = lazy(() => import('./HomeSections'))

/** Artes em destaque no hero. A primeira é a imagem inicial (pré-carregada no HTML). */
const SLIDES = [
  { art: 'emerald', alt: 'Emerald Ape, de jaqueta verde e óculos escuros' },
  { art: 'sage', alt: 'Sage Nomad, de chapéu e moletom roxo' },
  { art: 'baron', alt: 'Neon Vessel, de gola alta e blazer claro' },
] as const

const srcSet = (art: string) => `/nfts/${art}-0-480.webp 480w, /nfts/${art}-0-720.webp 720w, /nfts/${art}-0-960.webp 960w`

/** Os três pontos do layout: cada um mostra uma das artes em destaque. */
function Dots({ current, onSelect, className }: { current: number; onSelect: (index: number) => void; className?: string }) {
  return (
    <div role="group" aria-label="Artes em destaque" className={className}>
      {SLIDES.map((slide, index) => (
        <button
          key={slide.art}
          type="button"
          aria-label={`Mostrar destaque ${index + 1} de ${SLIDES.length}`}
          aria-current={index === current ? 'true' : undefined}
          onClick={() => onSelect(index)}
          className="grid size-6 place-items-center"
        >
          <span className={cn('rounded-full bg-primary transition-all', index === current ? 'size-3' : 'size-2 opacity-60')} />
        </button>
      ))}
    </div>
  )
}

/** Hero do frame mobile: cartão compacto com a arte atual e a próxima sobreposta. */
function MobileHero() {
  const [current, setCurrent] = useState(0)
  const slide = SLIDES[current] ?? SLIDES[0]
  const next = SLIDES[(current + 1) % SLIDES.length] ?? SLIDES[0]
  return (
    <section aria-labelledby="hero-title" className="relative mb-6 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#6b4526] via-[#4a2f1c] to-card p-4 pb-10">
      <div className="grid grid-cols-[1fr_138px] items-center gap-2">
        <div className="flex flex-col items-start">
          <p className="text-xs font-medium">Bem-vindo à Kurio</p>
          <h1 id="hero-title" className="mt-2 text-lg leading-8 font-bold uppercase">
            Seja dono da cultura digital
          </h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Descubra NFTs selecionados de criadores do mundo todo.</p>
          <Link to="/" onClick={goToCatalog} className="mt-2 text-xs font-bold text-highlight">
            EXPLORAR <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="relative">
          <img src={`/nfts/${slide.art}-0-480.webp`} alt={slide.alt} width={480} height={480} fetchPriority="high" className="aspect-square w-full rounded-2xl object-cover" data-testid="hero-image" />
          <img src={`/nfts/${next.art}-0-480.webp`} alt="" width={480} height={480} className="absolute -bottom-2 -left-1 size-14 rounded-xl border-2 border-card object-cover" />
        </div>
      </div>
      <Dots current={current} onSelect={setCurrent} className="absolute inset-x-0 bottom-1.5 flex justify-center" />
    </section>
  )
}

function DesktopHero() {
  const [current, setCurrent] = useState(0)
  const slide = SLIDES[current] ?? SLIDES[0]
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
          <Link to="/" onClick={goToCatalog}>
            Explorar
          </Link>
        </Button>
        <Dots current={current} onSelect={setCurrent} className="absolute right-4 -bottom-14 hidden lg:flex" />
      </div>
      <img
        src={`/nfts/${slide.art}-0-720.webp`}
        srcSet={srcSet(slide.art)}
        sizes="(min-width: 1024px) 450px, 46vw"
        alt={slide.alt}
        width={960}
        height={960}
        fetchPriority="high"
        className="mx-auto aspect-square w-full max-w-[450px] rounded-3xl object-cover"
        data-testid="hero-image"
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
