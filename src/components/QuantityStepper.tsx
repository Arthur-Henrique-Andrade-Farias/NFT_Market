import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  value: number
  max: number
  onChange: (value: number) => void
  label: string
  disabled?: boolean
}

/** Seletor de quantidade inteira, limitado entre 1 e `max`. */
export function QuantityStepper({ value, max, onChange, label, disabled }: Props) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1 rounded-md border bg-background p-0.5">
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Diminuir quantidade" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>
        <Minus aria-hidden="true" />
      </Button>
      <output aria-live="polite" className="min-w-8 text-center text-sm font-semibold tabular-nums" data-testid="quantity">
        {value}
      </output>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Aumentar quantidade" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <Plus aria-hidden="true" />
      </Button>
    </div>
  )
}
