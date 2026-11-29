# Arquitetura

Aqui eu explico como organizei a solução: os contratos, as políticas de sessão, carrinho, cache e tempo real, e também as limitações, as decisões de UX e os pontos em que me afastei do Figma, com o motivo de cada um.

## Visão geral

```
src/
  contracts/     Schemas zod + tipos: a fonte única dos contratos REST e dos eventos
  lib/           http (Axios), api-error, query-client (cache), eth (aritmética), utilitários
  api/           Uma função por operação REST; valida a resposta contra o contrato
  auth/          Estado de sessão e ações (login, cadastro, logout, expiração)
  features/      Hooks de TanStack Query por domínio (catálogo, carrinho, checkout, pedidos, conta)
  realtime/      Cliente Socket.IO, filtro de eventos e reconciliação com o cache
  routes/        Telas
  components/    UI compartilhada; components/ui são os componentes shadcn/ui adaptados
  mocks/         MSW: handlers REST, servidor Socket.IO, "banco", fixtures, cenários, Mock Lab
tests/           Playwright (e2e + regressão visual)
scripts/         Servidor estático e auditoria Lighthouse
lighthouse/      Configuração e relatórios da auditoria
```

Fluxo de dados, sempre no mesmo sentido:

```
tela → hook (TanStack Query) → api/ → Axios → [rede] → handler MSW → "banco" dos mocks
                                                  ↑
socket.io-client ← [WebSocket] ← servidor Socket.IO simulado (MSW) ← eventos do "banco"
```

Uma regra que segui do começo ao fim: componentes, hooks e o cliente Axios não têm respostas fictícias nem caminhos alternativos de negócio. Com `VITE_ENABLE_MOCKS=false` o mesmo código fala com uma API real e nenhum arquivo de `src/mocks` é baixado.

### Onde cada tecnologia obrigatória participa

| Tecnologia | Uso |
| --- | --- |
| TanStack Router | Rotas, parâmetros de busca validados (catálogo e edição na URL), proteção de fluxos privados (`beforeLoad`), prefetch de dados no `loader` |
| TanStack Query | Todas as consultas e mutations, cache por usuário/parâmetros, atualização otimista, invalidação |
| Axios | Único cliente HTTP (`src/lib/http.ts`): token, id do carrinho, timeout, normalização de erros |
| Socket.IO | `socket.io-client` real para `nft.updated` e `order.updated` |
| Tailwind CSS | Estilização (v4, tokens em `src/styles.css`) |
| shadcn/ui | Button, Input, Label, Dialog, Sheet, Select, Slider, Checkbox, RadioGroup, Badge, Skeleton, Textarea, Sonner — gerados pela CLI e adaptados à identidade visual |
| MSW | REST (service worker) e Socket.IO (`ws.link` + `@mswjs/socket.io-binding`) |
| Playwright | E2E e regressão visual |
| Lighthouse | Auditoria de performance e qualidade |

## Contratos tipados

Defini cada recurso em `src/contracts` com zod e deixei os tipos TypeScript serem inferidos dos schemas. Uso o mesmo contrato em três lugares:

1. **transporte** — `src/api` valida toda resposta com `parseResponse(schema, data)`; divergência vira `ApiError('INVALID_RESPONSE')`, nunca `any`;
2. **estado e interface** — hooks e componentes consomem os tipos inferidos; formulários usam os mesmos schemas de entrada para validar;
3. **mocks** — os handlers validam o corpo das requisições com os mesmos schemas e produzem respostas tipadas.

### Valores em ETH

Os valores trafegam como **strings decimais** (`"0.89"`), até 18 casas. Para não perder precisão, faço todo cálculo em wei com `BigInt` (`src/lib/eth.ts`): soma, multiplicação por quantidade inteira e desconto em basis points. Nenhum valor passa por `number`, e a exibição (`formatEth`) mostra todas as casas significativas, sem arredondar.

### Erros

Envelope único: `{ "error": { "code", "message", "fields?", "details?" } }`.

