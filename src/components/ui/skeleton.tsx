import { cn } from "@/lib/utils"

/**
 * Skeleton com shimmer (ver `.skeleton` em styles.css). O efeito é desligado
 * automaticamente com `prefers-reduced-motion: reduce`.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("skeleton", className)}
      {...props}
    />
  )
}

export { Skeleton }
