import { Link } from '@tanstack/react-router'
import { Heart, Home, ShoppingCart, User } from 'lucide-react'
import { useAuth } from '@/auth/session-store'
import { useCart } from '@/features/cart'

const itemClass =
  'relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground data-[status=active]:text-highlight'

/**
 * Barra de atalhos fixa no rodapé em telas pequenas (frame mobile do Figma):
 * início, favoritos, carrinho e conta ao alcance do polegar.
 */
export function MobileTabBar() {
  const { status } = useAuth()
  const cart = useCart()
  const count = cart.data?.summary.itemCount ?? 0
  return (
    <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 rounded-t-3xl bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(0_0_0/0.45)] md:hidden" data-testid="mobile-tab-bar">
      <Link to="/" className={itemClass} activeOptions={{ exact: true, includeSearch: false }}>
        <Home aria-hidden="true" className="size-5" />
        Início
      </Link>
      <Link to="/favorites" className={itemClass}>
        <Heart aria-hidden="true" className="size-5" />
        Favoritos
      </Link>
      <Link to="/cart" className={itemClass} aria-label={`Carrinho (atalho), ${count} ${count === 1 ? 'item' : 'itens'}`}>
        <span className="relative">
          <ShoppingCart aria-hidden="true" className="size-5" />
          {count > 0 ? (
            <span aria-hidden="true" className="absolute -top-1.5 -right-2.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {count}
            </span>
          ) : null}
        </span>
        <span aria-hidden="true">Carrinho</span>
      </Link>
      {status === 'authenticated' ? (
        <Link to="/account/profile" className={itemClass} aria-label="Conta (atalho)">
          <User aria-hidden="true" className="size-5" />
          <span aria-hidden="true">Conta</span>
        </Link>
      ) : (
        <Link to="/login" className={itemClass} aria-label="Entrar (atalho)">
          <User aria-hidden="true" className="size-5" />
          <span aria-hidden="true">Entrar</span>
        </Link>
      )}
    </nav>
  )
}
