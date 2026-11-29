import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { LoginForm, SignupForm } from './AuthForms'

export type AuthMode = 'login' | 'signup'

interface Props {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  onClose: () => void
  /** Elemento que abriu o diálogo e recebe o foco de volta. */
  opener: HTMLElement | null
}

const TABS: { id: AuthMode; label: string }[] = [
  { id: 'login', label: 'Entrar' },
  { id: 'signup', label: 'Criar conta' },
]

/**
 * Entrar / criar conta em diálogo sobre a página atual — como nos frames
 * desktop do Figma, com as abas "Entrar | Criar conta" no topo. Ao autenticar,
 * o diálogo fecha e o usuário continua exatamente onde estava.
 */
export default function AuthDialog({ mode, onModeChange, onClose, opener }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[92dvh] gap-0 overflow-y-auto rounded-none border-0 border-b-[10px] border-primary bg-card p-0 sm:max-w-[500px] [&>button]:text-highlight"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          // Após autenticar o botão "Entrar" deixa de existir: o foco vai para o conteúdo.
          const target = opener?.isConnected ? opener : document.getElementById('conteudo')
          target?.focus()
        }}
      >
        <DialogHeader className="items-center px-6 pt-12 text-center sm:px-20">
          <DialogTitle className="sr-only">{mode === 'login' ? 'Entrar' : 'Criar conta'}</DialogTitle>
          <div role="tablist" aria-label="Acesso" className="flex items-center text-xl tracking-wide">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => onModeChange(tab.id)}
                className={cn('px-2 leading-tight transition-colors', index > 0 && 'border-l border-primary', mode === tab.id ? 'text-highlight' : 'hover:text-highlight')}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <DialogDescription className="mt-8 max-w-sm text-center text-[13px] leading-snug text-foreground">
            {mode === 'login' ? 'Entre para gerenciar sua carteira, coleção e perfil de criador.' : 'Crie seu perfil de colecionador e conecte uma carteira quando quiser.'}
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 pt-8 pb-10 sm:px-20">{mode === 'login' ? <LoginForm onDone={onClose} /> : <SignupForm onDone={onClose} />}</div>
      </DialogContent>
    </Dialog>
  )
}
