/**
 * Configuração versionada da auditoria Lighthouse.
 * - mobile: perfil padrão do Lighthouse (Moto G Power emulado, 4x CPU, Slow 4G simulado).
 * - desktop: preset oficial `desktop` (1350x940, sem throttling de CPU, rede cabeada simulada).
 * Nenhuma simplificação é aplicada à aplicação: é o build de produção com os mocks ativos.
 */
import desktopConfig from 'lighthouse/core/config/desktop-config.js'

export const RUNS = 3
export const PORT = 4175

export const PAGES = [
  { id: 'inicio', label: 'Início', path: '/' },
  { id: 'detalhe', label: 'Detalhe do NFT', path: '/nft/ape-03' },
]

export const TARGETS = { performance: 90, accessibility: 95, 'best-practices': 95, seo: 90 }

const onlyCategories = Object.keys(TARGETS)

export const PROFILES = {
  mobile: { extends: 'lighthouse:default', settings: { onlyCategories, locale: 'pt' } },
  desktop: { ...desktopConfig, settings: { ...desktopConfig.settings, onlyCategories, locale: 'pt' } },
}