| HTTP | `code` | Situação |
| --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | Login incorreto |
| 401 | `UNAUTHENTICATED` | Recurso privado sem token |
| 401 | `SESSION_EXPIRED` | Token inexistente ou vencido |
| 403 | `FORBIDDEN` | Recurso de outro usuário (pedido, carteira) |
| 403 | `WALLET_REJECTED` | Conexão recusada na carteira simulada |
| 404 | `NOT_FOUND` | NFT, edição, item, pedido ou carteira inexistente |
| 409 | `EMAIL_TAKEN`, `USERNAME_TAKEN`, `WALLET_CONFLICT` | Conflito de cadastro (com `fields`) |
| 409 | `STOCK_CONFLICT` | Disponibilidade insuficiente (`details.maxQuantity` ou `details.quote`) |
| 409 | `QUOTE_STALE` | Cotação enviada não é mais a atual (`details.quote` traz a nova) |
| 409 | `IDEMPOTENCY_CONFLICT` | Mesma chave com conteúdo diferente |
| 409 | `ORDER_PENDING` | Já existe pedido em processamento (`details.orderId`) |
| 409 | `CART_EMPTY`, `WALLET_NOT_CONNECTED` | Pré-condições do pedido |
| 422 | `VALIDATION_ERROR` | Campos inválidos (`fields` por campo) |
| 422 | `COUPON_INVALID`, `COUPON_EXPIRED` | Cupom |
| 5xx | `TRANSIENT_FAILURE` | Falha transitória |

No cliente, tudo vira `ApiError` (`src/lib/api-error.ts`), que também cobre `NETWORK_ERROR`, `TIMEOUT` e `CANCELED`.

### Endpoints REST

Base: `VITE_API_BASE_URL` (`/api`). Cabeçalhos: `Authorization: Bearer <token>` quando há sessão; `X-Cart-Id` com o id do carrinho de visitante.

| Recurso | Operação | Observações |
| --- | --- | --- |
| Sessão | `POST /auth/signup` | Corpo: nome, e-mail, senha, `guestCartId`. 201 → `Session` |
| | `POST /auth/login` | Corpo: e-mail, senha, `guestCartId`. Une o carrinho do visitante ao do usuário |
| | `GET /auth/session` | Recupera a sessão do token |
| | `POST /auth/logout` | 204 |
| NFTs | `GET /nfts` | `q`, `tab` (`all`/`new`/`trending`), `collection` e `network` (listas separadas por vírgula), `minPrice`, `maxPrice`, `available`, `featured`, `sort`, `page`, `pageSize`. Resposta: itens, paginação, **eco da consulta aplicada** e facetas |
| | `GET /nfts/:id` | Detalhe com galeria, atributos e edições |
| Favoritos | `GET /favorites`, `PUT /favorites/:nftId`, `DELETE /favorites/:nftId` | Sempre devolvem `{ ids, items }` |
| Carrinho | `GET /cart` | Itens precificados, cupom, resumo e pendências |
| | `POST /cart/items`, `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId` | `itemId` = `nftId:editionId`. Devolvem o carrinho recalculado |
| | `PUT /cart/coupon`, `DELETE /cart/coupon` | Aplicar/remover cupom |
| Cotação | `POST /quotes` | Corpo: `network`. Valida cupom e disponibilidade; devolve descontos, taxa, total e `fingerprint` |
| Pedidos | `POST /orders` | Cabeçalho **`Idempotency-Key`** obrigatório. Corpo: `quoteFingerprint`, `network`, `walletId`, `walletProvider`, `collector` |
| | `GET /orders`, `GET /orders/:id` | Estado e recibo |
| Perfil | `PUT /profile`, `PUT /profile/avatar`, `PUT /profile/password` | Dados, avatar (data URL até 512 KB) e senha |
| Carteiras | `GET /wallets`, `POST /wallets`, `PUT /wallets/:id` | Uma principal e uma secundária por usuário |
| | `PUT /wallets/:id/connection`, `DELETE /wallets/:id/connection` | Simulação de conexão, recusa e desconexão |

Os endpoints `/api/__mock/*` são de controle da simulação (Mock Lab e testes), não fazem parte do produto.

### Eventos Socket.IO

Envelope comum — identidade estável, recurso afetado e versão:

```ts
{ id: string, type: 'nft.updated' | 'order.updated',
  resource: { type: 'nft' | 'order', id: string },
  version: number, occurredAt: string, data: {...} }
```

| Evento | `data` | Destino |
| --- | --- | --- |
| `nft.updated` | `name`, `priceFromEth`, `compareAtPriceEth`, `available`, `editions[]` | Todos os sockets |
| `order.updated` | `userId`, `status` | Apenas sockets vinculados ao dono do pedido |

