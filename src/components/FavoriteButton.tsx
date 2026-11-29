import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { useAuth } from '@/auth/session-store'
import { Button } from '@/components/ui/button'
import { useFavorites, useToggleFavorite } from '@/features/catalog'
import { cn } from '@/lib/utils'

export function FavoriteButton({ nftId, name, className, withLabel = false }: { nftId: string; name: string; className?: string; withLabel?: boolean }) {
  const { status } = useAuth()
  const favorites = useFavorites()
  const toggle = useToggleFavorite()
  const navigate = useNavigate()
  const href = useRouterState({ select: (state) => state.location.href })
  const active = favorites.data?.ids.includes(nftId) ?? false

  const onClick = () => {
    if (status !== 'authenticated') {
      void navigate({ to: '/login', search: { redirect: href } })
      return
    }
    toggle.mutate({ nftId, favorite: !active, name })
  }

  return (
    <Button
      type="button"
      variant={withLabel ? 'outline' : 'secondary'}
      size={withLabel ? 'default' : 'icon-sm'}
      aria-pressed={active}
      aria-label={active ? `Remover ${name} dos favoritos` : `Adicionar ${name} aos favoritos`}
      onClick={onClick}
      className={cn(!withLabel && 'rounded-full bg-background/85 text-foreground backdrop-blur hover:bg-background', className)}
    >
      <Heart aria-hidden="true" className={cn(withLabel && 'text-highlight', active && 'fill-primary text-highlight')} />
      {withLabel ? <span aria-hidden="true">{active ? 'Favoritado' : 'Favoritar'}</span> : null}
    </Button>
  )
}
