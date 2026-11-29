import { useSyncExternalStore } from 'react'
import type { Socket } from 'socket.io-client'
import { env } from '@/env'
import { whenNetworkReady } from '@/lib/http'

/**
 * Cliente Socket.IO real, importado sob demanda.
 *
 * - Transporte fixo em `websocket`: é o único que a camada de mocks intercepta
 *   (MSW não simula o long-polling do Engine.IO).
 * - O import dinâmico tira ~30 kB do caminho crítico e garante que o
 *   `socket.io-client` só seja avaliado depois de o MSW substituir o
 *   `WebSocket` global (a biblioteca guarda essa referência ao ser importada).
 */
export async function createSocket(): Promise<Socket> {
  // Só conecta quando a camada de rede estiver pronta (ver `setNetworkGate`).
  await whenNetworkReady()
  const { io } = await import('socket.io-client')
  return io(env.socketUrl || window.location.origin, {
    path: '/socket.io/',
    transports: ['websocket'],
    autoConnect: false,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  })
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected'

let status: ConnectionStatus = 'connecting'
const listeners = new Set<() => void>()

export function setConnectionStatus(next: ConnectionStatus): void {
  if (status === next) return
  status = next
  listeners.forEach((listener) => listener())
}

export function useConnectionStatus(): ConnectionStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => status,
  )
}
