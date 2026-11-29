import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * Com os mocks ativos, as chamadas de dados só saem depois de a camada de mocks
 * iniciar. Este plugin adiciona um `modulepreload` do chunk dos mocks ao HTML,
 * para o navegador baixá-lo em paralelo com o bundle principal em vez de só
 * descobri-lo depois de executar a aplicação.
 */
function preloadMocks(enabled: boolean): Plugin {
  return {
    name: 'preload-mocks',
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        if (!enabled || !context.bundle) return []
        const chunk = Object.values(context.bundle).find((item) => item.type === 'chunk' && item.facadeModuleId?.endsWith('/src/mocks/browser.ts'))
        if (!chunk) return []
        return [{ tag: 'link', attrs: { rel: 'modulepreload', href: `/${chunk.fileName}` }, injectTo: 'head' }]
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    plugins: [react(), tailwindcss(), preloadMocks(env.VITE_ENABLE_MOCKS === 'true')],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        // Tira a lista pública de sufixos do bundle dos mocks (ver o arquivo do shim).
        tldts: fileURLToPath(new URL('./src/mocks/shims/tldts.ts', import.meta.url)),
      },
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
    build: { target: 'es2022', sourcemap: false },
  }
})
