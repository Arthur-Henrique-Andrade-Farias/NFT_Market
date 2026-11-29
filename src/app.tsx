import '@fontsource-variable/roboto-mono/wght.css'
import './styles.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { bootstrapSession, installSessionExpiryHandler } from '@/auth/session'
import { queryClient } from '@/lib/query-client'
import { RealtimeProvider } from '@/realtime/RealtimeProvider'
import { isOnPrivateRoute, router } from '@/router'

export async function startApp() {
  await bootstrapSession()

  installSessionExpiryHandler(() => {
    // Em tela privada, vai ao login guardando o destino; em tela pública, só avisa.
    if (isOnPrivateRoute()) {
      void router.navigate({ to: '/login', search: { redirect: router.state.location.href, reason: 'expired' } })
    }
  })

  createRoot(document.getElementById('root') as HTMLElement).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RealtimeProvider>
          <RouterProvider router={router} />
        </RealtimeProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}
