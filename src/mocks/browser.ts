import { setupWorker } from 'msw/browser'
import { initDb } from './db'
import { accountHandlers } from './handlers/account'
import { adminHandlers } from './handlers/admin'
import { authHandlers } from './handlers/auth'
import { cartHandlers } from './handlers/cart'
import { catalogHandlers } from './handlers/catalog'
import { orderHandlers } from './handlers/orders'
import { startSocketServer } from './socket'

/** Inicia a camada de mocks: REST (Service Worker) + Socket.IO (WebSocket). */
export async function startMocks(): Promise<void> {
  await initDb()
  const worker = setupWorker(
    ...adminHandlers,
    ...authHandlers,
    ...catalogHandlers,
    ...cartHandlers,
    ...orderHandlers,
    ...accountHandlers,
    ...startSocketServer(),
  )
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  })
}
