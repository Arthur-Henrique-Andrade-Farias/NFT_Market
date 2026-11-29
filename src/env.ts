/** Configuração por variáveis de ambiente (ver `.env.example`). */
export const env = {
  enableMocks: import.meta.env.VITE_ENABLE_MOCKS === 'true',
  mockTools: import.meta.env.VITE_MOCK_TOOLS === 'true',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api',
  socketUrl: (import.meta.env.VITE_SOCKET_URL as string | undefined) || '',
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 8000,
}