Cliente → servidor: `session.bind { token }` e `session.unbind` vinculam o socket à sessão; o servidor responde `session.bound`.

## Sessão

- O login devolve um **token opaco** com validade; ele fica em `localStorage` para recuperar a sessão após refresh. Na carga, `GET /auth/session` valida o token antes do primeiro render das rotas.
- **Senhas nunca são armazenadas** no cliente. No "banco" simulado ficam apenas salt + hash SHA-256.
- Rotas privadas (checkout, pedidos, favoritos, perfil, carteiras) ficam sob uma rota-pai com `beforeLoad`: sem sessão, redireciona a `/login?redirect=<destino>`; após autenticar, o usuário retorna ao destino.
- **Expiração**: qualquer resposta `SESSION_EXPIRED` para o token vigente encerra a sessão local, limpa o cache privado e, se a tela atual for privada, leva ao login com `reason=expired` e o destino para retomada. O rascunho do checkout é preservado (ver abaixo).
- **Logout e troca de usuário**: `clearPrivateCache()` cancela e remove do cache tudo sob `['me', userId]` e `['cart']`; o socket é desvinculado (`session.unbind`) e o filtro de eventos é zerado; o id do carrinho de visitante é trocado.
- Uma limitação que assumi: o token em `localStorage` é acessível a JavaScript. Em produção eu usaria cookie `HttpOnly`, mas não dá para reproduzir isso com fidelidade num mock que roda no próprio navegador, então preferi registrar a limitação a fingir a proteção.

## Carrinho

- Deixei o carrinho **na API**. Subtotal, desconto, taxa de rede e total exibidos são sempre os da resposta: o cliente não recalcula valores.
- Identidade: usuário autenticado ou, para visitantes, um id em `localStorage` enviado em `X-Cart-Id`. Por isso o carrinho sobrevive a refresh nos dois casos.
- Ao autenticar, o login envia `guestCartId` e a API une os itens ao carrinho do usuário (limitado ao estoque), preservando o que o visitante escolheu.
- Disponibilidade por NFT **e edição**: cada edição tem estoque e limite por pedido; a API recusa quantidades acima do permitido (`STOCK_CONFLICT`) e sinaliza itens que ficaram indisponíveis em `issues`, o que bloqueia o checkout.
- Toda mutation devolve o carrinho recalculado, que substitui o cache.

## Checkout, cotação e idempotência

1. **Cotação** (`POST /quotes`): referência de preço, disponibilidade, cupom e taxas. Traz um `fingerprint` determinístico de itens, quantidades, preços, cupom, taxa, total e rede.
2. **Revisão**: ao clicar em _Revisar pedido_, a tela guarda o `fingerprint` que o usuário viu.
3. **Mudança durante a compra**: um evento `nft.updated` invalida carrinho e cotação. Se o `fingerprint` atual difere do revisado, o botão de confirmar dá lugar a _Aceitar novos valores_ — a mudança exige nova confirmação explícita.
4. **Revalidação no servidor**: `POST /orders` recalcula a cotação; se o `fingerprint` enviado não for o atual responde `409 QUOTE_STALE` com a nova cotação. Isso protege mesmo que o evento nunca chegue ao cliente (testado com o socket fora do ar).
5. **Pedido duplicado**: a chave de idempotência é derivada do conteúdo do pedido e guardada no rascunho. Clique repetido, timeout ou refresh reenviam a mesma chave e recebem o mesmo pedido; conteúdo diferente gera chave nova. O botão tem trava síncrona e só é liberado em caso de erro. A API ainda recusa uma segunda compra enquanto houver pedido pendente (`ORDER_PENDING`) e o cliente navega para ele.
6. **Timeout após a criação**: a mutation repete **uma vez** a chamada com a mesma chave quando a falha é transitória.
7. **Estados**: `pending` → `confirmed` | `declined` (terminais). A confirmação só é exibida para pedido confirmado. Em recusa ou falha os itens permanecem; na confirmação a API remove do carrinho apenas os itens e quantidades comprados.
8. **Recibo**: o pedido guarda um snapshot de itens, preços, cupom, taxa e total; mudanças posteriores no catálogo não o alteram. Hash e explorador são simulados e apresentados como tal (não navegáveis).

**Rascunho do checkout** (`sessionStorage`, por usuário): guardo os dados do colecionador, a carteira, a rede e a tentativa em curso, para que um refresh ou a expiração da sessão não façam a pessoa perder o que já preencheu.

