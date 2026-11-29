import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { LoginForm, SignupForm } from './AuthForms'

export type AuthMode = 'login' | 'signup'

const switchClass = 'font-medium text-primary underline underline-offset-4'

/**
 * Entrar / criar conta em diálogo sobre a página atual — como nos frames
 * desktop do Figma. Ao autenticar, o diálogo fecha e o usuário continua
 * exatamente onde estava. O foco fica preso no diálogo e volta ao botão
 * "Entrar" do cabeçalho ao fechar.
 */
interface Props {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  onClose: () => void
  /** Elemento que abriu o diálogo e recebe o foco de volta. */
  opener: HTMLElement | null
}

export default function AuthDialog({ mode, onModeChange, onClose, opener }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          // Após autenticar o botão "Entrar" deixa de existir: o foco vai para o conteúdo.
          const target = opener?.isConnected ? opener : document.getElementById('conteudo')
          target?.focus()
        }}
      >
        <DialogHeader className="items-center text-center">
          <p className="font-display text-lg tracking-[0.2em]" aria-hidden="true">
            JUNGLE
          </p>
          <DialogTitle className="text-2xl">{mode === 'login' ? 'Entrar' : 'Criar conta'}</DialogTitle>
          <DialogDescription>{mode === 'login' ? 'Acesse sua conta de colecionador.' : 'Comece sua coleção em poucos passos.'}</DialogDescription>
        </DialogHeader>
        {mode === 'login' ? (
          <LoginForm
            onDone={onClose}
            switcher={
              <button type="button" className={switchClass} onClick={() => onModeChange('signup')}>
                Criar conta
              </button>
            }
          />
        ) : (
          <SignupForm
            onDone={onClose}
            switcher={
              <button type="button" className={switchClass} onClick={() => onModeChange('login')}>
                Entrar
              </button>
            }
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
