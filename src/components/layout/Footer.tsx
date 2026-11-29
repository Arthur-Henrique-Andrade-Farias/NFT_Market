import { useConnectionStatus } from '@/realtime/socket'

const FEATURES = [
  { letter: 'W', title: 'Segurança da carteira', text: 'Proteja sua carteira e colecione arte digital verificada com confiança.' },
  { letter: 'C', title: 'Criadores em destaque', text: 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.' },
  { letter: 'D', title: 'Alertas de lançamentos', text: 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.' },
]

// Páginas fora do escopo da entrega: listadas como texto, sem links que aparentem funcionar.
const COLUMNS = [
  { title: 'Meu perfil', items: ['Meu perfil', 'Minha coleção', 'Atividade', 'Estúdio do criador', 'Lista de interesse'] },
  { title: 'Central de ajuda', items: ['Central de ajuda', 'Como comprar NFTs', 'Carteira e segurança', 'Política do mercado', 'Denunciar item'] },
  { title: 'Coleções', items: ['Arte digital', 'Fotografia', 'Música', 'Arte 3D', 'Utilidade'] },
]

// Glifos simples no lugar dos logotipos das redes (decorativos; os links estão fora do escopo).
const SOCIAL = ['f', '◎', '𝕏', 'in', '▶']
const STATUS_LABEL = { connecting: 'conectando…', connected: 'conectado', disconnected: 'desconectado — reconectando' } as const

export function Footer() {
  const status = useConnectionStatus()
  return (
    <footer className="mt-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 xl:px-0">
        <div className="bg-card">
          <div className="grid gap-8 px-6 py-8 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.25fr] lg:gap-0 lg:px-12">
            {FEATURES.map((feature, index) => (
              <div key={feature.title} className={`flex min-w-0 flex-col gap-3 lg:pr-6 ${index > 0 ? 'lg:border-l lg:border-primary/60 lg:pl-4' : ''}`}>
                <span aria-hidden="true" className="grid size-[74px] place-items-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
                  {feature.letter}
                </span>
                <h2 className="text-base">{feature.title}</h2>
                <p className="max-w-56 text-[15px] leading-relaxed text-muted-foreground">{feature.text}</p>
              </div>
            ))}
            <form className="flex min-w-0 flex-col gap-4 lg:border-l lg:border-primary/60 lg:pl-4" aria-labelledby="newsletter-title" onSubmit={(event) => event.preventDefault()}>
              <h2 id="newsletter-title" className="text-base leading-tight">
                Antecipe-se ao próximo lançamento
              </h2>
              <div className="flex">
                <input
                  type="email"
                  placeholder="digite seu e-mail..."
                  aria-label="Endereço para a newsletter (indisponível)"
                  disabled
                  className="h-10 min-w-0 flex-1 rounded-l-[5px] bg-band px-3 text-[15px] placeholder:text-subtle disabled:cursor-not-allowed"
                />
                <button type="submit" disabled className="h-10 rounded-r-[5px] bg-primary px-4 text-lg font-bold text-primary-foreground disabled:cursor-not-allowed">
                  Enviar
                </button>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Receba lançamentos selecionados, histórias de criadores e novidades do mercado. <span className="text-subtle">(Indisponível nesta demonstração.)</span>
              </p>
            </form>
          </div>

          <div className="grid gap-4 bg-band px-6 py-8 text-[15px] sm:grid-cols-2 md:grid-cols-4 md:px-8">
            <p className="text-sm font-bold tracking-[0.12em]">KURIO</p>
            <p>Feito para colecionadores, criadores e cultura</p>
            <p>contato@email.com</p>
            <p>+55 11 4002 8922</p>
          </div>

          <div className="grid gap-8 px-6 py-8 sm:grid-cols-2 md:grid-cols-4 md:px-8">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="text-lg">{column.title}</h2>
                <ul className="mt-3 grid gap-3 text-[15px]" aria-label={`${column.title} (indisponível nesta demonstração)`}>
                  {column.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <h2 className="text-lg">Redes sociais</h2>
              <ul className="mt-3 flex gap-2" aria-label="Redes sociais (indisponível nesta demonstração)">
                {SOCIAL.map((glyph) => (
                  <li key={glyph} aria-hidden="true" className="grid size-8 place-items-center rounded-[5px] border border-primary text-sm font-bold text-highlight">
                    {glyph}
                  </li>
                ))}
              </ul>
              <h2 className="mt-6 text-lg">Carteiras compatíveis</h2>
              <p className="mt-3 inline-block rounded-[5px] border border-primary/60 bg-band px-2 py-1 text-[9px] font-bold tracking-wide text-highlight uppercase">
                MetaMask · WalletConnect · Coinbase
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 py-5 text-sm">
          <p>© 2026 Kurio. Propriedade digital para todos.</p>
          <p className="text-xs text-muted-foreground">
            Demonstração com dados, carteiras e pagamentos simulados ·{' '}
            <span data-testid="realtime-status" data-status={status}>
              <span aria-hidden="true">{status === 'connected' ? '●' : '○'} </span>
              Tempo real: {STATUS_LABEL[status]}
            </span>
          </p>
        </div>
      </div>
    </footer>
  )
}
