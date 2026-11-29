import { RefreshCw, SearchX, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api-error'
import { cn } from '@/lib/utils'

/** Estado de erro com nova tentativa. */
export function ErrorState({ error, onRetry, title = 'Não foi possível carregar', className }: { error: unknown; onRetry?: () => void; title?: string; className?: string }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 rounded-lg border border-destructive/60 bg-card p-8 text-center', className)}>
      <TriangleAlert aria-hidden="true" className="size-8 text-destructive" />
      <h2 className="text-lg">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{errorMessage(error)}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="outline">
          <RefreshCw aria-hidden="true" /> Tentar novamente
        </Button>
      ) : null}
    </div>
  )
}

/** `titleAs="h1"` quando o aviso é o conteúdo principal da página (ex.: página não encontrada). */
export function EmptyState({ title, description, action, className, titleAs: Title = 'h2' }: { title: string; description?: string; action?: ReactNode; className?: string; titleAs?: 'h1' | 'h2' }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card/60 p-10 text-center', className)}>
      <SearchX aria-hidden="true" className="size-8 text-muted-foreground" />
      <Title className="text-lg">{title}</Title>
      {description ? <p className="max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  )
}

/** Indicador discreto de atualização em segundo plano. */
export function RefreshingBadge({ active }: { active: boolean }) {
  return (
    <span aria-live="polite" className={cn('text-xs text-muted-foreground transition-opacity', active ? 'opacity-100' : 'opacity-0')}>
      {active ? 'Atualizando…' : ''}
    </span>
  )
}

/** Aviso inline (não depende só de cor: tem ícone e texto). */
export function Notice({ tone = 'warning', children, className }: { tone?: 'warning' | 'error' | 'info' | 'success'; children: ReactNode; className?: string }) {
  const tones = {
    warning: 'border-warning/70 text-warning',
    error: 'border-destructive/70 text-destructive',
    info: 'border-border text-foreground',
    success: 'border-success/70 text-success',
  }
  const icons = { warning: '⚠', error: '✕', info: 'ℹ', success: '✓' }
  return (
    <div role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'} className={cn('flex gap-2 rounded-md border bg-card px-3 py-2 text-sm', tones[tone], className)}>
      <span aria-hidden="true">{icons[tone]}</span>
      <div className="text-foreground">{children}</div>
    </div>
  )
}
