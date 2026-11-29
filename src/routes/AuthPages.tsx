import { Link, useRouter, useSearch } from '@tanstack/react-router'
import { LoginForm, SignupForm } from '@/components/auth/AuthForms'
import { safeRedirect } from '@/lib/form-errors'
import { useTitle } from '@/lib/use-title'

/**
 * Rotas de autenticação. São o destino dos redirecionamentos de fluxos
 * privados (com retorno ao destino original) e a experiência em telas
 * pequenas; no desktop, o cabeçalho abre os mesmos formulários em diálogo.
 */
function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md rounded-xl bg-card p-6 shadow-2xl sm:p-8">
      <p className="text-center font-display text-lg tracking-[0.2em]">JUNGLE</p>
      <h1 className="mt-4 text-center text-2xl">{title}</h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">{subtitle}</p>
      <div className="mt-6">{children}</div>
    </div>
  )
}

const switchClass = 'font-medium text-primary underline underline-offset-4'

export function LoginPage() {
  useTitle('Entrar')
  const search = useSearch({ from: '/login' })
  const router = useRouter()
  return (
    <AuthCard title="Entrar" subtitle="Acesse sua conta de colecionador.">
      <LoginForm
        expired={search.reason === 'expired'}
        // Retorna ao fluxo de onde o usuário veio.
        onDone={() => router.history.push(safeRedirect(search.redirect))}
        switcher={
          <Link to="/signup" search={{ redirect: search.redirect }} className={switchClass}>
            Criar conta
          </Link>
        }
      />
    </AuthCard>
  )
}

export function SignupPage() {
  useTitle('Criar conta')
  const search = useSearch({ from: '/signup' })
  const router = useRouter()
  return (
    <AuthCard title="Criar conta" subtitle="Comece sua coleção em poucos passos.">
      <SignupForm
        onDone={() => router.history.push(safeRedirect(search.redirect))}
        switcher={
          <Link to="/login" search={{ redirect: search.redirect }} className={switchClass}>
            Entrar
          </Link>
        }
      />
    </AuthCard>
  )
}
