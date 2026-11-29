import { useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    () => window.matchMedia(query).matches,
  )
}

/** Abaixo de 768 px vale o layout dos frames mobile do Figma. */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 767.98px)')
}
