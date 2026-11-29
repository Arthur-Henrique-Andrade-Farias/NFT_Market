import { useEffect } from 'react'

const SUFFIX = 'Kurio'

export function useTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SUFFIX}` : `${SUFFIX} — marketplace de NFTs`
  }, [title])
}
