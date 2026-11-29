/**
 * Rolagem até o catálogo ("Mercado") sem alterar a URL.
 *
 * Quem pede a rolagem chama `requestCatalogScroll()`. Se o catálogo já está na
 * tela, ele rola na hora; se a pessoa vem de outra página, o pedido fica
 * guardado e é atendido assim que o catálogo é montado.
 */
let pending = false
const listeners = new Set<() => void>()

export function requestCatalogScroll(): void {
  pending = true
  listeners.forEach((listener) => listener())
}

/**
 * Para links "Mercado"/"Explorar": se a pessoa já está na Início, só rola
 * (sem navegar, para não perder busca e filtros); vinda de outra página, o link
 * navega normalmente e a rolagem acontece quando o catálogo aparecer.
 */
export function goToCatalog(event: { preventDefault: () => void }): void {
  if (window.location.pathname === '/') event.preventDefault()
  requestCatalogScroll()
}

/** Usado pelo catálogo: executa `scroll` sempre que houver um pedido pendente. */
export function onCatalogScrollRequest(scroll: () => void): () => void {
  const run = () => {
    if (!pending) return
    pending = false
    // Espera o frame seguinte: a navegação pode ter acabado de trocar o conteúdo.
    requestAnimationFrame(scroll)
  }
  listeners.add(run)
  run()
  return () => listeners.delete(run)
}

export function scrollToCatalog(): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('catalogo')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}

/** `true` quando o catálogo já chegou ao topo da área visível (abaixo do cabeçalho). */
export function isCatalogInView(): boolean {
  const section = document.getElementById('catalogo')
  return section ? section.getBoundingClientRect().top <= 160 : false
}
