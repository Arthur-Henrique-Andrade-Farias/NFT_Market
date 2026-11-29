/**
 * Substituto mínimo de `tldts`, usado apenas no bundle dos mocks.
 *
 * O MSW depende de `tough-cookie`, que importa `getDomain` de `tldts` — e com
 * ele a lista pública de sufixos inteira (~45 kB gzip) — só para validar o
 * domínio de cookies de respostas simuladas. Esta aplicação não usa cookies
 * (a sessão é um token Bearer), então basta a regra "dois últimos rótulos".
 * O alias fica em `vite.config.ts`.
 */
export function getDomain(hostname: string): string | null {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (!host || host.includes(':') || /^\d+(\.\d+){3}$/.test(host)) return null
  const labels = host.split('.')
  return labels.length < 2 ? null : labels.slice(-2).join('.')
}
