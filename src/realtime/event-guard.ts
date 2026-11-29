import type { RealtimeEvent } from '@/contracts'

/**
 * Filtro de eventos em tempo real.
 * - Duplicatas: ids já vistos são descartados.
 * - Eventos antigos: versão menor ou igual à última conhecida do recurso é descartada.
 */
export function createEventGuard(limit = 500) {
  const seen = new Set<string>()
  const versions = new Map<string, number>()

  return {
    /** `knownVersion`: versão do recurso já presente no cache REST, se houver. */
    accept(event: RealtimeEvent, knownVersion = 0): boolean {
      if (seen.has(event.id)) return false
      seen.add(event.id)
      if (seen.size > limit) seen.delete(seen.values().next().value as string)

      const key = `${event.resource.type}:${event.resource.id}`
      const current = Math.max(versions.get(key) ?? 0, knownVersion)
      if (event.version <= current) return false
      versions.set(key, event.version)
      return true
    },
    reset(): void {
      seen.clear()
      versions.clear()
    },
  }
}