## Cache, retries e sincronização

Definido em `src/lib/query-client.ts`.

| Aspecto | Política |
| --- | --- |
| `staleTime` | 30 s (carrinho 10 s; cotação 0) |
| `gcTime` | 5 min (cotação 0) |
| Retries de queries | Até 2, com backoff de 1 s e 2 s, **só** para falhas transitórias (rede, timeout, 5xx). 4xx nunca é repetido |
| Retries de mutations | Nenhum automático. Exceção explícita: criação de pedido, segura por idempotência |
| Refetch | Ao focar a janela e ao reconectar a rede |
| Respostas obsoletas | A chave de cache contém os parâmetros da consulta, então uma resposta atrasada só preenche a própria entrada; o `signal` do Query cancela a requisição no Axios |
| Isolamento | Públicos em `['nfts', …]`; privados em `['me', userId, …]`; carrinho em `['cart', identidade]` |
| Segundo plano | `keepPreviousData` na listagem (grade esmaecida + "Atualizando…") |

Invalidação após mutations e eventos:

- carrinho: a resposta substitui o cache e invalida a cotação;
- favoritos: **atualização otimista** com rollback (`onMutate` guarda o estado anterior, `onError` restaura e avisa, `onSettled` revalida);
- pedido criado: grava o pedido no cache e invalida a lista;
- perfil e avatar: atualizam o usuário da sessão; carteiras: invalidam a lista.

## Tempo real e reconciliação com REST

`src/realtime/RealtimeProvider.tsx` mantém uma conexão durante a vida da aplicação.

- **Duplicatas**: `createEventGuard` guarda os ids já vistos e descarta repetições.
- **Eventos antigos**: todo recurso tem `version` monotônica, presente tanto no REST quanto nos eventos. Cada cache compara a própria versão antes de aplicar; um evento com versão menor ou igual é descartado e nunca regride o estado.
- **`nft.updated`**: atualiza direto o detalhe, as listagens e os favoritos em cache. Para carrinho e cotação, cujos valores vêm sempre da API, invalida as queries e informa o usuário (toast + região `aria-live`).
- **`order.updated`**: ignorado se `data.userId` não for o usuário atual; ignora regressão de estado terminal; atualiza o pedido em cache, invalida pedidos e carrinho e anuncia confirmação ou recusa uma única vez.
- **Reconexão**: no `connect` seguinte ao primeiro, o socket é revinculado à sessão e as queries ativas de NFTs, carrinho e dados privados são invalidadas — a API REST é a fonte da verdade para o que foi perdido.
- **Pedido pendente**: além do evento, a tela do pedido consulta a API a cada 4 s enquanto `pending`; após refresh o pedido é lido pela URL. Nenhum desses caminhos cria nova compra.
- **Ciclo de vida**: listeners são removidos e o socket desconectado no cleanup do provider; ao trocar de sessão o socket é revinculado e o filtro de eventos zerado.

## Mocks

- **REST**: handlers MSW no service worker. O wrapper `endpoint()` aplica o cenário ativo a cada requisição: indisponibilidade de rede, latência, falhas HTTP injetadas e conversão de erros de negócio no envelope.
- **Estado**: "banco" em memória persistido em `localStorage` (`src/mocks/db.ts`). `resetDb()` restaura integralmente o seed.
- **Cenários**: presets determinísticos em `src/mocks/scenarios.ts`. A latência variável usa PRNG com seed; a "fora de ordem" decresce a cada chamada.
- **Fixtures**: 36 NFTs em 9 coleções, 3 redes e 4 raridades, com edições (Aberta, 1/50, 1/10, 1/1), estoques, preços e ofertas variados; 2 usuários; 3 cupons.
- **Consistência REST ↔ eventos**: toda alteração de edição passa por `updateEdition()`, que incrementa a versão e publica `nft.updated`; a liquidação de pedido publica `order.updated`.

### Transporte Socket.IO e limitações

O servidor é simulado com `ws.link()` do MSW e `@mswjs/socket.io-binding`, que fala o protocolo Engine.IO/Socket.IO sobre WebSocket. O `socket.io-client` real conecta, emite e recebe como em produção.

