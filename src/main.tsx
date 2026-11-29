import { env } from '@/env'
import { setNetworkGate } from '@/lib/http'
import { startApp } from './app'

/**
 * Ponto de entrada.
 *
 * A aplicação faz parte do bundle inicial e a camada de mocks é baixada em
 * paralelo. A casca (cabeçalho, hero, skeletons) renderiza sem esperar os
 * mocks; já as chamadas REST e o socket ficam atrás do "portão de rede" e só
 * saem quando os mocks estão prontos — nada escapa da simulação.
 *
 * Com VITE_ENABLE_MOCKS=false nenhum código de mock é baixado.
 */
if (env.enableMocks) {
  setNetworkGate(import('@/mocks/browser').then((module) => module.startMocks()))
}

void startApp()
