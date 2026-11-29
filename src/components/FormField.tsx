import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface FieldShellProps {
  label: string
  error?: string
  hint?: string
  className?: string
  /** Marca visual de obrigatório (asterisco do layout). */
  required?: boolean
  /** Rótulo só para leitores de tela (campos com placeholder, como no login). */
  hideLabel?: boolean
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}

/** Rótulo + controle + dica + mensagem de erro, com as associações ARIA corretas. */
export function Field({ label, error, hint, className, required, hideLabel, children }: FieldShellProps) {
  const id = useId()
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-2', className)}>
      <Label htmlFor={id} className={cn('gap-1 text-base font-normal', hideLabel && 'sr-only')}>
        {label}
        {required ? (
          <span aria-hidden="true" className="text-lg leading-none text-destructive">
            *
          </span>
        ) : null}
      </Label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      ) : null}
    </div>
  )
}

export const inputClass = 'h-10 rounded-[3px] border-border bg-background text-[15px] placeholder:text-subtle md:text-[15px]'

type TextFieldProps = ComponentProps<typeof Input> & { label: string; error?: string; hint?: string; fieldClassName?: string; hideLabel?: boolean }

export function TextField({ label, error, hint, fieldClassName, hideLabel, required, className, ...inputProps }: TextFieldProps) {
  return (
    <Field label={label} error={error} hint={hint} className={fieldClassName} hideLabel={hideLabel} required={required}>
      {(aria) => <Input {...aria} aria-required={required} className={cn(inputClass, className)} {...inputProps} />}
    </Field>
  )
}

/** Campo de senha com botão para exibir/ocultar os caracteres. */
export function PasswordField({ label, error, hint, fieldClassName, hideLabel, required, className, ...inputProps }: TextFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label} error={error} hint={hint} className={fieldClassName} hideLabel={hideLabel} required={required}>
      {(aria) => (
        <div className="relative">
          <Input {...aria} aria-required={required} type={visible ? 'text' : 'password'} className={cn(inputClass, 'pr-11', className)} {...inputProps} />
          <button
            type="button"
            aria-label={visible ? 'Ocultar caracteres' : 'Exibir caracteres'}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded text-subtle hover:text-foreground"
          >
            {visible ? <Eye aria-hidden="true" className="size-4" /> : <EyeOff aria-hidden="true" className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  )
}
