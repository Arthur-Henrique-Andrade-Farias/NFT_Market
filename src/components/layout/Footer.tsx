import { BadgeCheck, Headset, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useConnectionStatus } from '@/realtime/socket'

const FEATURES = [
  { icon: BadgeCheck, title: 'Autenticidade verificada', text: 'Cada edição é numerada e rastreável na simulação.' },
  { icon: ShieldCheck, title: 'Compra revisada', text: 'Preço, estoque e taxas são revalidados antes de confirmar.' },
  { icon: Headset, title: 'Atualização em tempo real', text: 'Mudanças de preço e de pedido chegam na hora.' },
]

// Páginas fora do escopo da entrega: listadas como texto, sem links que aparentem funcionar.
const COLUMNS = [
  { title: 'Marketplace', items: ['Coleções', 'Criadores', 'Ranking', 'Atividade'] },
  { title: 'Conta', items: ['Ofertas', 'Downloads', 'Notificações'] },
  { title: 'Ajuda', items: ['Central de suporte', 'Termos de uso', 'Privacidade'] },
]

const STATUS_LABEL = { connecting: 'conectando…', connected: 'conectado', disconnected: 'desconectado — reconectando' } as const

export function Footer() {
  const status = useConnectionStatus()
  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-xl bg-card">
          <div className="grid gap-6 p-6 md:grid-cols-[1fr_1fr_1fr_1.3fr]">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex flex-col gap-2">
                <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground">
                  <feature.icon aria-hidden="true" className="size-5" />
                </span>
                <h2 className="font-sans text-sm font-semibold tracking-normal">{feature.title}</h2>
                <p className="text-sm text-muted-foreground">{feature.text}</p>
              </div>
            ))}
            <form className="flex flex-col gap-2 md:border-l md:pl-6" aria-labelledby="newsletter-title" onSubmit={(event) => event.preventDefault()}>
              <h2 id="newsletter-title" className="text-base">Novidades da selva</h2>
              <div className="flex gap-2">
                <Input type="email" placeholder="seu@email.com" aria-label="Endereço para a newsletter (indisponível)" disabled />
                <Button type="submit" disabled>
                  Assinar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Newsletter indisponível nesta demonstração.</p>
            </form>
          </div>
          <div className="grid gap-6 bg-band/60 px-6 py-6 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="font-sans text-sm font-semibold tracking-normal">{column.title}</h2>
                <ul className="mt-2 grid gap-1 text-sm text-muted-foreground" aria-label={`${column.title} (indisponível nesta demonstração)`}>
                  {column.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
          <p>Jungle NFT Marketplace — demonstração com dados, carteiras e pagamentos simulados.</p>
          <p data-testid="realtime-status" data-status={status}>
            <span aria-hidden="true">{status === 'connected' ? '●' : '○'} </span>
            Tempo real: {STATUS_LABEL[status]}
          </p>
        </div>
      </div>
    </footer>
  )
}
