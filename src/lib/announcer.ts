import { useSyncExternalStore } from 'react'

/** Mensagens para a região `aria-live` global (feedback acessível de mutations e eventos). */
let message = ''
const listeners = new Set<() => void>()

export function announce(text: string): void {
  // Alterna um espaço final para que mensagens repetidas sejam lidas de novo.
  message = message === text ? `${text} ` : text
  listeners.forEach((listener) => listener())
}

export function useAnnouncement(): string {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => message,
  )
}
