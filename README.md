# Kurio — marketplace de NFTs (solução do desafio frontend)

Esta é a minha solução para o desafio: um marketplace de NFTs em **React + TypeScript**, com TanStack Router, TanStack Query, Axios, Socket.IO, Tailwind CSS, shadcn/ui, MSW, Playwright e Lighthouse. Como não existe backend, simulei tudo (REST, sessão, carteiras, pagamento e tempo real) na camada de rede com o MSW.

- Enunciado original: [`CHALLENGE.md`](./CHALLENGE.md)
- Minhas decisões, os contratos, cache, tempo real, limitações e desvios do Figma: [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- Layout: segui o arquivo do Figma (tipografia, cores, textos e as imagens originais dos NFTs)
- URL pública: https://kurionftmarket.vercel.app (ver [Deploy](#deploy))

## Setup

Requisitos: **Node.js ≥ 22.19** e npm.

```bash
npm ci                              # instala exatamente o lockfile
npx playwright install chromium     # navegador dos testes e do Lighthouse
npm run dev                         # http://localhost:5173, com mocks
```

Não precisa de nenhum serviço externo: tudo roda a partir de um checkout limpo.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Desenvolvimento com mocks (REST + Socket.IO simulados) |
| `npm run build` | Verificação de tipos + build otimizado em `dist/` |
| `npm run preview` | Serve `dist/` com o `vite preview` (porta 4173) |
| `npm run preview:prod` | Serve `dist/` com brotli/gzip e fallback de SPA, como um host de produção |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Testes E2E Playwright (desktop 1440 px e mobile 390 px, Chromium) |
| `npm run test:ui` | Playwright em modo interativo |
| `npm run test:update-snapshots` | Regera as baselines de regressão visual |
| `npm run test:report` | Abre o relatório HTML dos testes |
| `npm run lighthouse` | Auditoria Lighthouse (rode `npm run build` antes) |

## Variáveis de ambiente

Definidas em `.env` (valores de demonstração) e documentadas em `.env.example`.

| Variável | Padrão | Função |
| --- | --- | --- |
| `VITE_ENABLE_MOCKS` | `true` | Ativa a camada de mocks. Com `false`, nenhum código de mock é baixado e a aplicação chama a API real em `VITE_API_BASE_URL` |
| `VITE_MOCK_TOOLS` | `true` | Exibe o painel **Mock Lab** (seleção/reset de cenários) |
| `VITE_API_BASE_URL` | `/api` | Base das chamadas REST (Axios) |
| `VITE_SOCKET_URL` | _(vazio)_ | Origem do Socket.IO; vazio = mesma origem da página |
| `VITE_API_TIMEOUT_MS` | `8000` | Timeout das chamadas REST |

O arquivo `.env.e2e` é usado apenas pelo build dos testes (`--mode e2e`): desliga o Mock Lab e reduz o timeout para 3 s.

## Credenciais fictícias

| Usuário | E-mail | Senha | Dados iniciais |
| --- | --- | --- | --- |
| Ana Souza | `ana@jungle.test` | `Senha@123` | 3 favoritos, carteiras principal e secundária |
| Bruno Lima | `bruno@jungle.test` | `Senha@456` | 1 favorito, só carteira principal |

Cupons: `APE10` (10%), `JUNGLE20` (20%), `EXPIRADO50` (expirado). Qualquer outro código é inválido.
As senhas só aparecem nas fixtures para eu gerar o hash (SHA-256 com salt) no seed; nem o "banco" simulado nem o navegador guardam senha em claro.

## Cenários de simulação

Fiz os mocks manterem um estado único (catálogo, favoritos, carrinho, perfil, carteiras, pedidos), salvo em `localStorage`, então ele sobrevive a refresh.

**Selecionar um cenário (e resetar os dados):**

- pela URL: `/?scenario=<nome>` — grava o cenário, restaura o seed e remove o parâmetro;
- pelo **Mock Lab** (botão no canto inferior esquerdo): _Aplicar e resetar dados_ ou _Aplicar sem resetar_.

**Resetar para o estado conhecido:** `/?scenario=default`, ou _Aplicar e resetar dados_ no Mock Lab.

| Cenário | O que simula |
| --- | --- |
| `default` | Sucesso, latência fixa de 120 ms, pagamento confirmado em 1,5 s |
| `instant` | Sem latência (usado nos testes e na regressão visual) |
| `slow` | Latência fixa de 2,5 s — evidencia os skeletons |
| `variable-latency` | Latência entre 150 ms e 1,8 s, sequência determinística |
| `out-of-order` | Cada resposta é mais rápida que a anterior (respostas fora de ordem) |
| `offline` | Toda chamada REST falha como erro de rede; socket indisponível |
| `catalog-error` | Listagem sempre responde HTTP 500 |
| `transient-error` | Listagem e detalhe falham 2 vezes (503) e depois respondem |
| `empty` | Catálogo responde com sucesso e sem itens |
| `session-expired` | Sessão expira 20 s após o login |
| `favorites-error` | Mutation de favoritos falha (500) — rollback otimista |
| `payment-declined` | Pedido criado e depois recusado |
| `order-timeout` | Pedido é gravado, mas a primeira resposta nunca chega |
| `manual-settlement` | Pedido fica pendente até ser liquidado pelo Mock Lab |
| `price-change` | 1º item do carrinho fica 10% mais caro 2 s após a cotação |
| `sold-out` | 1º item do carrinho esgota 2 s após a cotação |
| `wallet-rejected` | A carteira recusa a conexão simulada |
| `socket-offline` | REST funciona, Socket.IO não conecta |

## Como reproduzir os fluxos de falha

| Fluxo | Passos |
| --- | --- |
| Skeletons / rede lenta | `/?scenario=slow` e navegue por início, detalhe e carrinho |
| Erro 4xx/5xx e nova tentativa | `/?scenario=catalog-error` → erro no catálogo → Mock Lab: aplicar `default` sem resetar → _Tentar novamente_ |
| Falha de conexão | Adicione um item, Mock Lab: aplicar `offline` sem resetar, abra o carrinho |
| Sessão expirada | Entre, Mock Lab → _Expirar sessões agora_, tente salvar o perfil: volta ao login e retorna à tela após autenticar |
| Conflito de cadastro | Cadastre-se com `ana@jungle.test` |
| Cupom inválido/expirado | No carrinho: `XYZ` e `EXPIRADO50` |
| Rollback otimista | `/?scenario=favorites-error`, entre e favorite um NFT |
| Preço muda durante a compra | Entre, adicione um item, chegue à revisão do checkout, Mock Lab → _Subir 10% o preço do 1º item_ (ou use `/?scenario=price-change`) |
| Edição esgota durante a compra | Idem, com _Esgotar o 1º item_ (ou `/?scenario=sold-out`) |
| Pagamento recusado | `/?scenario=payment-declined` e conclua uma compra |
| Timeout após criar o pedido | `/?scenario=order-timeout` e conclua uma compra: após o timeout o cliente reenvia com a mesma chave e recebe o mesmo pedido |
| Queda de conexão com pedido pendente | `/?scenario=manual-settlement`, conclua a compra (fica pendente), Mock Lab → _Derrubar conexão_ e depois _Confirmar_ o pedido; a tela reconcilia ao reconectar |
| Carteira recusa conexão | `/?scenario=wallet-rejected` e tente conectar no checkout |

## Testes

```bash
npm test                 # builda em modo e2e, sobe o preview e roda tudo
npm run test:report      # relatório HTML em playwright-report/
```

- 2 projetos: `desktop` (1440×900) e `mobile` (390×844), ambos Chromium.
- Cada teste parte de um contexto novo (localStorage vazio → seed dos mocks).
- REST passa pelos handlers MSW e os eventos pelo `socket.io-client` real; os testes disparam mudanças pelos endpoints de controle `/api/__mock/*`, nunca tocando no estado da UI.
- Relógio (`page.clock`), latência (cenários) e disparo de eventos são controlados nos cenários sensíveis a tempo.
- Falhas geram **trace**, screenshot e vídeo em `test-results/`.
- Regressão visual: `tests/e2e/visual.spec.ts`, baselines versionadas em `tests/e2e/__screenshots__/` (geradas em Linux/Chromium; em outro SO, regere com `npm run test:update-snapshots`).

| Spec | Cobertura |
| --- | --- |
| `01-catalog` | Busca, filtros combinados (coleção e rede), preço por campos, abas, ordenação (inclusive Z–A), paginação, histórico, carrossel do hero, menu que acompanha a rolagem, rodapé, vazio, fora de ordem, erro 500, rota inexistente |
| `02-detail` | Acesso direto, NFT inexistente, edição indisponível, esgotado, limite de quantidade |
| `03-auth` | Cadastro, conflito, login, expiração (relógio e em chamada), logout, troca de usuário |
| `04-favorites` | Persistência, falha de mutation com rollback e recuperação |
| `05-cart` | Quantidades, remoção, cupom, refresh, preservação ao autenticar |
| `06-purchase` | Compra do catálogo ao recibo, snapshot do recibo, acesso a pedido alheio |
| `07-payment-failures` | Recusa, clique repetido, timeout com idempotência, falha de rede, carteira recusada |
| `08-account` | Perfil (com ENS), avatar, senha, carteiras (formulário na página), erros de validação |
| `09-realtime-checkout` | `nft.updated` no catálogo, detalhe, carrinho e checkout; cotação desatualizada |
| `10-realtime-resilience` | Duplicatas, eventos antigos, desconexão e retomada de pedido pendente |
| `11-accessibility` | Teclado, foco em diálogo/drawer, validação, alt, overflow em 390/768/1440 |
| `12-loading-and-recovery` | Skeletons com shimmer, retries, falha e recuperação, cenário pela URL |
| `13-auth-dialog-and-tabbar` | Login/cadastro em diálogo (desktop); navegação, barra de atalhos e ações fixas dos frames mobile |
| `visual` | Baselines de início, detalhe, carrinho e pagamento |

## Lighthouse

```bash
npm run build && npm run lighthouse
```

Executa 3 medições por página (início e detalhe) e perfil (mobile e desktop) e grava relatórios HTML/JSON e o resumo com medianas em `lighthouse/reports/`. A configuração versionada está em `lighthouse/config.mjs`.

Resultado versionado (mediana de 3 medições — detalhes e ambiente em [`lighthouse/reports/summary.md`](./lighthouse/reports/summary.md)):

| Página | Perfil | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Início | mobile | 92 | 100 | 100 | 100 | 3227 ms | 0 | 138 ms |
| Início | desktop | 100 | 100 | 100 | 100 | 744 ms | 0 | 0 ms |
| Detalhe do NFT | mobile | 94 | 100 | 100 | 100 | 3044 ms | 0 | 106 ms |
| Detalhe do NFT | desktop | 100 | 100 | 100 | 100 | 651 ms | 0 | 0 ms |

Atingi as 16 metas. No `ARCHITECTURE.md` eu explico [o que limita as pontuações em mobile](./ARCHITECTURE.md#performance) e o que fiz para chegar a esses números.

## Deploy

Publiquei na Vercel. Deixei o repositório pronto também para as outras opções aceitas:

- **Vercel**: basta importar o repositório; o `vercel.json` define build, saída, fallback de SPA e cache.
- **Netlify**: build `npm run build`, pasta `dist`; `public/_redirects` cuida do fallback de SPA.
- **Cloudflare Pages**: build `npm run build`, pasta `dist` (fallback de SPA automático).

Os mocks e o tempo real funcionam no ambiente publicado porque rodam no navegador (service worker `mockServiceWorker.js` + interceptação de WebSocket); o host só precisa servir arquivos estáticos em HTTPS.
