type Options = { description?: string }
type Level = 'success' | 'error' | 'warning' | 'info'

/**
 * Toasts (sonner) carregados sob demanda: a biblioteca só é baixada quando a
 * primeira notificação acontece, fora do bundle inicial. O componente
 * `<Toaster>` (também lazy) exibe as mensagens.
 */
function show(level: Level, message: string, options?: Options): void {
  void import('sonner').then(({ toast }) => toast[level](message, options))
}

export const toast = {
  success: (message: string, options?: Options) => show('success', message, options),
  error: (message: string, options?: Options) => show('error', message, options),
  warning: (message: string, options?: Options) => show('warning', message, options),
  info: (message: string, options?: Options) => show('info', message, options),
}
