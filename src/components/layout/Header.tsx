import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { LogIn, Search, ShoppingCart, User as UserIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { signOut } from '@/auth/session'
import { useAuth } from '@/auth/session-store'
import type { AuthMode } from '@/components/auth/AuthDialog'
import { Button } from '@/components/ui/button'
import { useCart } from '@/features/cart'
import { goToCatalog, isCatalogInView, requestCatalogScroll } from '@/lib/catalog-scroll'
import { toast } from '@/lib/notify'
import { cn } from '@/lib/utils'

// Formulários de autenticação só são baixados quando o diálogo é aberto.
const AuthDialog = lazy(() => import('@/components/auth/AuthDialog'))

const smooth = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

const navItem = 'relative flex h-full items-center px-1 text-base tracking-wide transition-colors hover:text-highlight'
const navActive = 'font-bold text-highlight after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[3px] after:bg-primary'

/** Seções editoriais do layout que estão fora do escopo: aparecem, mas não navegam. */
function UnavailableItem({ children }: { children: string }) {
  return (
    <span aria-disabled="true" title="Indisponível nesta demonstração" className="flex h-full cursor-not-allowed items-center px-1 text-base tracking-wide text-subtle">
      {children}
      <span className="sr-only"> (indisponível nesta demonstração)</span>
    </span>
  )
}

export function Header() {
  const { status, user } = useAuth()
  const cart = useCart()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const entryRef = useRef<HTMLButtonElement>(null)
  const count = cart.data?.summary.itemCount ?? 0
  const onAuthPage = pathname === '/login' || pathname === '/signup'
  // "Mercado" cobre a jornada de compra: detalhe, carrinho, pagamento e comprovante.
  // A lista de pedidos fica na área "Meu perfil", que tem o próprio menu.
  const inMarket = /^\/(nft|cart|checkout|orders\/)/.test(pathname)
  const isHome = pathname === '/'
  // Na Início, o indicador do menu acompanha a rolagem: passa de "Início" para
  // "Mercado" quando o catálogo chega ao topo da tela.
  const [catalogInView, setCatalogInView] = useState(false)
  useEffect(() => {
    if (!isHome) return
    const update = () => setCatalogInView(isCatalogInView())
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [isHome])
  const marketActive = inMarket || (isHome && catalogInView)
  const homeActive = isHome && !catalogInView

  const handleLogout = async () => {
    await signOut()
    toast.success('Você saiu da sua conta.')
    await navigate({ to: '/' })
  }

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center gap-4 border-b border-primary/30 px-4 sm:px-6 xl:mx-auto xl:px-0">
        <Link to="/" className="text-sm font-bold tracking-[0.12em]" aria-label="Kurio — página inicial">
          KURIO
        </Link>

        <nav aria-label="Principal" className="mx-auto flex h-full items-stretch gap-5 lg:gap-10">
          {/*
            "Início" e "Mercado" são a mesma rota (topo e catálogo), então uso âncoras
            próprias: o componente Link marcaria as duas como página atual.
          */}
          <a
            href="/"
            className={cn(navItem, homeActive && navActive)}
            aria-current={homeActive ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault()
              if (isHome) window.scrollTo({ top: 0, behavior: smooth() })
              else void navigate({ to: '/' })
            }}
          >
            Início
          </a>
          <a
            href="/"
            className={cn(navItem, marketActive && navActive)}
            aria-current={marketActive ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault()
              requestCatalogScroll()
              if (!isHome) void navigate({ to: '/' })
            }}
          >
            Mercado
          </a>
          <UnavailableItem>Criadores</UnavailableItem>
          <UnavailableItem>Aprenda</UnavailableItem>
        </nav>

        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon">
            <Link to="/" onClick={goToCatalog} aria-label="Buscar NFTs no catálogo">
              <Search aria-hidden="true" className="size-5" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="relative">
            <Link to="/cart" aria-label={`Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}>
              <ShoppingCart aria-hidden="true" className="size-5" />
              {count > 0 ? (
                <span aria-hidden="true" data-testid="cart-count" className="absolute top-0 right-0 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {count}
                </span>
              ) : null}
            </Link>
          </Button>
          {status === 'authenticated' && user ? (
            <>
              <Button asChild variant="ghost" className="max-w-44 px-2">
                <Link to="/account/profile" aria-label={`Minha conta: ${user.name}`}>
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" width={28} height={28} className="size-7 rounded-full object-cover" />
                  ) : (
                    <UserIcon aria-hidden="true" />
                  )}
                  <span className="truncate" data-testid="header-user">{user.name.split(' ')[0]}</span>
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Sair
              </Button>
            </>
          ) : onAuthPage ? null : (
            // Diálogo sobre a página atual, como nos frames desktop.
            <Button ref={entryRef} className="text-base" data-testid="auth-entry" onClick={() => setAuthMode('login')}>
              <LogIn aria-hidden="true" className="size-5" /> Entrar
            </Button>
          )}
        </div>
      </div>
      {authMode && status !== 'authenticated' ? (
        <Suspense fallback={null}>
          <AuthDialog mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)} opener={entryRef.current} />
        </Suspense>
      ) : null}
    </header>
  )
}
