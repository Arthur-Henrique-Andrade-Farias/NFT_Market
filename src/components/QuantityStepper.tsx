import { Minus, Plus } from 'lucide-react'

interface Props {
  value: number
  max: number
  onChange: (value: number) => void
  label: string
  disabled?: boolean
  size?: 'sm' | 'md'
}

const button =
  'grid place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/85 disabled:pointer-events-none disabled:opacity-40'

/** Seletor de quantidade inteira, limitado entre 1 e `max` (botões redondos do layout). */
export function QuantityStepper({ value, max, onChange, label, disabled, size = 'md' }: Props) {
  const dimensions = size === 'md' ? 'h-12 w-8' : 'h-7 w-5'
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-3">
      <button type="button" className={`${button} ${dimensions}`} aria-label="Diminuir quantidade" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>
        <Minus aria-hidden="true" className={size === 'md' ? 'size-5' : 'size-3'} />
      </button>
      <output aria-live="polite" className="min-w-5 text-center text-lg tabular-nums" data-testid="quantity">
        {value}
      </output>
      <button type="button" className={`${button} ${dimensions}`} aria-label="Aumentar quantidade" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <Plus aria-hidden="true" className={size === 'md' ? 'size-5' : 'size-3'} />
      </button>
    </div>
  )
}
