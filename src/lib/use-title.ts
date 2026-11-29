import { useEffect } from 'react'

const SUFFIX = 'Jungle NFT Marketplace'

export function useTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SUFFIX}` : `${SUFFIX} — arte digital colecionável`
  }, [title])
}
