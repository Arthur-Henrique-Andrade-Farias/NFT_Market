import { useRouter } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

/** Botão redondo dos frames mobile (voltar, favoritar…). */
export const roundButton = 'grid size-9 shrink-0 place-items-center rounded-full bg-card text-highlight transition-colors hover:bg-secondary'

/**
 * Barra superior das telas mobile: voltar à esquerda, título ao centro e uma
 * ação opcional à direita — no lugar do cabeçalho global, como nos frames.
 */
export function MobileTopBar({ title, action }: { title?: string; action?: ReactNode }) {
  const router = useRouter()
  const goBack = () => {
    // Com histórico volta de onde veio; em acesso direto vai ao início.
    if (window.history.length > 1) router.history.back()
    else void router.navigate({ to: '/' })
  }
  return (
    <div className="mb-5 grid grid-cols-[36px_1fr_36px] items-center gap-3 md:hidden">
      <button type="button" className={roundButton} aria-label="Voltar" onClick={goBack}>
        <ChevronLeft aria-hidden="true" className="size-5" />
      </button>
      {title ? (
        <p aria-hidden="true" className="truncate text-center text-xl font-bold">
          {title}
        </p>
      ) : (
        <span />
      )}
      <div className="justify-self-end">{action}</div>
    </div>
  )
}
