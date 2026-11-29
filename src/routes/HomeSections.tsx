import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { NftCard, NftCardSkeleton } from '@/components/NftCard'
import { EmptyState, ErrorState, RefreshingBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { RARITY_LABEL, SORT_LABEL, sortSchema, type NftListResponse, type NftSort } from '@/contracts'
import { useNftList } from '@/features/catalog'
import { formatEth } from '@/lib/eth'
import { cn } from '@/lib/utils'
import { ethToMilli, hasActiveFilters, milliToEth, searchToQuery, toggleInList, type HomeSearch } from './home-search'

function Highlights() {
  const featured = useNftList({ ...searchToQuery({}), featured: true, pageSize: 6 })
  if (featured.isError) return null
  return (
    <section aria-labelledby="highlights-title" className="mt-14">
      <div className="text-center">
        <h2 id="highlights-title" className="text-2xl">Destaques da semana</h2>
        <p className="mt-1 text-sm text-muted-foreground">Peças selecionadas pela curadoria Jungle.</p>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {featured.isPending
          ? Array.from({ length: 4 }, (_, index) => <NftCardSkeleton key={index} />)
          : featured.data.items.slice(0, 4).map((nft) => <NftCard key={nft.id} nft={nft} />)}
      </div>
    </section>
  )
}

interface FiltersProps {
  search: HomeSearch
  facets: NftListResponse['facets'] | undefined
  update: (patch: Partial<HomeSearch>) => void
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
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-display text-sm tracking-wide">Faixa de preço</legend>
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
      <p className="text-xs text-muted-foreground" data-testid="price-range-label">
        {formatEth(milliToEth(range[0]))} — {formatEth(milliToEth(range[1]))}
      </p>
      <Button
        type="button"
        size="sm"
        className="justify-self-start"
        disabled={!dirty}
        onClick={() =>
          update({
            min: range[0] > bounds[0] ? milliToEth(range[0]) : undefined,
            max: range[1] < bounds[1] ? milliToEth(range[1]) : undefined,
          })
        }
      >
        Aplicar preço
      </Button>
    </fieldset>
  )
}

function Filters({ search, facets, update }: FiltersProps) {
  const id = useId()
  const collections = search.collection?.split(',') ?? []
  const rarities = search.rarity?.split(',') ?? []
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-display text-sm tracking-wide">Coleções</legend>
        {facets
          ? facets.collections.map((collection) => (
              <div key={collection.id} className="flex items-center gap-2">
                <Checkbox
                  id={`${id}-c-${collection.id}`}
                  checked={collections.includes(collection.id)}
                  onCheckedChange={() => update({ collection: toggleInList(search.collection, collection.id) })}
                />
                <Label htmlFor={`${id}-c-${collection.id}`} className="flex-1 font-normal">
                  {collection.name}
                </Label>
                <span className="text-xs text-muted-foreground tabular-nums" aria-label={`${collection.count} resultados`}>
                  {collection.count}
                </span>
              </div>
            ))
          : Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-5 w-full" />)}
      </fieldset>

      <PriceFilter search={search} facets={facets} update={update} />

      <fieldset className="grid gap-2">
        <legend className="mb-2 font-display text-sm tracking-wide">Raridade</legend>
        {facets
          ? facets.rarities.map((rarity) => (
              <div key={rarity.id} className="flex items-center gap-2">
                <Checkbox
                  id={`${id}-r-${rarity.id}`}
                  checked={rarities.includes(rarity.id)}
                  onCheckedChange={() => update({ rarity: toggleInList(search.rarity, rarity.id) })}
                />
                <Label htmlFor={`${id}-r-${rarity.id}`} className="flex-1 font-normal">
                  {RARITY_LABEL[rarity.id]}
                </Label>
                <span className="text-xs text-muted-foreground tabular-nums" aria-label={`${rarity.count} resultados`}>
                  {rarity.count}
                </span>
              </div>
            ))
          : Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-5 w-full" />)}
      </fieldset>

      <div className="flex items-center gap-2">
        <Checkbox id={`${id}-available`} checked={Boolean(search.available)} onCheckedChange={(checked) => update({ available: checked === true ? true : undefined })} />
        <Label htmlFor={`${id}-available`} className="font-normal">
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
    <form role="search" className="relative w-full sm:max-w-xs" onSubmit={(event) => { event.preventDefault(); onCommit(draft.trim()) }}>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Buscar por nome ou coleção" aria-label="Buscar NFTs" className="pl-9" />
    </form>
  )
}

function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null
  return (
    <nav aria-label="Paginação" className="mt-8 flex items-center justify-center gap-1">
      <Button variant="outline" size="icon" aria-label="Página anterior" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
        <Button key={number} variant={number === page ? 'default' : 'ghost'} size="icon" aria-label={`Página ${number}`} aria-current={number === page ? 'page' : undefined} onClick={() => onPage(number)}>
          {number}
        </Button>
      ))}
      <Button variant="outline" size="icon" aria-label="Próxima página" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  )
}

