import { Outlet, useRouterState } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { env } from '@/env'
import { useAnnouncement } from '@/lib/announcer'
import { useIsMobile } from '@/lib/use-is-mobile'
import { cn } from '@/lib/utils'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileTabBar, useHasTabBar } from './MobileTabBar'

// Toasts só são necessários após alguma interação: ficam fora do bundle inicial.
const Toaster = lazy(() => import('@/components/ui/sonner').then((module) => ({ default: module.Toaster })))
// Com os mocks desligados, nada de `src/mocks` entra no bundle nem é baixado.
const MockLabButton =
  env.enableMocks && env.mockTools ? lazy(() => import('@/mocks/MockLabButton').then((module) => ({ default: module.MockLabButton }))) : null

export function RootLayout() {
  const announcement = useAnnouncement()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const mainRef = useRef<HTMLElement>(null)
  // Mobile segue os frames: sem cabeçalho global; cada tela tem a própria barra e,
  // quando o layout prevê, a barra inferior de atalhos.
  const isMobile = useIsMobile()
  const hasTabBar = useHasTabBar()
  const showTabBar = isMobile && hasTabBar
  const firstRender = useRef(true)

  // Ao trocar de página, o foco vai para o conteúdo (leitores de tela e teclado).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className={cn('flex min-h-dvh flex-col', showTabBar && 'pb-16')}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Pular para o conteúdo
      </a>
      {isMobile ? null : <Header />}
      <main id="conteudo" ref={mainRef} tabIndex={-1} className="mx-auto min-h-dvh w-full max-w-[1200px] flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 xl:px-0">
        <Outlet />
      </main>
      <Footer />
      {showTabBar ? <MobileTabBar /> : null}
      <div aria-live="polite" role="status" className="sr-only" data-testid="live-region">
        {announcement}
      </div>
      <Suspense fallback={null}>
        {/* No mobile os toasts ficam abaixo da barra superior, sem cobrir voltar/favoritar. */}
        <Toaster position="top-center" closeButton mobileOffset={{ top: 76 }} />
      </Suspense>
      {MockLabButton ? (
        <Suspense fallback={null}>
          <MockLabButton raised={isMobile} />
        </Suspense>
      ) : null}
    </div>
  )
}