- **Apenas o transporte `websocket`** é interceptado (não há long-polling); o cliente é configurado com `transports: ['websocket']`.
- O binding não implementa namespaces, salas, acks nem broadcast: o direcionamento por usuário é feito no próprio mock, com um registro de clientes.
- O binding não envia pings do Engine.IO; o mock envia um `ping` a cada 20 s para a conexão não cair por timeout.
- O `socket.io-client` guarda a referência do `WebSocket` global ao ser importado; por isso ele é importado sob demanda, depois de o MSW iniciar.
- A interceptação de WebSocket acontece na página (não no service worker): cada aba tem seu próprio "servidor". Eventos não são propagados entre abas.
- O MSW remove o prefixo `/socket.io/` da URL antes de casar o link, então o link é registrado na origem.

Sobre cookies: o alias de `tldts` (ver Performance) simplifica a checagem de domínio de cookies nas respostas simuladas. Não há impacto aqui porque nenhum handler usa `Set-Cookie`; se um dia usar, o alias deve ser removido.

## Interface, responsividade e acessibilidade

- Layouts verificados em 390, 768 e 1440 px (teste automatizado de overflow horizontal nas três larguras).
- Filtros: painel lateral no desktop e drawer (`Sheet`) em telas menores; menu principal em drawer no mobile.
- Skeletons com shimmer (`.skeleton`) em catálogo, detalhe, carrinho, resumo, checkout, pedidos, favoritos e carteiras, com as mesmas dimensões do conteúdo. `prefers-reduced-motion: reduce` desliga o shimmer e as transições.
- Teclado e foco: link "Pular para o conteúdo", foco visível global, foco movido para o conteúdo a cada troca de rota, foco preso em diálogos/drawers e devolvido ao acionador ao fechar.
- Formulários: rótulos associados, `aria-invalid`, mensagens de erro ligadas por `aria-describedby` (inclusive as devolvidas pela API), foco no primeiro campo inválido.
- Estados não dependem só de cor: "Esgotado", "Indisponível", status de pedido e avisos têm texto e ícone.
- Feedback de mutations e de eventos em tempo real também vai para uma região `aria-live`.

### Decisões de UX

Algumas escolhas que fiz e o porquê:

- Login e cadastro existem de duas formas, com os mesmos formulários: no **desktop**, o botão "Entrar" do cabeçalho abre um **diálogo sobre a página atual** com as abas "Entrar | Criar conta" (como nos frames) e o usuário continua onde estava; no **mobile**, são telas cheias (`/login`, `/signup`). As rotas são ainda o destino dos redirecionamentos de fluxos privados, o que garante acesso direto, refresh e retorno ao destino original.
- Em telas pequenas a navegação é a **barra inferior** do frame (início, favoritos, explorar, carrinho, conta) nas telas que a preveem; detalhe, carrinho e pagamento têm barra superior com "voltar" e suas próprias ações no rodapé. Pedidos, carteiras e sair ficam no menu "Meu perfil".
- O pagamento é uma página com o perfil do colecionador e a carteira à esquerda e, à direita, os NFTs, os valores, o aplicativo de carteira e o botão — como no frame —, com uma etapa de revisão antes de confirmar.
- Links do rodapé para páginas fora do escopo (suporte, ofertas, downloads…) são texto, e a newsletter fica desabilitada com aviso: nada fora do escopo aparenta funcionar.
- O explorador de blocos é exibido como texto "simulado (não navegável)".

## Fidelidade ao Figma, desvios e assets

Li o layout pela **API oficial do Figma** (estrutura dos 15 frames, textos, tipografia, cores, raios e imagens), para não depender de medir no olho. O que veio diretamente do arquivo:

| Item | Origem |
| --- | --- |
| Tipografia | Roboto Mono (400/500/700), servida localmente via `@fontsource-variable/roboto-mono` |
| Cores | Tokens em `src/styles.css`: fundo `#140d0a`, superfícies `#241612`/`#2f1d15`, faixa `#38220f`, destaque `#d28a4c` (preenchimento) e `#e89b55` (texto), texto `#f5f1eb`, secundário `#cfb28c`/`#b39463`, bordas `#3f2319` |
| Imagens dos NFTs | As quatro artes originais do arquivo, convertidas para WebP em 480/720/960 px (`public/nfts`) e servidas com `srcset` |
| Ícone da confirmação | Vetor "thank you" exportado do arquivo (`public/thank-you.svg`) |
| Marca, navegação e textos | Kurio; Início / Mercado / Criadores / Aprenda; textos de hero, banners, rodapé, formulários e confirmação |
| Estrutura das telas | Início, detalhe, carrinho, pagamento, confirmação, login/cadastro (diálogo no desktop, tela cheia no mobile), perfil e carteiras |

