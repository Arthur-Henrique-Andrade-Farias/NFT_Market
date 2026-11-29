import { Link, useRouter, useSearch } from '@tanstack/react-router'
import { LoginForm, SignupForm } from '@/components/auth/AuthForms'
import { safeRedirect } from '@/lib/form-errors'
import { useTitle } from '@/lib/use-title'

/**
 * Rotas de autenticação. São a experiência em telas pequenas (frames mobile)
 * e o destino dos redirecionamentos de fluxos privados, com retorno ao destino
 * original. No desktop, o cabeçalho abre os mesmos formulários em diálogo.
 */
function AuthScreen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[420px] pt-6 pb-10 md:bg-card md:px-10 md:pt-12">
      <p className="text-center text-[32px] font-bold tracking-[0.08em]" aria-hidden="true">
        KURIO
      </p>
      <h1 className="mt-12 text-center text-xl md:mt-8">{title}</h1>
      <div className="mt-8">{children}</div>
    </div>
  )
}

const switchClass = 'mt-8 block text-center text-sm text-muted-foreground underline-offset-4 hover:underline'

export function LoginPage() {
  useTitle('Entrar')
  const search = useSearch({ from: '/login' })
  const router = useRouter()
  return (
    <AuthScreen title="Entrar">
      <LoginForm
        expired={search.reason === 'expired'}
        // Retorna ao fluxo de onde o usuário veio.
        onDone={() => router.history.push(safeRedirect(search.redirect))}
        footer={
          <Link to="/signup" search={{ redirect: search.redirect }} className={switchClass}>
            Novo na Kurio? Crie uma conta
          </Link>
        }
      />
    </AuthScreen>
  )
}

export function SignupPage() {
  useTitle('Criar conta')
  const search = useSearch({ from: '/signup' })
  const router = useRouter()
  return (
    <AuthScreen title="Criar perfil de colecionador">
      <SignupForm
        submitLabel="Criar perfil"
        onDone={() => router.history.push(safeRedirect(search.redirect))}
        footer={
          <Link to="/login" search={{ redirect: search.redirect }} className={switchClass}>
            Já tem uma conta? Entre
          </Link>
        }
      />
    </AuthScreen>
  )
}
