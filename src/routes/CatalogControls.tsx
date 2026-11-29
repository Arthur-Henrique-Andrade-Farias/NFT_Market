import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { LISTING_NETWORK_LABEL, SORT_LABEL, sortSchema, type NftListResponse, type NftSort } from '@/contracts'
import { formatEth, isEthString } from '@/lib/eth'
import { cn } from '@/lib/utils'
import { ethToMilli, milliToEth, toggleInList, type HomeSearch } from './home-search'

/**
 * Controles do catálogo que dependem de componentes mais pesados (Slider,
 * Select, Sheet). Ficam em um chunk separado: no desktop carregam junto com o
 * painel lateral; no mobile, só quando o colecionador abre os filtros.
 */
export interface FiltersProps {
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

/** Aceita "0,5" ou "0.5" e devolve mili-ETH, ou null se não for um valor válido. */
function parseMilli(text: string): number | null {
  const value = text.trim().replace(',', '.')
  return isEthString(value) ? ethToMilli(value) : null
}

const toField = (milli: number) => milliToEth(milli).replace('.', ',')

function PriceFilter({ search, facets, update }: FiltersProps) {
  const id = useId()
  const bounds: [number, number] = facets ? [Math.floor(ethToMilli(facets.priceRange.min)), Math.ceil(ethToMilli(facets.priceRange.max))] : [0, 1000]
  const applied: [number, number] = [search.min ? ethToMilli(search.min) : bounds[0], search.max ? ethToMilli(search.max) : bounds[1]]
  const [range, setRangeState] = useState<[number, number]>(applied)
  // Texto dos campos: fica separado do slider para a pessoa poder digitar livremente.
  const [fields, setFields] = useState<[string, string]>([toField(applied[0]), toField(applied[1])])
  const setRange = (next: [number, number]) => {
    setRangeState(next)
    setFields([toField(next[0]), toField(next[1])])
  }
  const appliedKey = `${applied[0]}-${applied[1]}`
  // Quando a URL muda (voltar/avançar, limpar filtros), o controle acompanha.
  const [lastApplied, setLastApplied] = useState(appliedKey)
  if (lastApplied !== appliedKey) {
    setLastApplied(appliedKey)
    setRange(applied)
  }
  const dirty = range[0] !== applied[0] || range[1] !== applied[1]

  // Ao sair do campo, o valor digitado é validado, limitado à faixa e refletido no slider.
  const commitField = (index: 0 | 1) => {
    const typed = parseMilli(fields[index])
    if (typed === null) return setFields([toField(range[0]), toField(range[1])])
    const clamped = Math.min(Math.max(typed, bounds[0]), bounds[1])
    setRange(index === 0 ? [Math.min(clamped, range[1]), range[1]] : [range[0], Math.max(clamped, range[0])])
  }
  const fieldClass = 'h-9 w-full rounded-[3px] border border-border bg-background px-2 text-sm outline-none focus-visible:border-ring'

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
      {/* Campos de mínimo e máximo: o slider é impreciso, sobretudo no toque. */}
      <div className="grid grid-cols-2 gap-3 px-3">
        <div className="grid gap-1">
          <label htmlFor={`${id}-min`} className="text-xs text-muted-foreground">
            Mínimo (ETH)
          </label>
          <input
            id={`${id}-min`}
            inputMode="decimal"
            autoComplete="off"
            className={fieldClass}
            value={fields[0]}
            disabled={!facets}
            onChange={(event) => setFields([event.target.value, fields[1]])}
            onBlur={() => commitField(0)}
            onKeyDown={(event) => event.key === 'Enter' && commitField(0)}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${id}-max`} className="text-xs text-muted-foreground">
            Máximo (ETH)
          </label>
          <input
            id={`${id}-max`}
            inputMode="decimal"
            autoComplete="off"
            className={fieldClass}
            value={fields[1]}
            disabled={!facets}
            onChange={(event) => setFields([fields[0], event.target.value])}
            onBlur={() => commitField(1)}
            onKeyDown={(event) => event.key === 'Enter' && commitField(1)}
          />
        </div>
      </div>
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

export function Filters({ search, facets, update }: FiltersProps) {
  const id = useId()
  const collections = search.collection?.split(',') ?? []
  const networks = search.network?.split(',') ?? []
  return (
    <div className="grid gap-8">
      <fieldset>
        <legend className="mb-3 text-lg font-bold">Coleções</legend>
        {facets
          ? // Em ordem alfabética: é mais fácil achar uma coleção do que na ordem do layout.
            [...facets.collections]
              .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
              .map((collection) => (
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


/** Drawer de filtros do mobile. */
export function FiltersSheet({ open, onOpenChange, ...filters }: FiltersProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-80 overflow-y-auto"
        onCloseAutoFocus={(event) => {
          // Sem <SheetTrigger>, devolvo o foco ao botão que abriu o painel.
          event.preventDefault()
          document.getElementById('filters-trigger')?.focus()
        }}
      >
        <SheetHeader>
          <SheetTitle>Filtros</SheetTitle>
          <SheetDescription>Combine coleções, preço e rede.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <Filters {...filters} />
          <Button className="mt-6 w-full" onClick={() => onOpenChange(false)}>
            Ver resultados
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** Ordenação do desktop (Select do shadcn/ui). No mobile usa-se o seletor nativo. */
export function SortSelect({ value, onChange }: { value: NftSort; onChange: (value: NftSort) => void }) {
  return (
    <Select value={value} onValueChange={(next) => onChange(next as NftSort)}>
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
  )
}
