import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowRight, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import { NftImage } from '@/components/NftImage'
import { EmptyState, ErrorState, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CATALOG_TAB_LABEL, catalogTabSchema, SORT_LABEL, sortSchema, type NftSort } from '@/contracts'
import { useNftList } from '@/features/catalog'
import { onCatalogScrollRequest, scrollToCatalog } from '@/lib/catalog-scroll'
import { useIsMobile, useMediaQuery } from '@/lib/use-is-mobile'
import { cn } from '@/lib/utils'
import { hasActiveFilters, searchToQuery, type HomeSearch } from './home-search'

// Slider, Select e Sheet ficam fora do caminho crítico (ver CatalogControls).
const Filters = lazy(() => import('./CatalogControls').then((module) => ({ default: module.Filters })))
const FiltersSheet = lazy(() => import('./CatalogControls').then((module) => ({ default: module.FiltersSheet })))
const SortSelect = lazy(() => import('./CatalogControls').then((module) => ({ default: module.SortSelect })))

function SearchBox({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  // URL mudou por fora (histórico, limpar filtros): o campo acompanha.
  if (lastValue !== value) {
    setLastValue(value)
    setDraft(value)
  }
  // Debounce: só a busca "final" vira URL e requisição.
  useEffect(() => {
    if (draft.trim() === value) return
    const timer = setTimeout(() => onCommit(draft.trim()), 350)
    return () => clearTimeout(timer)
  }, [draft, value, onCommit])

  return (
    <form role="search" className="relative min-w-0 flex-1 sm:max-w-xs" onSubmit={(event) => { event.preventDefault(); onCommit(draft.trim()) }}>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-highlight" />
      <Input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Explorar coleções"
        aria-label="Buscar NFTs"
        className="h-10 rounded-xl border-transparent bg-card pl-9 text-[15px] placeholder:text-subtle md:rounded-[3px] md:border-border md:bg-background md:text-[15px]"
      />
    </form>
  )
}

function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null
  const item = 'grid size-[35px] place-items-center rounded-[5px] border text-lg transition-colors disabled:opacity-40'
  return (
    <nav aria-label="Paginação" className="mt-12 flex items-center justify-center gap-2 md:justify-end">
      {/* Como no layout, a seta "anterior" só aparece depois da primeira página. */}
      {page > 1 ? (
        <button type="button" className={cn(item, 'border-border hover:border-primary')} aria-label="Página anterior" onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
      ) : null}
      {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
        <button
          key={number}
          type="button"
          className={cn(item, number === page ? 'border-primary bg-primary font-bold text-primary-foreground' : 'border-border hover:border-primary')}
          aria-label={`Página ${number}`}
          aria-current={number === page ? 'page' : undefined}
          onClick={() => onPage(number)}
        >
          {number}
        </button>
      ))}
      <button type="button" className={cn(item, 'border-border hover:border-primary')} aria-label="Próxima página" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        <ChevronRight aria-hidden="true" className="size-4" />
      </button>
    </nav>
  )
}

/** Cartão "NFT em destaque" da lateral: leva ao NFT em oferta mais recente. */
function SpotlightCard() {
  const featured = useNftList({ ...searchToQuery({}), featured: true, pageSize: 6 })
  const nft = featured.data?.items.find((item) => item.compareAtPriceEth) ?? featured.data?.items[1]
  if (featured.isError) return null
  return (
    <aside aria-labelledby="spotlight-title" className="mt-6 bg-gradient-to-b from-card to-secondary">
      <div className="px-5 pt-7 pb-3">
        <h2 id="spotlight-title" className="text-2xl font-bold text-highlight uppercase">
          NFT em destaque
        </h2>
        <p className="mt-2 text-xl font-bold uppercase">Oferta limitada</p>
      </div>
      {nft ? (
        <Link to="/nft/$nftId" params={{ nftId: nft.id }} aria-label={`Ver ${nft.name}, NFT em destaque`}>
          <NftImage image={nft.image} sizes="310px" alt="" loading="lazy" className="aspect-[310/366] w-full rounded-3xl object-cover" />
        </Link>
      ) : (
        <Skeleton className="aspect-[310/366] w-full rounded-3xl" />
      )}
    </aside>
  )
}

