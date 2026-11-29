import { FlaskConical } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { cn } from '@/lib/utils'

// O painel (e o Sheet de que depende) só é baixado quando o botão é usado.
const MockLabPanel = lazy(() => import('./MockLab'))

/** Botão flutuante do Mock Lab. `raised` o posiciona acima da barra inferior do mobile. */
export function MockLabButton({ raised }: { raised: boolean }) {
  const [requested, setRequested] = useState(false)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        id="mock-lab-trigger"
        aria-label="Abrir Mock Lab (cenários de simulação)"
        aria-haspopup="dialog"
        onClick={() => {
          setRequested(true)
          setOpen(true)
        }}
        className={cn('fixed left-3 z-30 flex h-8 items-center gap-1.5 rounded-[5px] border bg-secondary px-3 text-sm font-bold shadow-lg', raised ? 'bottom-24' : 'bottom-3')}
      >
        <FlaskConical aria-hidden="true" className="size-4" /> Mock Lab
      </button>
      {requested ? (
        <Suspense fallback={null}>
          <MockLabPanel open={open} onOpenChange={setOpen} />
        </Suspense>
      ) : null}
    </>
  )
}
