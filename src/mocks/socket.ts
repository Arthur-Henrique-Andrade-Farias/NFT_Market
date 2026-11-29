import { toSocketIo } from '@mswjs/socket.io-binding'
import { ws } from 'msw'
import { SOCKET_EVENTS, type RealtimeEvent } from '@/contracts'
import { env } from '@/env'
import { db, getScenario, onEvent } from './db'
import { settleDueOrders } from './domain'

/**
 * Servidor Socket.IO simulado com MSW (`ws.link`) + `@mswjs/socket.io-binding`.
 *
 * O binding fala o protocolo Engine.IO/Socket.IO sobre WebSocket, então o
 * `socket.io-client` real conecta, recebe e emite eventos como em produção.
 * Limitações: apenas o transporte `websocket` (sem long-polling), namespace
 * `/` e sem salas — o direcionamento por usuário é feito aqui, à mão.
 */
type Io = ReturnType<typeof toSocketIo>
interface Client {
  io: Io
  close: () => void
  userId: string | null
  ping: ReturnType<typeof setInterval>
}

const clients = new Map<string, Client>()
const origin = (env.socketUrl || window.location.origin).replace(/^http/, 'ws')
// O MSW remove o prefixo `/socket.io/` da URL do cliente antes de casar o link.
const socketLink = ws.link(origin)

function deliver(event: RealtimeEvent): void {
  for (const client of clients.values()) {
    // `order.updated` só vai para sockets vinculados ao dono do pedido.
    if (event.type === 'order.updated' && client.userId !== event.data.userId) continue
    client.io.client.emit(event.type, event)
  }
}

export function dropSocketClients(): void {
  for (const client of clients.values()) client.close()
}

let started = false

export function startSocketServer() {
  if (!started) {
    started = true
    onEvent(deliver)
    // Liquidação dos pedidos pendentes cujo prazo venceu.
    setInterval(settleDueOrders, 500)
  }
  return [
    socketLink.addEventListener('connection', (connection) => {
      if (getScenario().socketOffline) {
        connection.client.close()
        return
      }
      const io = toSocketIo(connection)
      const id = connection.client.id
      const client: Client = {
        io,
        userId: null,
        close: () => connection.client.close(),
        // Engine.IO: o servidor envia ping ("2") para manter a conexão viva.
        ping: setInterval(() => connection.client.send('2'), 20_000),
      }
      clients.set(id, client)

      io.client.on(SOCKET_EVENTS.bind, (_event, payload: { token?: string }) => {
        const session = payload?.token ? db().sessions[payload.token] : undefined
        client.userId = session && session.expiresAt > Date.now() ? session.userId : null
        io.client.emit(SOCKET_EVENTS.bound, { userId: client.userId })
      })
      io.client.on(SOCKET_EVENTS.unbind, () => {
        client.userId = null
        io.client.emit(SOCKET_EVENTS.bound, { userId: null })
      })

      connection.client.addEventListener('close', () => {
        clearInterval(client.ping)
        clients.delete(id)
      })
    }),
  ]
}
