import { createRootRoute, createRoute, createRouter, lazyRouteComponent, Outlet, redirect } from '@tanstack/react-router'
import { consumeExpiredOnBoot, getAuth } from '@/auth/session-store'
import { RootLayout } from '@/components/layout/RootLayout'
import { ErrorState } from '@/components/states'
import { nftDetailOptions, nftListOptions } from '@/features/catalog'
import { queryClient } from '@/lib/query-client'
import { searchToQuery, validateHomeSearch } from '@/routes/home-search'
import { HomePage } from '@/routes/HomePage'
import { NftPage } from '@/routes/NftPage'

/** Parâmetros das telas de autenticação: destino de retorno e motivo. */
interface AuthSearch {
  redirect?: string
  reason?: 'expired'
}
const validateAuthSearch = (search: Record<string, unknown>): AuthSearch => ({
  redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  reason: search.reason === 'expired' ? 'expired' : undefined,
})

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: lazyRouteComponent(() => import('@/routes/OrderPages'), 'NotFoundPage'),
  errorComponent: ({ error, reset }) => <ErrorState error={error} onRetry={reset} title="Algo deu errado" />,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: validateHomeSearch,
  // Os dados começam a ser buscados junto com a navegação (e no hover dos links),
  // sem bloquear a renderização: a tela mostra skeletons enquanto chegam.
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => {
    void queryClient.prefetchQuery(nftListOptions(searchToQuery(deps)))
  },
  component: HomePage,
})

const nftRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/nft/$nftId',
  validateSearch: (search: Record<string, unknown>): { edition?: string } => ({
    edition: typeof search.edition === 'string' ? search.edition : undefined,
  }),
  loader: ({ params }) => {
    void queryClient.prefetchQuery(nftDetailOptions(params.nftId))
  },
  // Início e detalhe são as portas de entrada do marketplace: ficam no bundle inicial
  // para o acesso direto não pagar uma ida extra ao servidor pelo chunk da rota.
  component: NftPage,
})

const cartRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cart',
  component: lazyRouteComponent(() => import('@/routes/CartPage'), 'CartPage'),
})

const redirectIfAuthenticated = ({ search }: { search: AuthSearch }) => {
  if (getAuth().status === 'authenticated') throw redirect({ href: search.redirect?.startsWith('/') ? search.redirect : '/' })
}

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: validateAuthSearch,
  beforeLoad: redirectIfAuthenticated,
  component: lazyRouteComponent(() => import('@/routes/AuthPages'), 'LoginPage'),
})

const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signup',
  validateSearch: validateAuthSearch,
  beforeLoad: redirectIfAuthenticated,
  component: lazyRouteComponent(() => import('@/routes/AuthPages'), 'SignupPage'),
})

/**
 * Fluxos privados: checkout, pedidos, favoritos, perfil e carteiras.
 * Sem sessão, redireciona ao login guardando o destino para retomada.
 */
const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'auth',
  beforeLoad: ({ location }) => {
    if (getAuth().status !== 'authenticated') {
      throw redirect({ to: '/login', search: { redirect: location.href, reason: consumeExpiredOnBoot() ? 'expired' : undefined } })
    }
  },
  component: Outlet,
})

const checkoutRoute = createRoute({
  getParentRoute: () => authRoute,
  path: '/checkout',
  component: lazyRouteComponent(() => import('@/routes/CheckoutPage'), 'CheckoutPage'),
})

/**
 * Área "Meu perfil": perfil, carteiras, pedidos e lista de interesse dividem o
 * mesmo layout com o menu lateral, então quem entra em uma seção continua vendo
 * as outras. É uma rota sem caminho próprio: os endereços continuam os mesmos.
 */
const accountRoute = createRoute({
  getParentRoute: () => authRoute,
  id: 'account',
  component: lazyRouteComponent(() => import('@/routes/AccountPages'), 'AccountLayout'),
})

const accountIndexRoute = createRoute({
  getParentRoute: () => accountRoute,
  path: '/account',
  beforeLoad: () => {
    throw redirect({ to: '/account/profile' })
  },
})

const profileRoute = createRoute({
  getParentRoute: () => accountRoute,
  path: '/account/profile',
  component: lazyRouteComponent(() => import('@/routes/AccountPages'), 'ProfilePage'),
})

const walletsRoute = createRoute({
  getParentRoute: () => accountRoute,
  path: '/account/wallets',
  component: lazyRouteComponent(() => import('@/routes/AccountPages'), 'WalletsPage'),
})

const ordersRoute = createRoute({
  getParentRoute: () => accountRoute,
  path: '/orders',
  component: lazyRouteComponent(() => import('@/routes/OrderPages'), 'OrdersPage'),
})

const favoritesRoute = createRoute({
  getParentRoute: () => accountRoute,
  path: '/favorites',
  component: lazyRouteComponent(() => import('@/routes/OrderPages'), 'FavoritesPage'),
})

// O comprovante do pedido fica fora do menu lateral: é a tela de confirmação
// da compra, centralizada como no layout.
const orderRoute = createRoute({
  getParentRoute: () => authRoute,
  path: '/orders/$orderId',
  component: lazyRouteComponent(() => import('@/routes/OrderPages'), 'OrderPage'),
})

const routeTree = rootRoute.addChildren([
  homeRoute,
  nftRoute,
  cartRoute,
  loginRoute,
  signupRoute,
  authRoute.addChildren([
    checkoutRoute,
    orderRoute,
    accountRoute.addChildren([accountIndexRoute, profileRoute, walletsRoute, ordersRoute, favoritesRoute]),
  ]),
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
})

/** `true` quando a rota atual exige sessão. */
export function isOnPrivateRoute(): boolean {
  return router.state.matches.some((match) => match.routeId === authRoute.id)
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
