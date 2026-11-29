import { Outlet, useRouterState } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { env } from '@/env'
import { useAnnouncement } from '@/lib/announcer'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileTabBar } from './MobileTabBar'

// Toasts só são necessários após alguma interação: ficam fora do bundle inicial.
const Toaster = lazy(() => import('@/components/ui/sonner').then((module) => ({ default: module.Toaster })))
const MockLab = env.enableMocks && env.mockTools ? lazy(() => import('@/mocks/MockLab')) : null

export function RootLayout() {
  const announcement = useAnnouncement()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const mainRef = useRef<HTMLElement>(null)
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
    <div className="flex min-h-dvh flex-col pb-14 md:pb-0">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Pular para o conteúdo
      </a>
      <Header />
      <main id="conteudo" ref={mainRef} tabIndex={-1} className="mx-auto min-h-dvh w-full max-w-[1200px] flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 xl:px-0">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
      <div aria-live="polite" role="status" className="sr-only" data-testid="live-region">
        {announcement}
      </div>
      <Suspense fallback={null}>
        <Toaster position="top-center" closeButton />
      </Suspense>
      {MockLab ? (
        <Suspense fallback={null}>
          <MockLab />
        </Suspense>
      ) : null}
    </div>
  )
}
