import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { LogIn, LogOut, Menu, Search, ShoppingCart, User as UserIcon } from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import { signOut } from '@/auth/session'
import { useAuth } from '@/auth/session-store'
import type { AuthMode } from '@/components/auth/AuthDialog'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useCart } from '@/features/cart'
import { toast } from '@/lib/notify'
import { cn } from '@/lib/utils'

// Formulários de autenticação só são baixados quando o diálogo é aberto.
const AuthDialog = lazy(() => import('@/components/auth/AuthDialog'))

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
  const href = useRouterState({ select: (state) => state.location.href })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [menuOpen, setMenuOpen] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const entryRef = useRef<HTMLButtonElement>(null)
  const count = cart.data?.summary.itemCount ?? 0
  const onAuthPage = pathname === '/login' || pathname === '/signup'
  // "Mercado" cobre a jornada de compra: detalhe, carrinho, pagamento e pedidos.
  const inMarket = /^\/(nft|cart|checkout|orders)/.test(pathname)
  const isHome = pathname === '/'

  const handleLogout = async () => {
    setMenuOpen(false)
    await signOut()
    toast.success('Você saiu da sua conta.')
    await navigate({ to: '/' })
  }

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center gap-4 border-b border-primary/30 px-4 sm:px-6 xl:mx-auto xl:px-0">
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
            <nav aria-label="Principal (menu)" className="grid gap-4 px-4">
              <Link to="/" onClick={() => setMenuOpen(false)}>Início</Link>
              <Link to="/" hash="catalogo" onClick={() => setMenuOpen(false)}>Mercado</Link>
              {status === 'authenticated' ? (
                <>
                  <Link to="/account/profile" onClick={() => setMenuOpen(false)}>Meu perfil</Link>
                  <Link to="/account/wallets" onClick={() => setMenuOpen(false)}>Carteiras</Link>
                  <Link to="/orders" onClick={() => setMenuOpen(false)}>Pedidos</Link>
                  <Link to="/favorites" onClick={() => setMenuOpen(false)}>Lista de interesse</Link>
                  <Button variant="outline" className="mt-2 justify-start" onClick={handleLogout}>
                    <LogOut aria-hidden="true" /> Sair
                  </Button>
                </>
              ) : null}
            </nav>
          </SheetContent>
        </Sheet>

        <Link to="/" className="text-sm font-bold tracking-[0.12em]" aria-label="Kurio — página inicial">
          KURIO
        </Link>

        <nav aria-label="Principal" className="mx-auto hidden h-full items-stretch gap-10 md:flex">
          <Link to="/" className={cn(navItem, isHome && navActive)} aria-current={isHome ? 'page' : undefined}>
            Início
          </Link>
          <Link to="/" hash="catalogo" className={cn(navItem, inMarket && navActive)} aria-current={inMarket ? 'page' : undefined}>
            Mercado
          </Link>
          <UnavailableItem>Criadores</UnavailableItem>
          <UnavailableItem>Aprenda</UnavailableItem>
        </nav>

        <div className="ml-auto flex items-center gap-3 md:ml-0">
          <Button asChild variant="ghost" size="icon" className="hidden md:inline-flex">
            <Link to="/" hash="catalogo" aria-label="Buscar NFTs no catálogo">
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
              <Button ref={entryRef} className="hidden text-base md:inline-flex" data-testid="auth-entry" onClick={() => setAuthMode('login')}>
                <LogIn aria-hidden="true" className="size-5" /> Entrar
              </Button>
              <Button asChild className="text-base md:hidden">
                <Link to="/login" search={{ redirect: href }} data-testid="auth-entry">
                  <LogIn aria-hidden="true" className="size-5" /> Entrar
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