Implementei os frames mobile como foram desenhados: abaixo de 768 px não há cabeçalho global; a Início tem a busca com o botão de filtros no topo, o hero em cartão e a barra inferior com o botão central; detalhe, carrinho e pagamento têm barra superior com "voltar" e as ações fixas ou em pílula no rodapé; login e cadastro são telas cheias.

### Melhorias que adotei a partir da análise do Figma

Antes de fechar a interface, analisei o arquivo do Figma junto com os comentários deixados nele e comparei com o enunciado. Encontrei pontos em que o desenho contradiz um requisito, tem inconsistências entre telas ou prejudica o uso. Nesses casos decidi ajustar, e registro aqui o que mudei e por quê:

| O que ajustei | Como está no Figma | Por que mudei |
| --- | --- | --- |
| Filtros como checkboxes | Linhas de texto em que só a cor indica a seleção | O enunciado pede filtros combináveis; com vários ativos, só a cor não deixa claro o que está selecionado (e estado não pode depender só de cor) |
| Preço com campos de mínimo e máximo, além do slider | Apenas o slider | Slider é impreciso, principalmente no toque; digitar o valor é mais rápido e exato. Aceito vírgula ou ponto e valido contra a faixa do catálogo |
| Ordenação com cinco opções (recentes, menor e maior preço, A–Z, Z–A) | Só "Listados recentemente" aparece | O enunciado exige ordenação e o desenho não lista as opções; completei o conjunto esperado |
| Coleções em ordem alfabética | Sem ordem aparente | Achar uma coleção numa lista ordenada é mais rápido do que varrer uma lista arbitrária |
| Ícones nos três destaques do rodapé | Letras W, C e D dentro dos círculos | As letras não informam nada; um ícone que ilustra o texto (escudo, pincel, sino) comunica o assunto de relance |
| Fundo escurecido a 60% atrás de diálogos e painéis | O modal de login aparece sobre a página sem escurecê-la | O escurecimento dá foco ao formulário e separa o que é interativo do que está bloqueado |
| Grade nivelada no mobile | Cards da segunda coluna deslocados para baixo | O desalinhamento dificulta comparar itens lado a lado e parecia um erro, não uma intenção |
| Títulos do cartão "NFT em destaque" alinhados | "Oferta limitada" deslocado em relação ao título | Dois textos do mesmo bloco com alinhamentos diferentes parecem defeito |
| Os três pontos do hero trocam a arte em destaque | Três pontos de carrossel, mas uma única imagem | Um indicador de carrossel que não faz nada frustra quem clica; liguei cada ponto a uma das artes da coleção, sem troca automática (movimento sozinho atrapalha a leitura) |
| O sublinhado do menu acompanha a rolagem na Início | "Início" e "Mercado" são itens fixos | Na Início, o catálogo é o "Mercado"; ao rolar até ele o indicador passa para "Mercado", mostrando onde a pessoa está |
| "Mercado" e "Explorar" rolam a página sem alterar a URL | Não definido | Um "#catalogo" na URL não acrescenta nada e competia com os filtros, que já ficam na URL; a rolagem é suave e respeita a preferência por movimento reduzido |
| Pedidos e lista de interesse abrem dentro de "Meu perfil", com o menu lateral sempre visível e a seção atual marcada | Menu lateral só nas telas de perfil | Ao clicar em "Pedidos" ou "Lista de interesse" a pessoa caía em uma tela sem o menu e sem caminho de volta; agora dá para andar entre as seções sem perder o contexto. Os endereços (`/orders`, `/favorites`) não mudaram. O comprovante do pedido continua em tela própria, como no layout |
| No pagamento, só dá para usar o aplicativo de carteira (MetaMask, WalletConnect, Coinbase) cadastrado em alguma carteira da pessoa; os demais aparecem como "não cadastrada" | Três aplicativos sempre selecionáveis | Antes era possível escolher um aplicativo que a pessoa nunca configurou e concluir a compra com ele. Agora escolher o aplicativo seleciona a carteira cadastrada com ele, há um atalho para cadastrar outra, e a API recusa o pedido se o aplicativo não for o da carteira |
| Atalhos do card (comprar, favoritar, ver detalhes) aparecem ao passar o cursor ou focar o card no desktop | Três ícones sobre a arte | Segui o layout. "Comprar" adiciona a edição disponível mais barata, que é a do preço "A partir de" exibido no card. No mobile não existe cursor, então fica só o coração, como nos frames mobile |
| "Esqueceu a senha?" e os ícones de Google e Facebook aparecem no login, desabilitados | Link e botões com ícone | Recuperação de senha e login social estão fora do escopo; mantive o visual do layout sem fingir que funcionam |
| Nome e preço em todos os cards | Um card do catálogo aparece sem nome nem preço | O catálogo é gerado dos dados; todo NFT precisa mostrar as mesmas informações |
| Mesmo ID de token em todas as telas | O mesmo item aparece com IDs diferentes no carrinho e no pagamento | O ID é um dado do NFT; ele não pode mudar de uma tela para outra |
| Botão de diminuir desabilitado na quantidade mínima | Sempre ativo | Evita uma ação que não faz nada e informa o limite a quem usa leitor de tela |
| Linha sob o cabeçalho em todas as telas | Só algumas telas têm a linha | Cabeçalho é um componente único; variar entre telas seria inconsistência |
| Seta "anterior" na paginação e contagem de resultados | Só a seta "próxima" | Sem ela não há como voltar uma página; a contagem mostra o efeito dos filtros |
| Primeira opção de carteira no pagamento é WalletConnect | No desktop a primeira opção é um selo com os três nomes | Segui o frame mobile, em que as três opções são reais |
| Estados "pendente" e "recusado" do pedido | Só "confirmado" está desenhado | O enunciado exige os três; usei o mesmo cartão, trocando ícone, título e texto |

