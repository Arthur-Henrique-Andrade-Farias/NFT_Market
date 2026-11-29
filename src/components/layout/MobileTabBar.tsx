import { Link, useRouterState } from '@tanstack/react-router'
import { Heart, Home, ScanLine, ShoppingCart, User } from 'lucide-react'
import { useAuth } from '@/auth/session-store'
import { useCart } from '@/features/cart'
import { goToCatalog } from '@/lib/catalog-scroll'

const item = 'grid h-14 place-items-center text-muted-foreground transition-colors hover:text-highlight data-[status=active]:text-highlight [&[data-status=active]_svg]:fill-current'

/** Telas mobile que, no layout, têm a própria área de ações no rodapé. */
const WITHOUT_TAB_BAR = /^\/(nft\/|cart|checkout|login|signup)/

export function useHasTabBar(): boolean {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  return !WITHOUT_TAB_BAR.test(pathname)
}

/**
 * Barra inferior do frame mobile: início, favoritos, botão central de
 * exploração, carrinho e conta.
 */
export function MobileTabBar() {
  const { status, user } = useAuth()
  const cart = useCart()
  const href = useRouterState({ select: (state) => state.location.href })
  const count = cart.data?.summary.itemCount ?? 0
  return (
    <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 rounded-t-[28px] bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(0_0_0/0.5)]" data-testid="mobile-tab-bar">
      <Link to="/" className={item} activeOptions={{ exact: true, includeSearch: false, includeHash: false }} aria-label="Início">
        <Home aria-hidden="true" className="size-5" />
      </Link>
      <Link to="/favorites" className={item} aria-label="Favoritos">
        <Heart aria-hidden="true" className="size-5" />
      </Link>
      <Link to="/" onClick={goToCatalog} aria-label="Explorar o mercado" activeProps={{ 'data-status': undefined }} className="relative -top-5 mx-auto grid size-16 place-items-center rounded-full bg-gradient-to-br from-primary to-[#a8683a] text-primary-foreground shadow-lg ring-8 ring-background">
        <ScanLine aria-hidden="true" className="size-6" />
      </Link>
      <Link to="/cart" className={item} aria-label={`Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}>
        <span className="relative">
          <ShoppingCart aria-hidden="true" className="size-5" />
          {count > 0 ? (
            <span aria-hidden="true" data-testid="cart-count" className="absolute -top-2 -right-3 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {count}
            </span>
          ) : null}
        </span>
      </Link>
      {status === 'authenticated' && user ? (
        <Link to="/account/profile" className={item} aria-label={`Minha conta: ${user.name}`}>
          <User aria-hidden="true" className="size-5" />
        </Link>
      ) : (
        <Link to="/login" search={{ redirect: href }} className={item} aria-label="Entrar" data-testid="auth-entry">
          <User aria-hidden="true" className="size-5" />
        </Link>
      )}
    </nav>
  )
}