function Catalog() {
  const search = useSearch({ from: '/' })
  const navigate = useNavigate({ from: '/' })
  const query = searchToQuery(search)
  const list = useNftList(query)
  const [filtersOpen, setFiltersOpen] = useState(false)
  // O drawer de filtros só é baixado na primeira vez que é aberto.
  const [filtersRequested, setFiltersRequested] = useState(false)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const topRef = useRef<HTMLDivElement>(null)
  const isMobile = useIsMobile()
  // "Mercado", "Explorar" e afins rolam até aqui sem mexer na URL.
  useEffect(() => onCatalogScrollRequest(scrollToCatalog), [])
  // Frame mobile: busca + botão de filtros no topo da tela, acima do hero.
  const [searchSlot, setSearchSlot] = useState<HTMLElement | null>(null)
  useEffect(() => setSearchSlot(isMobile ? document.getElementById('mobile-search-slot') : null), [isMobile])

  // Qualquer mudança de filtro reinicia a paginação.
  const update = (patch: Partial<HomeSearch>, options?: { replace?: boolean }) =>
    void navigate({ search: (previous) => ({ ...previous, ...patch, page: undefined }), replace: options?.replace, resetScroll: false })
  const goToPage = (page: number) => {
    void navigate({ search: (previous) => ({ ...previous, page: page > 1 ? page : undefined }), resetScroll: false })
    topRef.current?.scrollIntoView({ block: 'start' })
  }
  const clear = () => void navigate({ search: {}, resetScroll: false })

  const data = list.data
  const stale = list.isPlaceholderData
  const filterProps = { search, facets: data?.facets, update }
  const setSort = (value: NftSort) => update({ sort: value === 'recent' ? undefined : value })
  const mobileSearchRow = (
    <div className="flex items-center gap-3">
      <SearchBox value={search.q ?? ''} onCommit={(q) => update({ q: q || undefined }, { replace: true })} />
      <Button
        size="icon"
        className="size-10 rounded-xl"
        id="filters-trigger"
        aria-label="Filtros"
        aria-haspopup="dialog"
        onClick={() => {
          setFiltersRequested(true)
          setFiltersOpen(true)
        }}
      >
        <SlidersHorizontal aria-hidden="true" />
      </Button>
    </div>
  )

  return (
    <section id="catalogo" aria-labelledby="catalog-title" className="scroll-mt-24">
      <h2 id="catalog-title" className="sr-only">
        Catálogo
      </h2>
      <div className="grid gap-x-12 lg:grid-cols-[310px_1fr]">
        {isDesktop ? (
          <div>
            <aside aria-label="Filtros" className="min-h-[640px] bg-card px-5 py-6">
              <Suspense fallback={<Skeleton className="h-[590px] w-full" />}>
                <Filters {...filterProps} />
              </Suspense>
            </aside>
            <SpotlightCard />
          </div>
        ) : null}

        <div ref={topRef} className="min-w-0 scroll-mt-24">
          {isDesktop ? null : searchSlot ? createPortal(mobileSearchRow, searchSlot) : isMobile ? null : mobileSearchRow}
          {filtersRequested ? (
            <Suspense fallback={null}>
              <FiltersSheet {...filterProps} open={filtersOpen} onOpenChange={setFiltersOpen} />
            </Suspense>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div role="group" aria-label="Seções do catálogo" className="flex gap-x-3 whitespace-nowrap max-md:w-full max-md:justify-between sm:gap-x-5">
              {catalogTabSchema.options.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={query.tab === tab}
                  onClick={() => update({ tab: tab === 'all' ? undefined : tab })}
                  className={cn('pb-1 text-sm transition-colors hover:text-highlight md:text-[15px] md:tracking-wide', query.tab === tab ? 'border-b-2 border-primary font-bold text-highlight' : 'md:font-bold')}
                >
                  {CATALOG_TAB_LABEL[tab]}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-1 text-[15px] tracking-wide">
              <span aria-hidden="true">Ordenar por:</span>
              {isMobile ? (
                // Seletor nativo no mobile: abre o seletor do sistema e dispensa o Select em JS.
                <select
                  aria-label="Ordenar por"
                  value={query.sort}
                  onChange={(event) => setSort(event.target.value as NftSort)}
                  className="h-8 max-w-44 rounded bg-background text-[15px] text-foreground"
                >
                  {sortSchema.options.map((option) => (
                    <option key={option} value={option}>
                      {SORT_LABEL[option]}
                    </option>
                  ))}
                </select>
              ) : (
                <Suspense fallback={<span className="px-1">{SORT_LABEL[query.sort]}</span>}>
                  <SortSelect value={query.sort} onChange={setSort} />
                </Suspense>
              )}
            </div>
          </div>

          <div className={cn('mt-4 flex-wrap items-center gap-3', isDesktop ? 'flex' : 'hidden')}>
            <SearchBox value={search.q ?? ''} onCommit={(q) => update({ q: q || undefined }, { replace: true })} />
          </div>
          <div className="mt-3 flex min-h-6 flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="result-count">
              {data && !stale ? `${data.total} ${data.total === 1 ? 'NFT encontrado' : 'NFTs encontrados'}` : ''}
            </p>
            <RefreshingBadge active={list.isFetching && !list.isPending} />
            {hasActiveFilters(search) || search.tab ? (
              <button type="button" onClick={clear} className="flex items-center gap-1 text-sm text-highlight underline-offset-4 hover:underline">
                <X aria-hidden="true" className="size-3.5" /> Limpar filtros
              </button>
            ) : null}
          </div>

          <div className="mt-4">
            {list.isPending ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-8 md:grid-cols-3" aria-busy="true" aria-label="Carregando catálogo">
                {Array.from({ length: 9 }, (_, index) => (
                  <NftCardSkeleton key={index} />
                ))}
              </div>
            ) : list.isError ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} title="Não foi possível carregar o catálogo" />
            ) : data && data.items.length === 0 ? (
              <EmptyState
                title="Nenhum NFT encontrado"
                description={hasActiveFilters(search) || search.tab || query.page > 1 ? 'Ajuste a busca ou os filtros para ver mais resultados.' : 'O catálogo está vazio no momento.'}
                action={
                  hasActiveFilters(search) || search.tab || query.page > 1 ? (
                    <Button variant="outline" onClick={clear}>
                      Limpar filtros
                    </Button>
                  ) : undefined
                }
              />
            ) : data ? (
              <>
                <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-8 transition-opacity sm:gap-x-8 md:grid-cols-3 md:gap-y-10', stale && 'opacity-60')} aria-busy={stale} data-testid="catalog-grid">
                  {data.items.map((nft, index) => (
                    <li key={nft.id}>
                      <NftCard nft={nft} priority={index < 3} />
                    </li>
                  ))}
                </ul>
                <Pagination page={data.page} totalPages={data.totalPages} onPage={goToPage} />
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

const BANNERS = [
  { title: 'Lançamentos gênesis de edição limitada', text: 'Colecione edições escassas diretamente dos criadores antes da revelação pública.' },
  { title: 'Arte digital selecionada e muito mais', text: 'Explore novos artistas, coleções verificadas e obras digitais que definem a cultura.' },
]

function PromoBanners() {
  const featured = useNftList({ ...searchToQuery({}), featured: true, pageSize: 6 })
  const items = featured.data ? [featured.data.items[0], featured.data.items[2]] : []
  if (featured.isError) return null
  return (
    <section aria-label="Lançamentos" className="mt-24 grid gap-8 lg:grid-cols-2">
      {BANNERS.map((banner, index) => {
        const nft = items[index]
        return (
          <article key={banner.title} className="grid min-h-[250px] grid-cols-[42%_1fr] overflow-hidden rounded-md bg-card sm:grid-cols-[287px_1fr]">
            {nft ? (
              <NftImage image={nft.image} sizes="287px" alt={`Arte do NFT ${nft.name}`} loading="lazy" className="h-full w-full rounded-2xl object-cover" />
            ) : (
              <Skeleton className="h-full w-full rounded-2xl" />
            )}
            <div className="flex min-w-0 flex-col items-end justify-center gap-3 p-5 text-right sm:pr-8">
              <h3 className="text-lg leading-snug">{banner.title}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{banner.text}</p>
              {nft ? (
                <Button asChild className="h-10 px-6">
                  <Link to="/nft/$nftId" params={{ nftId: nft.id }} aria-label={`Explorar ${nft.name}`}>
                    Explorar <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              ) : (
                <Skeleton className="h-10 w-32" />
              )}
            </div>
          </article>
        )
      })}
    </section>
  )
}

/** Conteúdo editorial do layout. As páginas dos artigos estão fora do escopo. */
const JOURNAL = [
  { art: 'baron', date: '12 de setembro', read: 6, title: 'Como funciona a propriedade de NFTs', text: 'Aprenda a colecionar, negociar e verificar ativos digitais.' },
  { art: 'emerald', date: '13 de setembro', read: 2, title: '10 artistas digitais para acompanhar', text: 'Conheça criadores que moldam a cultura digital.' },
  { art: 'sage', date: '15 de setembro', read: 3, title: 'Raridade, atributos e procedência', text: 'Entenda raridade, procedência, direitos autorais e utilidade.' },
  { art: 'golden', date: '15 de setembro', read: 2, title: 'Como proteger sua carteira', text: 'Proteja sua carteira, seus ativos e sua identidade.' },
]

function Journal() {
  return (
    <section aria-labelledby="journal-title" className="mt-24">
      <div className="text-center">
        <h2 id="journal-title" className="text-[28px]">
          Diário da Cunhagem
        </h2>
        <p className="mt-3 text-sm tracking-wide text-muted-foreground">Histórias, guias e insights para colecionadores sobre o universo da propriedade digital.</p>
      </div>
      <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {JOURNAL.map((post) => (
          <li key={post.title} className="overflow-hidden rounded-md bg-card">
            <img
              src={`/nfts/${post.art}-0-480.webp`}
              alt=""
              width={480}
              height={480}
              loading="lazy"
              decoding="async"
              className="aspect-[268/195] w-full rounded-t-md object-cover object-top"
            />
            <div className="grid gap-2 p-4">
              <p className="text-xs text-muted-foreground">
                {post.date} <span aria-hidden="true">|</span> Leitura de {post.read} min
              </p>
              <h3 className="text-base leading-snug">{post.title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{post.text}</p>
              <p className="text-xs font-bold text-subtle" aria-disabled="true">
                Em breve
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Seções da Início que dependem de dados: carregadas à parte do hero. */
export default function HomeSections() {
  return (
    <>
      <Catalog />
      <PromoBanners />
      <Journal />
    </>
  )
}