Além desses, os comentários apontam vários desalinhamentos, margens e paddings irregulares no desenho. Não reproduzi essas irregularidades: usei uma escala de espaçamento única e grades regulares, que é o que o desenho pretendia.

O que mantive do Figma mesmo havendo questionamento: o tema é apenas escuro (não há tema claro no arquivo nem no enunciado) e o fundo dos cards do catálogo tem a cor diferente do fundo da página, como desenhado.

### Outros desvios

Em alguns pontos eu me afastei do layout de propósito, sempre por requisito do enunciado, por acessibilidade ou por escopo:

| Item | Desvio e motivo |
| --- | --- |
| Galeria do detalhe | O arquivo traz uma única arte por NFT (as 4 miniaturas são iguais). Para a galeria ser funcional, as miniaturas são recortes da mesma arte (retrato, close, figurino, espelhado). No mobile, onde o frame não mostra miniaturas, elas ficam em uma linha sob a imagem |
| Catálogo | Além do layout, há campo de busca no desktop, contagem de resultados, "Limpar filtros" e "Somente disponíveis" — exigidos pelo enunciado (busca e filtros na URL). As contagens das coleções refletem as fixtures (36 NFTs), não os números ilustrativos do frame. No mobile a ordenação fica logo abaixo das abas (o frame não a mostra, mas o enunciado a exige) |
| Criadores, Aprenda, Diário da Cunhagem, newsletter, login social, itens "Atividade/Ofertas/Arquivos baixados/Suporte" | Fora do escopo declarado no enunciado: aparecem como no layout, mas desabilitados ou como texto ("Em breve", "indisponível nesta demonstração"), sem aparentar sucesso |
| Rodapé | Os itens com tela correspondente são links reais: "Meu perfil", "Minha coleção" (pedidos), "Lista de interesse", "Carteira e segurança" (carteiras) e as cinco coleções (catálogo já filtrado). Central de ajuda, atividade, estúdio do criador, políticas e redes sociais não têm tela nesta entrega e ficam desabilitados |
| Pagamento | O frame desktop repete campos da carteira (endereço, tipo, ENS) que aqui vêm das carteiras cadastradas, como manda o enunciado e como mostra o frame mobile. Há uma etapa de **revisão** antes de confirmar, também exigida pelo enunciado |
| Carteiras | Formulário na própria página, como no frame, com apelido, rede, endereço, tipo de carteira e nome ENS. Os campos do frame que repetem dados do perfil (nome de exibição, e-mail, código de indicação) não foram duplicados |
| Confirmação | "Ver no Etherscan" abre um explorador **simulado** em diálogo, dentro do próprio site (o enunciado define os links de exploração como simulados). Também mostra número e status do pedido |
| Perfil | Sem "Apelido da carteira" (pertence à tela de carteiras); perfil e senha são salvos por botões separados |
| Menu "Meu perfil" | Inclui "Pedidos" (necessário para recuperar pedidos pendentes), que não existe no frame |
| Cabeçalho autenticado (desktop) | O frame só mostra o estado "Entrar"; autenticado, exibe o nome (link para o perfil) e "Sair" |
| Logotipos de redes sociais e Google/Facebook | Substituídos por glifos/texto (o pacote de ícones usado não inclui marcas) |

