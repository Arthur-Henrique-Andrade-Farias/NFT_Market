import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { LogOut, Menu, ShoppingCart, User as UserIcon } from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import { toast } from '@/lib/notify'
import { signOut } from '@/auth/session'
import { useAuth } from '@/auth/session-store'
import type { AuthMode } from '@/components/auth/AuthDialog'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useCart } from '@/features/cart'

// Formulários de autenticação só são baixados quando o diálogo é aberto.
const AuthDialog = lazy(() => import('@/components/auth/AuthDialog'))

const NAV = [
  { to: '/', label: 'Início' },
  { to: '/favorites', label: 'Favoritos' },
  { to: '/orders', label: 'Pedidos' },
  { to: '/account/wallets', label: 'Carteiras' },
] as const

const linkClass =
  'rounded-sm px-1 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-foreground data-[status=active]:underline data-[status=active]:decoration-primary data-[status=active]:decoration-2 data-[status=active]:underline-offset-8'

export function Header() {
  const { status, user } = useAuth()
  const cart = useCart()
  const navigate = useNavigate()
  const href = useRouterState({ select: (state) => state.location.href })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [menuOpen, setMenuOpen] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const entryRef = useRef<HTMLButtonElement>(null)
  const count = cart.data?.summary.itemCount ?? 0
  const onAuthPage = pathname === '/login' || pathname === '/signup'

  const handleLogout = async () => {
    setMenuOpen(false)
    await signOut()
    toast.success('Você saiu da sua conta.')
    await navigate({ to: '/' })
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 sm:px-6">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir menu">
              <Menu aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72">
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
              <SheetDescription>Navegação principal</SheetDescription>
            </SheetHeader>
            <nav aria-label="Principal (menu)" className="grid gap-1 px-4">
              {NAV.map((item) => (
                <Link key={item.to} to={item.to} className={linkClass} onClick={() => setMenuOpen(false)}>
                  {item.label}
                </Link>
              ))}
              {status === 'authenticated' ? (
                <>
                  <Link to="/account/profile" className={linkClass} onClick={() => setMenuOpen(false)}>
                    Perfil
                  </Link>
                  <Button variant="outline" className="mt-3 justify-start" onClick={handleLogout}>
                    <LogOut aria-hidden="true" /> Sair
                  </Button>
                </>
              ) : null}
            </nav>
          </SheetContent>
        </Sheet>

        <Link to="/" className="font-display text-xl font-bold tracking-[0.2em] text-foreground" aria-label="Jungle — página inicial">
          JUNGLE
        </Link>

        <nav aria-label="Principal" className="mx-auto hidden items-center gap-6 md:flex">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} className={linkClass} activeOptions={{ exact: item.to === '/', includeSearch: false }}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Button asChild variant="ghost" size="icon" className="relative">
            <Link to="/cart" aria-label={`Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}>
              <ShoppingCart aria-hidden="true" />
              {count > 0 ? (
                <span aria-hidden="true" data-testid="cart-count" className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
                  {count}
                </span>
              ) : null}
            </Link>
          </Button>
          {status === 'authenticated' && user ? (
            <>
              <Button asChild variant="ghost" className="max-w-40 px-2">
                <Link to="/account/profile" aria-label={`Minha conta: ${user.name}`}>
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" width={28} height={28} className="size-7 rounded-full object-cover" />
                  ) : (
                    <UserIcon aria-hidden="true" />
                  )}
                  <span className="hidden truncate sm:inline" data-testid="header-user">{user.name.split(' ')[0]}</span>
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="hidden md:inline-flex" onClick={handleLogout}>
                Sair
              </Button>
            </>
          ) : onAuthPage ? null : (
            <>
              {/* Desktop: diálogo sobre a página atual (como no Figma). Mobile: tela cheia em /login. */}
              <Button ref={entryRef} size="sm" className="hidden md:inline-flex" data-testid="auth-entry" onClick={() => setAuthMode('login')}>
                Entrar
              </Button>
              <Button asChild size="sm" className="md:hidden">
                <Link to="/login" search={{ redirect: href }} data-testid="auth-entry">
                  Entrar
                </Link>
              </Button>
            </>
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
