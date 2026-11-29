import { env } from '@/env'
import { setNetworkGate } from '@/lib/http'

/**
 * Ponto de entrada — ordem de carregamento pensada para o primeiro render:
 *
 * 1. baixa e avalia a aplicação; a casca (cabeçalho, hero, skeletons) pinta
 *    sem depender de nenhuma chamada de rede;
 * 2. depois do primeiro paint, baixa e inicia a camada de mocks;
 * 3. chamadas REST e o socket ficam atrás do "portão de rede" e só saem
 *    quando os mocks estão prontos — nada escapa da simulação.
 *
 * Em conexões lentas a banda é compartilhada, então baixar os mocks depois
 * (em vez de junto) não atrasa os dados e antecipa o primeiro conteúdo.
 * Exceção: havendo sessão a restaurar, o primeiro render depende da API e os
 * mocks iniciam imediatamente.
 * Com VITE_ENABLE_MOCKS=false nenhum código de mock é baixado.
 */
let openGate: () => void = () => {}
if (env.enableMocks) {
  setNetworkGate(new Promise<void>((resolve) => (openGate = resolve)))
}

const startMocks = () => void import('@/mocks/browser').then((module) => module.startMocks()).then(openGate)
const afterNextPaint = (callback: () => void) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(callback, 0)))

void import('./app').then(async ({ startApp, needsSessionBeforeRender }) => {
  if (!env.enableMocks) {
    await startApp()
  } else if (needsSessionBeforeRender()) {
    startMocks()
    await startApp()
  } else {
    // Visitante: o render não espera a rede; os mocks começam após o paint.
    await startApp()
    afterNextPaint(startMocks)
  }
})