Ajustes de acessibilidade em relação ao layout: campos de login/cadastro mantêm rótulo para leitores de tela (o layout só tem placeholder); foco visível em todos os controles; `prefers-reduced-motion` respeitado; no mobile os avisos (toasts) aparecem abaixo da barra superior para não cobrir "voltar" e "favoritar".

## Performance

As medições estão em [`lighthouse/reports/summary.md`](./lighthouse/reports/summary.md). O que fiz para chegar nelas:

- rotas com code splitting; Início e detalhe (portas de entrada) no bundle inicial; as seções dependentes de dados da Início em chunk próprio;
- hero estático com `preload` por viewport e `fetchpriority="high"`; imagens em WebP com `srcset`, dimensões fixas e `loading="lazy"` fora da primeira dobra;
- `socket.io-client`, toasts, formulários de autenticação, painel de filtros (Slider/Select/Sheet) e painel do Mock Lab carregados sob demanda; no mobile a ordenação usa o seletor nativo do sistema;
- a casca da aplicação renderiza sem esperar a camada de mocks; as chamadas de rede aguardam um "portão" até os mocks ficarem prontos;
- o chunk dos mocks recebe um `modulepreload` gerado no build (`vite.config.ts`), para ser baixado em paralelo com o bundle principal;
- dados buscados no `loader` da rota, em paralelo com a navegação;
- `min-height` no conteúdo e skeletons dimensionados: CLS ≈ 0;
- reduzi o bundle dos mocks de ~176 kB para ~61 kB (gzip): o MSW depende de `tough-cookie`, que importa `tldts` com a lista pública de sufixos inteira só para validar domínios de cookies. Como a aplicação não usa cookies, troquei o `tldts` por um substituto de poucas linhas via alias do Vite (`src/mocks/shims/tldts.ts`). Isso vale para o build entregue, não só para a auditoria.

### O que limita a Performance em mobile

Atingi todas as metas (Início 91, detalhe 93). As pontuações em mobile são as mais sensíveis, então deixo registrado o que as limita:

- No layout mobile o maior elemento da primeira dobra depende de dados (o primeiro card do catálogo na Início; a imagem da galeria no detalhe). No perfil simulado (CPU 4× mais lenta, Slow 4G), antes dele o navegador precisa baixar e executar o bundle da aplicação (~187 kB gzip) e a camada de mocks (~61 kB gzip), registrar o service worker e só então chamar a API. Isso resulta em LCP ≈ 3,0–3,3 s e TBT ≈ 100–140 ms.
- As medições individuais variam alguns pontos (Início: 90–92; detalhe: 92–94), por isso a auditoria usa a mediana de três.
- O LCP observado sem throttling fica abaixo de 1 s; os valores acima são a estimativa do modelo de throttling simulado.
- Com uma API real, a camada de mocks sai inteira do caminho crítico.

Para a auditoria escrevi o `scripts/serve.mjs`, um servidor estático com brotli/gzip e cache imutável em `/assets`, que se comporta como Vercel, Netlify e Cloudflare Pages. Não removi nenhuma funcionalidade, imagem ou fonte para medir.

## Limitações conhecidas

- O explorador de blocos e o login social são simulados/desabilitados; os links de compartilhamento do detalhe (LinkedIn, e-mail, X) são reais e abrem em nova aba.
- Baselines visuais geradas em Linux/Chromium; outro sistema operacional exige regerá-las.
- Mocks por aba: o estado REST é compartilhado entre abas (localStorage), mas os eventos Socket.IO não.
- O avatar é guardado como data URL no "banco" simulado (limite de 512 KB).
- Na primeiríssima visita, se o usuário recarregar a página antes de o service worker dos mocks terminar de ativar (fração de segundo), o MSW recarrega a página uma vez para assumir o controle.
- Paginação do catálogo mostra todas as páginas (4 no seed); para catálogos grandes seria necessário truncar.
