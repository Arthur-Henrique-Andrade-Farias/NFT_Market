import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowRight, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import { NftImage } from '@/components/NftImage'
import { EmptyState, ErrorState, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { CATALOG_TAB_LABEL, catalogTabSchema, LISTING_NETWORK_LABEL, SORT_LABEL, sortSchema, type NftListResponse, type NftSort } from '@/contracts'
import { useNftList } from '@/features/catalog'
import { formatEth } from '@/lib/eth'
import { cn } from '@/lib/utils'
import { ethToMilli, hasActiveFilters, milliToEth, searchToQuery, toggleInList, type HomeSearch } from './home-search'

interface FiltersProps {
  search: HomeSearch
  facets: NftListResponse['facets'] | undefined
  update: (patch: Partial<HomeSearch>) => void
}

/** Linha de filtro do layout: texto + contagem, com semântica de checkbox. */
function FilterRow({ label, count, checked, onToggle }: { label: string; count: number; checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={cn('flex w-full items-center justify-between gap-2 rounded-sm px-3 py-2.5 text-left text-[15px] tracking-wide transition-colors hover:text-highlight', checked ? 'font-bold text-highlight' : 'text-muted-foreground')}
    >
      <span>
        <span aria-hidden="true">{checked ? '✓ ' : ''}</span>
        {label}
      </span>
      <span className="font-bold text-highlight" aria-label={`${count} resultados`}>
        ({count})
      </span>
    </button>
  )
}

function PriceFilter({ search, facets, update }: FiltersProps) {
  const bounds: [number, number] = facets ? [Math.floor(ethToMilli(facets.priceRange.min)), Math.ceil(ethToMilli(facets.priceRange.max))] : [0, 1000]
  const applied: [number, number] = [search.min ? ethToMilli(search.min) : bounds[0], search.max ? ethToMilli(search.max) : bounds[1]]
  const [range, setRange] = useState<[number, number]>(applied)
  const appliedKey = `${applied[0]}-${applied[1]}`
  // Quando a URL muda (voltar/avançar, limpar filtros), o controle acompanha.
  const [lastApplied, setLastApplied] = useState(appliedKey)
  if (lastApplied !== appliedKey) {
    setLastApplied(appliedKey)
    setRange(applied)
  }
  const dirty = range[0] !== applied[0] || range[1] !== applied[1]

  return (
    <fieldset className="grid gap-4">
      <legend className="mb-4 text-lg font-bold">Faixa de preço</legend>
      <div className="px-3">
        <Slider
          min={bounds[0]}
          max={bounds[1]}
          step={5}
          value={range}
          minStepsBetweenThumbs={1}
          onValueChange={(value) => setRange([value[0] ?? bounds[0], value[1] ?? bounds[1]])}
          aria-label="Faixa de preço em ETH"
          disabled={!facets}
        />
      </div>
      <p className="px-3 text-sm text-foreground" data-testid="price-range-label">
        Preço: {formatEth(milliToEth(range[0])).replace(' ETH', '')} - {formatEth(milliToEth(range[1]))}
      </p>
      <Button
        type="button"
        className="ml-3 h-9 justify-self-start px-3 text-base"
        disabled={!dirty}
        onClick={() =>
          update({
            min: range[0] > bounds[0] ? milliToEth(range[0]) : undefined,
            max: range[1] < bounds[1] ? milliToEth(range[1]) : undefined,
          })
        }
      >
        Aplicar
      </Button>
    </fieldset>
  )
}

function Filters({ search, facets, update }: FiltersProps) {
  const id = useId()
  const collections = search.collection?.split(',') ?? []
  const networks = search.network?.split(',') ?? []
  return (
    <div className="grid gap-8">
      <fieldset>
        <legend className="mb-3 text-lg font-bold">Coleções</legend>
        {facets
          ? facets.collections.map((collection) => (
              <FilterRow
                key={collection.id}
                label={collection.name}
                count={collection.count}
                checked={collections.includes(collection.id)}
                onToggle={() => update({ collection: toggleInList(search.collection, collection.id) })}
              />
            ))
          : Array.from({ length: 9 }, (_, index) => <Skeleton key={index} className="mb-2 h-8 w-full" />)}
      </fieldset>

      <PriceFilter search={search} facets={facets} update={update} />

      <fieldset>
        <legend className="mb-3 text-lg font-bold">Rede</legend>
        {facets
          ? facets.networks.map((network) => (
              <FilterRow
                key={network.id}
                label={LISTING_NETWORK_LABEL[network.id]}
                count={network.count}
                checked={networks.includes(network.id)}
                onToggle={() => update({ network: toggleInList(search.network, network.id) })}
              />
            ))
          : Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="mb-2 h-8 w-full" />)}
      </fieldset>

      <div className="flex items-center gap-2 px-3">
        <Checkbox id={`${id}-available`} checked={Boolean(search.available)} onCheckedChange={(checked) => update({ available: checked === true ? true : undefined })} />
        <Label htmlFor={`${id}-available`} className="text-[15px] font-normal text-muted-foreground">
          Somente disponíveis
        </Label>
      </div>
    </div>
  )
}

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
      <button type="button" className={cn(item, 'border-border hover:border-primary')} aria-label="Página anterior" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft aria-hidden="true" className="size-4" />
      </button>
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
    <aside aria-labelledby="spotlight-title" className="mt-6 hidden bg-gradient-to-b from-card to-secondary lg:block">
      <div className="px-5 pt-7 pb-3">
        <h2 id="spotlight-title" className="text-2xl font-bold text-highlight uppercase">
          NFT em destaque
        </h2>
        <p className="mt-2 text-center text-xl font-bold uppercase">Oferta limitada</p>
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
  const topRef = useRef<HTMLDivElement>(null)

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
  const filterProps: FiltersProps = { search, facets: data?.facets, update }

  return (
    <section id="catalogo" aria-labelledby="catalog-title" className="scroll-mt-24">
      <h2 id="catalog-title" className="sr-only">
        Catálogo
      </h2>
      <div className="grid gap-x-12 lg:grid-cols-[310px_1fr]">
        <div className="hidden lg:block">
          <aside aria-label="Filtros" className="bg-card px-5 py-6">
            <Filters {...filterProps} />
          </aside>
          <SpotlightCard />
        </div>

        <div ref={topRef} className="min-w-0 scroll-mt-24">
          <div className="flex items-center gap-3 lg:hidden">
            <SearchBox value={search.q ?? ''} onCommit={(q) => update({ q: q || undefined }, { replace: true })} />
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger asChild>
                <Button size="icon" className="size-10 rounded-xl" aria-label="Filtros">
                  <SlidersHorizontal aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80 overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Filtros</SheetTitle>
                  <SheetDescription>Combine coleções, preço e rede.</SheetDescription>
                </SheetHeader>
                <div className="px-4 pb-6">
                  <Filters {...filterProps} />
                  <Button className="mt-6 w-full" onClick={() => setFiltersOpen(false)}>
                    Ver resultados
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-0">
            <div role="group" aria-label="Seções do catálogo" className="flex flex-wrap gap-x-5 gap-y-2">
              {catalogTabSchema.options.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={query.tab === tab}
                  onClick={() => update({ tab: tab === 'all' ? undefined : tab })}
                  className={cn('pb-1 text-[15px] tracking-wide transition-colors hover:text-highlight', query.tab === tab ? 'border-b-2 border-primary text-highlight' : 'font-bold')}
                >
                  {CATALOG_TAB_LABEL[tab]}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-1 text-[15px] tracking-wide">
              <span aria-hidden="true">Ordenar por:</span>
              <Select value={query.sort} onValueChange={(value) => update({ sort: value === 'recent' ? undefined : (value as NftSort) })}>
                <SelectTrigger className="h-8 gap-1 border-0 bg-transparent px-1 text-[15px] shadow-none dark:bg-transparent" aria-label="Ordenar por">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortSchema.options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {SORT_LABEL[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4 hidden flex-wrap items-center gap-3 lg:flex">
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
                <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-10 transition-opacity sm:gap-x-8 md:grid-cols-3', stale && 'opacity-60')} aria-busy={stale} data-testid="catalog-grid">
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