function Catalog() {
  const search = useSearch({ from: '/' })
  const navigate = useNavigate({ from: '/' })
  const query = searchToQuery(search)
  const list = useNftList(query)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Qualquer mudança de filtro reinicia a paginação.
  const update = (patch: Partial<HomeSearch>, options?: { replace?: boolean }) =>
    void navigate({ search: (previous) => ({ ...previous, ...patch, page: undefined }), replace: options?.replace, resetScroll: false })
  const goToPage = (page: number) => {
    void navigate({ search: (previous) => ({ ...previous, page: page > 1 ? page : undefined }), resetScroll: false })
    headingRef.current?.scrollIntoView({ block: 'start' })
  }
  const clear = () => void navigate({ search: {}, resetScroll: false })

  const data = list.data
  const stale = list.isPlaceholderData
  const filterProps: FiltersProps = { search, facets: data?.facets, update }

  return (
    <section id="catalogo" aria-labelledby="catalog-title" className="scroll-mt-20">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="catalog-title" ref={headingRef} className="scroll-mt-24 text-2xl">
          Catálogo
        </h2>
        <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="result-count">
          {data && !stale ? `${data.total} ${data.total === 1 ? 'NFT encontrado' : 'NFTs encontrados'}` : ''}
        </p>
        <RefreshingBadge active={list.isFetching && !list.isPending} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SearchBox value={search.q ?? ''} onCommit={(q) => update({ q: q || undefined }, { replace: true })} />
        <div className="ml-auto flex items-center gap-2">
          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" className="lg:hidden">
                <SlidersHorizontal aria-hidden="true" /> Filtros
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 overflow-y-auto">
              <SheetHeader>
                <SheetTitle>Filtros</SheetTitle>
                <SheetDescription>Combine coleções, preço e raridade.</SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-6">
                <Filters {...filterProps} />
                <Button className="mt-6 w-full" onClick={() => setFiltersOpen(false)}>
                  Ver resultados
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <Select value={query.sort} onValueChange={(value) => update({ sort: value === 'recent' ? undefined : (value as NftSort) })}>
            <SelectTrigger className="w-44" aria-label="Ordenar por">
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

      {hasActiveFilters(search) ? (
        <div className="mt-3">
          <Button variant="ghost" size="sm" onClick={clear}>
            <X aria-hidden="true" /> Limpar filtros
          </Button>
        </div>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside aria-label="Filtros" className="hidden self-start rounded-xl bg-card p-5 lg:block">
          <Filters {...filterProps} />
        </aside>

        <div>
          {list.isPending ? (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3" aria-busy="true" aria-label="Carregando catálogo">
              {Array.from({ length: 9 }, (_, index) => (
                <NftCardSkeleton key={index} />
              ))}
            </div>
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} title="Não foi possível carregar o catálogo" />
          ) : data && data.items.length === 0 ? (
            <EmptyState
              title="Nenhum NFT encontrado"
              description={hasActiveFilters(search) || query.page > 1 ? 'Ajuste a busca ou os filtros para ver mais resultados.' : 'O catálogo está vazio no momento.'}
              action={
                hasActiveFilters(search) || query.page > 1 ? (
                  <Button variant="outline" onClick={clear}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          ) : data ? (
            <>
              <ul className={cn('grid grid-cols-2 gap-4 transition-opacity sm:gap-6 md:grid-cols-3', stale && 'opacity-60')} aria-busy={stale} data-testid="catalog-grid">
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
    </section>
  )
}

function PromoBanners() {
  const featured = useNftList({ ...searchToQuery({}), featured: true, pageSize: 6 })
  const items = featured.data?.items.slice(4, 6) ?? []
  if (featured.isError) return null
  return (
    <section aria-label="Lançamentos" className="mt-14 grid gap-4 md:grid-cols-2">
      {featured.isPending
        ? Array.from({ length: 2 }, (_, index) => <Skeleton key={index} className="h-44 w-full" />)
        : items.map((nft) => (
            <article key={nft.id} className="grid h-44 grid-cols-[auto_1fr] overflow-hidden rounded-xl bg-card">
              <img src={nft.image} alt={`Arte do NFT ${nft.name}`} width={600} height={600} loading="lazy" className="h-44 w-44 object-cover" />
              <div className="flex flex-col items-start justify-center gap-2 p-4">
                <p className="text-xs tracking-widest text-primary uppercase">Lançamento</p>
                <h3 className="text-lg">{nft.name}</h3>
                <p className="text-sm text-muted-foreground">A partir de {formatEth(nft.priceFromEth)}</p>
                <Button asChild size="sm">
                  <Link to="/nft/$nftId" params={{ nftId: nft.id }} aria-label={`Ver ${nft.name}`}>
                    Ver NFT
                  </Link>
                </Button>
              </div>
            </article>
          ))}
    </section>
  )
}

/** Seções da Início que dependem de dados: carregadas à parte do hero. */
export default function HomeSections() {
  return (
    <>
      <Catalog />
      <PromoBanners />
      <Highlights />
    </>
  )
}
