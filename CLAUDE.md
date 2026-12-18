@AGENTS.md

# Amaan Invest: guia do projeto para agentes

Portal do investidor da Amaan Invest. O investidor vê a carteira (aportes, créditos mensais e participação), o
andamento e os documentos das obras, um simulador e sugestões de leitura, e recebe avisos por push. O `/admin`
cadastra tudo isso, lança os créditos do mês, agenda avisos e mostra os acessos. O pacote se chama `portal`.

Responda sempre em português do Brasil. Quando este arquivo e um hábito seu divergirem, vale o que está aqui. Ele
descreve o código como estava em 21/10/2026. Onde o código é inconsistente, isso está dito.

## 1. Stack e estrutura

- Next 16.3 (App Router, Turbopack), React 19.2, TypeScript estrito, Tailwind v4 com tokens em `@theme`. Este Next
  difere do seu treino: leia o guia em `node_modules/next/dist/docs/` antes de usar uma API.
- Postgres pelo pacote `pg`: um `Pool` em `lib/db.ts` (`max: 5`, guardado no `globalThis`). Sem ORM e sem
  ferramenta de migration.
- Supabase só como Storage, por REST (`lib/storage.ts`), sem `@supabase/supabase-js`.
- Hospedado na Vercel. Não há processo de fundo: o n8n faz o papel de agenda.
- Outras dependências: `recharts` (só nos gráficos do `/admin`), `lenis` (rolagem suave) e `server-only`. Os
  gráficos do portal são SVG feito à mão. Os ícones são os do Font Awesome Free 6, com o traçado de cada um copiado
  para o kit `icones.tsx`, sem o pacote `@fortawesome` (ver §4).
- Sem dependência onde o Node resolve: senha com `scrypt`, Web Push com `node:crypto` (`lib/push.ts`), sanitizador
  de HTML próprio (`lib/sanitizar.ts`), freio de login em memória (`lib/limite.ts`).
- Não há testes automatizados.

```
proxy.ts                      guarda otimista: só confere o cookie
next.config.ts                distDir por NEXT_DIST_DIR, CSP e cabeçalhos, no-store nas telas com dado
app/
  layout.tsx, page.tsx        raiz (fonte, service worker, rolagem); / redireciona para /portal
  login/                      entrada do investidor e instalação do app (PWA)
  (app)/                      grupo atrás da sessão; o layout monta a Moldura
    portal/ obras/ etapas/ perfil/ simulador/
  galeria/[id]/               fotos da obra em tela cheia
  arquivo/[escopo]/[id]/      documento privado do investidor (rota)
  registro-de-acesso/         telemetria de tela, por sendBeacon (rota)
  api/notificacoes/disparar/  a única rota de máquina, chamada pelo n8n
  admin/
    login/                    entrada do administrador
    (painel)/                 grupo com a guarda de administrador no layout
      page.tsx                dashboard
      [tabela]/               CRUD genérico das tabelas de lib/admin/tabelas.ts
      acessos/                registro de acesso, por sessão e por tela
      simulacoes/             simulações feitas no portal
    acoes.ts                  todas as Server Actions do admin
    arquivo/[tabela]/[id]/, serie-do-investidor/   rotas do painel
lib/                          servidor e regra (ver seção 3)
db/                           schema.sql, um .sql por mudança e scripts .mjs/.ts de manutenção
public/                       ícones, logos, prints do iOS, sw.js (push)
```

## 2. Fluxo e pontos de entrada

**Tela:** `proxy.ts` confere a assinatura e a validade do cookie `sessao`, sem banco, e manda quem não tem sessão
para `/login` ou `/admin/login` → layout → `page.tsx` chama `exigirSessao(destino)` → consulta em `lib/portal/`
filtrando por `sessao.id` → Server Components, com ilhas `"use client"`.

**Sessão** (`lib/sessao.ts`, `lib/auth.ts`): cookie assinado com HMAC-SHA256 e `AUTH_SECRET`, 12 h, `httpOnly`,
`sameSite=lax`, `secure` em produção, sem tabela. Carrega `id`, `tipo` (`investidor` ou `administrador`), `nome`,
`versao` e `sid`. `exigirSessao` e `sessaoValida` comparam a `versao` com `usuarios.sessao_versao`; subir o contador
derruba todas as sessões da pessoa ("sair de todos os aparelhos", troca de senha). `lerSessao` só confere o cookie.

| Entrada | Quem chama | Tranca |
|---|---|---|
| páginas de `(app)/` e `galeria/` | investidor | proxy e `exigirSessao` em cada `page.tsx` (e no layout de `(app)/`) |
| páginas de `admin/(painel)/` | administrador | proxy e `sessaoValida` + `tipo` **só** no `(painel)/layout.tsx` |
| Server Actions do portal | telas | `exigirSessao` ou `lerSessao` no início |
| Server Actions do admin | painel | `exigirAdmin()` no início de cada uma (`app/admin/acoes.ts`) |
| `/arquivo/[escopo]/[id]` | link de documento | `sessaoValida`, consulta de posse, 404 para tudo, registra `download`, URL assinada de 60 s |
| `/portal/retrospectiva/video` | "Baixar vídeo" da retrospectiva | `sessaoValida` + investidor; o caminho sai do id da sessão (da URL só o ano); 404 para tudo, registra `download`, URL assinada de 60 s |
| `/retrospectiva-video` | `db/videos-retrospectiva.mjs` | só em desenvolvimento (404 em produção), atrás do proxy; não lê banco |
| `/admin/arquivo/…`, `/admin/serie-do-investidor` | painel | `sessaoValida` + administrador |
| `/registro-de-acesso` | `telemetria.tsx` | proxy e `lerSessao`; recusa `sec-fetch-site` de outra origem e corpo acima de 16 KB; os eventos só entram com a `versao` da sessão conferida no próprio `insert` e só de investidor |
| `/api/notificacoes/disparar` | n8n | fora do proxy (`DE_MAQUINA`); `x-chave` igual a `N8N_WEBHOOK_SECRET`, em tempo constante |
| `/login`, `/admin/login` | público | `PUBLICAS` no proxy; freio de tentativas |

**Fluxos de negócio:**
- Aporte é uma linha de `contratos` (valor, data, taxa mensal em decimal, modalidade `final` ou `mensal`) e cada
  linha de `aditivos`. `getAportes` une os dois; aditivo sem taxa herda a do contrato.
- Crédito mensal: o admin lança em `recebimentos` pela tela de Recebimentos, com a estimativa de
  `lib/admin/lancamentos.ts`. O portal só mostra o que foi lançado, não calcula crédito. Dia do crédito:
  `DIA_DO_CREDITO` em `lib/portal/recebimentos.ts`.
- Aviso: `enviarAviso` (`lib/notificacoes-envio.ts`) grava em `notificacoes` e manda Web Push às `push_inscricoes`.
  Aviso agendado: `lib/admin/agendamentos.ts` cria um fluxo no n8n (`lib/n8n.ts`) que chama a rota de disparo com o
  id. O texto fica no banco. Documento novo avisa os investidores da obra (`avisarNovoDocumento`).
- Upload do admin: `acaoAssinarUpload` confere a extensão (`lib/upload.ts`) e devolve URL assinada; o navegador
  envia direto ao Supabase, e o servidor nunca vê o arquivo.
- Sugestões: artigos da Airticles (`lib/artigos.ts`); o HTML passa por `sanitizarHtml` antes de ir à tela.
- Simulação: cada "Simular aporte" do portal chama `registrarSimulacao` (`app/(app)/simulador/acoes.ts`); o servidor
  refaz a conta com `simular()` sobre o contrato da pessoa e grava uma linha em `simulacoes`
  (`lib/portal/simulacoes.ts`, que nunca derruba a tela). "Falar com comercial" depois do resultado marca
  `interesse_em`. O admin lê tudo em `/admin/simulacoes`.
- Registro de acesso: `Telemetria` (na `Moldura` e na galeria) avisa `/registro-de-acesso` a cada tela aberta; uma
  linha por página em `acessos`, com rota, seção, aparelho, tempo visível e até onde se rolou (`rolagem`). O admin
  lê em `/admin/acessos`, por sessão e por tela.
- **Telemetria (pedidos de 17/12/2026: "dados de acesso nas abas, botoes que clicou, mapa de calor das telas,
  calendario de atividade no mes... quero que metrifique tudo... quanto tempo um video foi assistido... simulações
  também... filtrar... para cada investidor" e "quero saber tbm quem fez download"):**
  - Dentro de cada tela, a `Telemetria` grava em `eventos` (`db/eventos.sql`) cada toque, com a posição em fração
    (x da janela, y da página inteira) e o rótulo do que foi tocado, e o tempo de cada vídeo, em trechos distintos
    (`video.played`), uma linha por tela com o maior valor (`on conflict`). Fila no navegador, lotes de 40 por
    `sendBeacon` a cada 10 s e ao esconder a aba; o toque que chega antes do id da tela espera por ele.
  - O rótulo: a chave `data-metrica` (slug) quando a peça tem; senão o `aria-label`, o rótulo do campo (nunca o
    valor) ou o texto visível, pulando `.valor-sensivel`, `[data-sem-metrica]` e `aria-hidden`. Cada número vira
    um "#" só ("R$ 1.234,56" e "R$ 500 mil" viram "R$ #"), fora o rótulo curto sem moeda ("6M", `CURTO`); texto
    acima de 40 caracteres vira o papel ("link", "botao"); link de `/arquivo/` vira "documento"; senha não gera
    evento. O servidor saneia de novo (`limparRotulo`) e troca o nome de quem tocou por "[nome]" ("Conta de
    [nome]"). O corpo do envio é lido contando bytes (16 KB), e não só pelo `content-length`.
    Peça presa na janela (cabeçalho, botão flutuante, `<dialog>`) entra sem posição. Para dar nome estável a um
    botão importante, ponha `data-metrica="<slug>"` nele.
  - Vídeo conhecido pelo nome: só `mensagem-do-fundador` (`VIDEOS`, nos dois lados); outro vira "video".
  - Freios no próprio `insert` (`registrarEventos`): a tela tem de ser da mesma sessão, a `versao` da sessão é
    conferida, 600 eventos por sessão em 10 min e 5000 por pessoa por dia. Lote acima de 40 é recusado inteiro.
  - O painel (`lib/admin/telemetria.ts`, nomes das telas em `lib/admin/telas.ts`): calendário do mês
    (`?m=AAAA-MM`, mais escuro = mais sessões), telas e abas com tempo, mediana e rolagem, botões mais tocados,
    mapa de calor por tela e por forma (celular abaixo de 1024 px, computador acima; grade de 20 × 60 em SVG,
    sem captura de tela), vídeos (média vista, quem e quanto), simulações, quem baixou (de `audit_logs`, ação
    `download`, sem os do admin) e, com uma pessoa no filtro, "O que interessa a fulano".
  - Sem `db/eventos.sql` (ou `db/simulacoes.sql`) no banco, os blocos que dependem dele ficam vazios com um
    aviso (`opcional`, que só aceita a falta das tabelas e colunas de `MIGRACOES`), e o resto da tela vale; a `rolagem` vai num `update` à parte, e o tempo continua sendo gravado. Em 17/12/2026
    `db/eventos.sql`, `db/simulacoes.sql` e `db/retrospectivas.sql` foram aplicados em produção, antes do deploy.
  - `/admin/acessos` confere o papel de administrador no próprio `page.tsx`, além do layout.
- **Contas de demonstração (pedido de 17/12/2026: "esses dados nao devem contar para o painel, assim como ele nao
  deve aparecer no painel"):** investidor de verdade para o portal, com dados fictícios, que o `/admin` não mostra em
  lugar nenhum. O usuário escolheu a lista no código, e não uma coluna: `CONTAS_DE_DEMONSTRACAO` em
  `lib/admin/demonstracao.ts`, pelo id. `semDemonstracao(coluna)` é a condição que cada consulta do admin aplica
  (painel, pagamentos, lançamentos, investidor, acessos, telemetria, simulações, retrospectiva, os seletores de
  aviso e o `onde` de Investidores, Contratos, Aditivos, Recebimentos e Notificações em `lib/admin/tabelas.ts`).
  Consulta nova do admin sobre dado de investidor aplica a mesma condição. A primeira é
  `arck1pro.ti+investidor@gmail.com` (o `arck1pro.ti@gmail.com` é administrador), com contratos `final` fictícios
  no nível do Valdemar e, a pedido, o vídeo da retrospectiva do próprio Valdemar em `retrospectivas/2026/<id>.mp4`.
  Avisos de documento e push ainda chegam a ela, como a qualquer investidor da obra. Em 18/12/2026, a pedido, entraram
  duas contas de teste do comercial: a Fernanda Dartore e o Daniel, com os e-mails que eles têm no AmaanOffice (o
  e-mail não vai para o git). Criadas direto no banco de produção, sem linha em `audit_logs`; a senha de cada uma
  foi combinada com o usuário. Cada uma tem, também a pedido, dois aportes fictícios de R$ 100 mil no Tourmaline
  Tower em 18/12/2025, prazo de 36 meses, um `final` a 2,6% e um `mensal` a 2,1% (as taxas de `FAIXAS` para 100
  mil), e os 12 créditos de 2026 do mensal (R$ 2.100,00 cada, pela conta de `estimarCiclo`), para o ano inteiro
  aparecer na carteira e na retrospectiva.
  - O dia dos recortes é o de Brasília: `$1::date::timestamp at time zone $3`. Sem o `::timestamp`, o Postgres
    lê a `date` no fuso da sessão (GMT no Neon) e o dia começa às 18h do anterior. `lib/admin/simulacoes.ts`
    passou para essa forma em 17/12/2026.
  - A rolagem é medida pelo ouvinte de `scroll` e por uma medida 1,5 s depois de a tela abrir (antes disso o que
    está na tela pode ser o esqueleto); nunca na saída, quando o DOM já é o da tela seguinte.
  - Pendente: por quanto tempo guardar `eventos` e `acessos` (o revisor de segurança sugeriu 180 dias) e dizer a
    finalidade na política de privacidade. Nada apaga linha sozinho.
- **Mensagem do fundador (pedidos de 17/12/2026):** o vídeo do Fabrício sobre o ano, num botão flutuante no canto
  de baixo, à direita, do `/portal`. O pedido vigente é: "deixa o video do fabricio só em um botao flutuante no
  canto inferior direito com um balao quando a pessoa acessar que sai em 4s dizendo: temos uma mensagem pra você".
  Ele substitui o vídeo por cima do gráfico, do mesmo dia: os gráficos do celular e da mesa voltaram a ser o que
  eram, sem o vídeo e sem o "Ver mensagem do fundador" no canto. `MensagemDoFundador`
  (`portal/_componentes/mensagem-do-fundador.tsx`) é uma peça só, montada uma vez na `page.tsx`, fora das duas
  formas.
  - O botão é o rosto do Fabrício (`fundador-rosto.jpg`) num aro dourado, `fixed` no canto, com um selo de
    tocar. Fica 2 rem acima do pé (2,5 rem na mesa), mais que a margem do lado ("sobe um pouco o botao
    flutuante do fabricio na tela", 17/12/2026); o painel sobe junto. Na chegada, o balão "Temos uma mensagem pra
    você" sai dele e some em `MILISSEGUNDOS_DO_BALAO` (4 s). Só enquanto a pessoa não abriu o vídeo, e só com a
    página à vista e sem `<dialog>` aberto: com a retrospectiva por cima, ele espera ela fechar.
  - O toque abre o vídeo num painel 9:16 acima do botão, tocando e com som (o toque é o gesto que o navegador pede;
    se ele recusar, toca mudo). No alto, "Uma mensagem de nosso fundador" e o X. No pé, numa linha abaixo da legenda
    gravada: tocar e pausar, voltar 10 s, a barra do tempo (`<input type="range">` com a pele `.barra-do-video`,
    sem `controls` nativos), o relógio, o som e "Expandir". Tocar no vídeo também pausa.
  - Fechar (o X, o próprio botão ou o Esc) pausa e guarda o ponto; abrir de novo continua de onde parou e toca,
    mesmo que a pessoa tivesse pausado. Pausa também com a aba escondida e com um `<dialog>` por cima.
  - "Expandir" é a tela cheia do palco; no iPhone, a do próprio vídeo. Onde o navegador recusa ou deixa o pedido
    pendurado (o navegador embutido de um app, o painel de navegador do Claude), passado `ESPERA_DA_TELA_CHEIA` o
    palco amplia por cima da página, num véu escuro. "Minimizar" e o Esc voltam ao painel.
  - Abrir o vídeo grava o cookie `amaan-fundador` com o ano e o `localStorage`, e o balão não volta. O servidor
    manda `estadoDoFundador` (`lib/portal/fundador.ts`): `null` fora da janela de 17/12 a 17/01
    (`anoDaRetrospectiva`, não o `?retrospectiva`), ou o ano e `avisar`, que é falso para quem já abriu. O Safari
    corta para 7 dias o cookie escrito por script: quando o servidor manda o balão e o `localStorage` diz que a
    pessoa já abriu, a peça não o mostra e regrava o cookie. `/portal?fundador` abre o painel na chegada, sem som.
  - O vídeo mora no Storage, e não no git (pedido de 17/12/2026), um por ano: pasta `videos`, caminho
    `retrospectiva/<ano>/mensagem-do-fundador.mp4` (`caminhoDoVideoDoFundador`). 720p, H.264 com faststart, 15 MB.
    O servidor monta o endereço só na época (`comVideoDoFundador`, `lib/portal/fundador-video.ts`): assinado por
    12 h no Neon, que antes confere se o arquivo existe, e público no Supabase. Ano sem arquivo fica sem botão;
    vídeo que não carrega tira o botão. Suba o do ano antes de 17/12, junto dos catálogos da retrospectiva.
  - Só no `npm run dev`: sem o arquivo no Storage, o servidor usa a cópia em
    `public/retrospectiva/mensagem-do-fundador.mp4`, se ela existir, para a peça poder ser vista. Essa cópia não vai
    para o git e sai de `public/` quando o vídeo estiver no Storage. Em 17/12/2026 o vídeo de 2026 subiu ao Neon, em `videos/retrospectiva/2026/mensagem-do-fundador.mp4` (14,9 MB, o mesmo da cópia de `public/`), e a cópia de `public/` já pode sair.
  - A capa e o rosto ficam em `public/retrospectiva/`. Os originais estão no Drive de Marketing, em
    `44. Novos Conteúdos/Retrospectiva 2026/Pronto/`.
- **Retrospectiva do ano (desde 10/12/2026, por pedido):** uma animação em tela cheia, no formato de stories e com
  tudo centralizado, que aparece **uma vez por aparelho** na primeira visita ao `/portal` entre 17/12 e 17/01,
  depois que o crédito de dezembro foi lançado. O botão "Ver retrospectiva", abaixo do gráfico e acima de "Últimos
  aportes" (`AtalhoDaRetrospectiva`, `botao-retrospectiva.tsx`), reabre sem ir ao servidor.

  **O roteiro é o do reel de referência que o usuário mandou em 16/12/2026**, e substitui o de sete telas de
  14/12. São dez telas, uma ideia por tela, na ordem de `TELAS_DA_RETROSPECTIVA`:
  1. abertura: o chip "Retrospectiva {ano}", o ano em pontos dourados e "Seu ano / na Amaan.";
  2. olá: "Olá, / {nome}." com um brilho de pontos em volta e "Vamos ver o que seu dinheiro fez em {ano}?"
     ("desde {mês}" se a pessoa entrou no ano). "Vamos", nunca "Bora" (pedido de 16/12/2026). A inicial num vidro
     saiu em 17/12/2026, a pedido;
  3. dias: "Seu dinheiro rendeu / {n} dias", um ponto por dia do ano;
  4. total: "Em {ano}, seu patrimônio rendeu", o valor grande e, em chips, o % ao ano e a média por mês;
  5. meses: as bolinhas chegam em colunas, uma por mês, e se juntam em barras grossas (`formacaoDasColunas`,
     com `juntar`; pedido de 17/12/2026), com o melhor mês em dourado, ou "rendeu todo mês" quando o topo
     empata. Embaixo, a média por mês (ou o melhor mês) grande e em marinho;
  6. viagem: a viagem que o rendimento pagaria, com os dias no título, num globo com a rota (por cada parada,
     num roteiro) e os km de voo, e "Para duas pessoas, tudo incluído" com os itens da conta (passagem, estadia,
     alimentação e passeios);
  7. garagem: o desenho do carro ou da moto 0 km mais caro que cabe no rendimento;
  8. comparativo: a SCP ao lado do CDB, do dólar, do Ibovespa e do Bitcoin;
  9. obrigado: "Obrigado por construir / {ano} com a gente." e "Boas festas, {nome}.";
  10. final: "Sua retrospectiva / Amaan.", "Baixar vídeo" e "Ver minha carteira" (ver "O vídeo de cada
      investidor", abaixo). A chave continua `cartao`, a que já está gravada em `retrospectivas.vistas`.

  Viagem, garagem e comparativo saem do roteiro quando não há o que mostrar. O texto diz "em {ano}", nunca "este
  ano": em janeiro ela ainda é a do ano que fechou.

  **Sem preço e sem estimativa (pedido de 17/12/2026: "tira as estimativas da viagem e do valor do dolphin
  mini"):** a viagem mostra o destino, os dias, a rota, os km e os itens incluídos, sem valores, e a garagem
  mostra o veículo, sem o chip de preço. O comparativo saiu no mesmo pedido e voltou no mesmo dia, também a pedido.

  O "% ao ano" é `taxaAnual` (`montarRetrospectiva`). É a participação de cada contrato em cada mês do ano,
  pesada pelo capital daquele mês e multiplicada por 12 (juros simples: 2,5% ao mês são 30% ao ano). Sai das
  taxas dos contratos, as mesmas do "% ao mês" da carteira, e não embaça com os valores ocultos, como lá.

  **Viagem e garagem** (`lib/portal/equivalencias.ts`, puro): catálogos com preços reais de dezembro de 2026
  (`REFERENCIA_DOS_PRECOS`) e o preço 0 km dos veículos. A escolha é por pessoa, pelo rendimento do ano; os preços
  só escolhem, e não aparecem.
  - **A viagem é a mais cara do catálogo que cabe no rendimento** (`viagemDoRendimento`). O catálogo
    (`DESTINOS`) é uma escada de uns 30 pacotes prontos, de R$ 13,9 mil a R$ 348 mil, sem salto grande entre um
    degrau e o outro, para cada um cair perto do que o dinheiro paga. Os pedidos de 17/12/2026, em ordem:
    - "um destino legal, pelo menos 7 dias nele e para 2 pessoas. mas apenas um destino";
    - "na vdd pelo menos 10 dias se for possível";
    - "tem gente com grana pra 1 mês na europa" e "os outros também podem ir pra muito mais lugares";
    - "tira destinos no brasil, sempre destinos no exterior" e, no lugar dos 20 dias pela América do Sul, "o
      tempo que ele pode conhecer a europa" (22 dias, para quem rendeu uns R$ 79 mil);
    - "achei pouco 10 dias na grecia... uns 14", "bota ele pra conhecer a china" (18 dias, de classe executiva,
      para quem rendeu uns R$ 108 mil) e, para quem rendeu R$ 300 mil, "bota ele
      passando por todos os 7 continentes" (26 dias, com o cruzeiro da Antártida).

    Por isso, sempre fora do Brasil: 7 dias na América do Sul ou no Caribe a partir de R$ 13,9 mil, 10 dias a
    partir de R$ 18,4 mil, e de 15 a 30 dias, por um país ou por vários (Ásia, Itália, Europa, Austrália,
    Estados Unidos, volta ao mundo), a partir de R$ 66 mil. No topo, a Europa de classe executiva, a volta
    ao mundo pelos sete continentes e a volta ao mundo de executiva. Abaixo de R$ 13,9 mil, a tela sai. Cada pacote tem as suas `paradas`, e o globo voa cada
    perna. Num país só (Grécia, Itália), uma parada, porque no globo inteiro as cidades se encostam; num
    roteiro, o nome de cada parada apaga quando o avião chega à seguinte.
  - **O custo é calculado item a item** (pedido do mesmo dia: "tem que aparecer nítido quantos dias e com
    passagem, estadia, alimentação e passeios. isso deve ser calculado"). Cada pacote guarda, para as duas
    pessoas e saindo de São Paulo, todos os voos, a diária do hotel (no safári e na Antártida, o pacote do dia; num pacote que junta os dois, a média) e
    a alimentação e os passeios por dia, pelo custo médio de ficar lá, e não o mais caro ("pega pelo valor medio
    de ficar no lugar, nao maximo"). `custoDaViagem` soma passagem + (estadia + alimentação + passeios) × dias.
    A tela lista `ITENS_DA_VIAGEM`, os mesmos que a conta soma.
  - **A garagem** (`VEICULOS`) vai da Biz ao Porsche 911 GTS, em uns 20 degraus, pelo mesmo pedido de
    17/12/2026 ("tem gente ai que tem dinheiro pra fazer muito mais coisa").
  Atualize os catálogos e a referência todo ano, antes de 17/12. Sem rendimento para a moto mais barata, a garagem
  sai. O globo (`retrospectiva-globo.tsx`) é um `<canvas>` com a terra da máscara de `lib/portal/mapa-mundi.ts`.
  - **Os veículos são desenhados** (pedido de 17/12/2026: "garanta que os veículos vão estar bem desenhados"):
    sete desenhos em SVG em `retrospectiva-veiculos.tsx` (`DesenhoDoVeiculo`: hatch, sedã, SUV, esportivo, moto
    de rua, trail e cub), de lado e virados para a direita, com a lataria branca, o contorno em marinho e as rodas e
    luzes em dourado. Cada item do catálogo diz qual é o seu (`desenho`). As rodas giram até parar
    (`retro-roda`), junto com a chegada do veículo.

  **O comparativo (pedido de 14/12/2026):** a SCP (o `taxaAnual`) ao lado do CDB, do dólar, do Ibovespa e do
  Bitcoin, do maior para o menor, numa lista de vidro. A SCP fica na posição que tiver, primeira ou não, e é a
  linha ativa, a única em dourado. As barras partem do zero, e quem caiu vai para a esquerda. Os números do
  mercado vêm de `getComparativoDoAno` (`lib/portal/mercado.ts`), de fonte pública, sem chave:
  - CDB: 100% do CDI, o CDI diário do Banco Central (SGS 12) composto no ano;
  - dólar: o comercial de venda do Banco Central (SGS 1);
  - Ibovespa: o fechamento diário pelo Yahoo Finance (o SGS parou de publicá-lo em 2019);
  - Bitcoin: o preço em reais do CoinGecko.

  A variação vai do último preço do ano anterior ao último do ano (ou ao mais recente, se o ano não fechou). O
  pé da tela, com o período, as fontes e o "rentabilidade passada não garante rentabilidade futura", saiu em
  17/12/2026, a pedido ("tira as estimativas que aparecem pequenas e em baixo no comparativo"). Cada fonte
  tem 4 s; a que falha ou devolve número absurdo fica de fora, e com menos de dois índices a tela sai do roteiro.
  O resultado fica na memória do servidor por 6 h (10 min se faltou alguma fonte), porque o `/portal` é
  `force-dynamic` e lá o cache de `fetch` do Next não vale.

  **A cara é a dos posts da AMAAN no Instagram (pedido de 16/12/2026: "pega o design system que o Kevin usa pros
  posts da amaan... as cores, estilos, tudo").** A fonte é a página "Identidade Visual AMAAN", do Kevin. Ela
  substitui a cara da LP do ARI, de 14/12. Quando o reel e a identidade brigam, vence a identidade.
  - **Fundo branco, do começo ao fim, e o dourado como a única cor de destaque** (pedido de 17/12/2026: "usa o
    fundo sempre branco, se quiser usar alguma cor em algum momento que peça isso, aplique o dourado"). O fundo é
    uma camada só (`retro-fundo`), com a luz suave e o grão. Os cinco fundos de 16/12, um por tela, saíram.
  - As cores são as da identidade: azul-marinho `#111729`, dourado (sempre o degradê `#f0c991 → #caa063 →
    #af8951`), creme `#f5e7d2`, branco e preto.
  - Título em duas linhas (`Titulo`): a primeira prepara, em 600 no tom de apoio; a segunda é o destaque, em 800
    e em marinho. Nunca cápsula, barra ou caixa atrás de título.
  - Legenda (`Legenda`) solta no fundo, com a palavra que importa acesa (`retro-falada`).
  - Vidro líquido (`retro-vidro`, com `.papel`, `.ouro` e `.capsula`) nos chips, nas listas, no X e nos botões.
    O botão dourado do fim tem um reflexo que passa por ele.
  - As medidas são as do quadro de 1080 dos posts, por `--u` (`.retro-quadro`, container query). Texto miúdo
    tem piso, para ler no celular.
  - O símbolo é o oficial e nunca é redesenhado: os arquivos de `public/retrospectiva/`, tirados dos logos do
    Drive de Marketing. Ele fica pequeno no alto (`simbolo-marinho`), no disco dourado do obrigado
    (`simbolo-creme`) e grande na tela final (`simbolo-dourado`). A escrita (`escrita-marinho.webp`) só aparece
    na tela final e no fecho do vídeo. Nada de flor, pétala ou forma que imite o símbolo.
  - Esses arquivos vão em `<img>`, não em `next/image`: o otimizador busca o arquivo sem o cookie da sessão, e o
    proxy, que cobre a pasta, responde com o login.
  - A tela final segue o molde dos posts: símbolo, escrita, título e o botão dourado. O cartão em imagem, a chave
    "Mostrar quanto rendeu" e o aviso legal saíram em 17/12/2026 ("esse card não gosto, bota no lugar escrito 'sua
    retrospectiva amaan'"). De `retrospectiva-cartao.ts` só `pontosDoAno` segue em uso.

  **Uma peça só, e não slides (pedido de 17/12/2026: "não podem ser slides separados, devem ser uma coisa só...
  igual à referência").** O que liga uma tela à outra é o que ela mostra:
  - o enxame (`Enxame`, `retrospectiva-pontos.tsx`): um `<canvas>` com um ponto por dia do ano, num laço só de
    `requestAnimationFrame`, que atravessa tudo — o ano em pontos, o brilho em volta do nome, os dias, a poeira em
    volta do rendimento, as colunas dos meses, o disco que vira o globo, o anel em volta do símbolo e o brilho do
    título final. Cada tela entrega a sua formação pelo contexto `TelaDoEnxame`;
  - a câmera (`coreografar`): a tela que sai mergulha na peça que é a ponte (`data-ponte`, `"ponto"` ou
    `"forma"`) e a nova assenta do mesmo ponto; `data-chegada="encolher"` recebe a que sai encolhendo para dentro;
  - as peças que viajam (`data-par`): a linha dourada da SCP no comparativo vira o disco do obrigado, e o símbolo
    voa do obrigado para a tela final.

  As trocas são Web Animations, guardadas para pausar com o dedo. Dentro de cada tela:
  - as palavras sobem saindo do desfoque (`retro-palavra`), o vidro desce com mola (`retro-mola`), o símbolo se
    revela girando (`retro-simbolo`) e a escrita entra por máscara, da esquerda (`retro-escrita`);
  - a estrada da garagem anda por `transform`;
  - contadores, pontos e globo seguem o tempo da retrospectiva (`useAnimacao`, `retrospectiva-tempo.ts`);
  - nenhum ancestral do vidro pode ter `opacity`, `filter`, `mask` ou `clip-path` animado, senão o vidro fica sem
    o que embaçar. Por isso a entrada anima cada peça, e a mola vai no próprio vidro;
  - `valor-sensivel` nunca vai na peça que anima `filter`; vai num `span` de dentro;
  - texto pintado por `background-clip: text` (`retro-acento`, `retro-numero`) leva folga dos lados,
    devolvida por margem negativa: com o espaçamento de -0,05em, a ponta da última letra saía da caixa e era
    cortada (pedido de 17/12/2026).

  **Tudo corre no `RITMO`** (`retrospectiva-tempo.ts`, 1,3; pedidos de 17/12/2026: "a animação quando o cara
  acessar pode deixar mais rápida também" e "bota 1,3"). Nenhum tempo do código muda: o relógio das telas, o
  enxame e o `useAnimacao` contam o tempo vezes o ritmo, e as animações de CSS e as Web Animations correm com
  `playbackRate` igual a ele (`noRitmo`, depois de cada render e no `animationstart`). O vídeo é a mesma
  animação, então sai no mesmo ritmo.

  Não há botão de pausa nem barras de progresso (pedidos de 14/12/2026). Segurar o dedo pausa; o toque à direita
  avança e à esquerda volta, e as setas do teclado também andam. As telas passam por um relógio no componente
  (`restante`), que para enquanto o dedo está na tela. A última tela não fecha sozinha.

  **O som (pedidos de 17/12/2026: "pode por um somzinho na retrospectiva... efeitos de som no aviaozinho
  passando, efeitos nas bolinhas se mexendo", "bota uma musica junto do audio dos efeitos", "tem que ser uma
  musica animada e eletronica" e, sobre a primeira versão, "ta com muita cara de 2012. deixa mais atual e
  moderna"):** tudo sintetizado com a Web Audio em `retrospectiva-som.ts`, sem arquivo de som, sem licença e sem
  dependência.
  - Os efeitos seguem o que a tela mostra, por deixas (`soar`):
    - cada bolinha que pousa toca uma nota da pentatônica, e é o `Enxame.formar` que diz quando;
    - as barras dos meses ganham um arpejo e um baque;
    - o avião passa de um lado ao outro, com Doppler e um sino em cada pouso (`retrospectiva-globo.tsx`);
    - o rendimento conta com tiques que desaceleram e um sino quando para;
    - há sons para abrir, para trocar de tela e para o acorde do fim.
  - A música é um house melódico a 124 BPM, em Ré menor (as notas da escala dos efeitos): piano elétrico (FM) em
    acordes de nona, baixo no contratempo, marimba com eco, percussão com swing e um tapete de ar, em frases de
    oito compassos. A primeira versão, um house de festival, saiu por ter "cara de 2012": nada de serra
    desafinada, de arpejo em semicolcheias nem de ruído subindo.
  - O nível: os efeitos (`EFEITOS`) passam a música (`TRILHA`) uns 9 dB num alto-falante de celular. Mexeu num
    instrumento, meça de novo.
  - Ao vivo:
    - há um `AudioContext` só, destravado no toque de "Ver retrospectiva" (`prepararSom`, que o iOS exige) ou no
      primeiro toque nela (`destravarSom`);
    - a deixa que chega antes disso espera e toca se ainda não passou;
    - segurar o dedo (depois do toque curto) e a aba escondida suspendem o som;
    - o botão ao lado do X liga e desliga, e o aparelho lembra (`amaan:retrospectiva:som`);
    - a trilha segue uns 8 s depois da tela final e se despede.
  - No vídeo nada toca:
    - as deixas são anotadas com a hora da página, e o gravador pede o som inteiro no fim
      (`window.__somDaRetrospectiva`, em `gravacao.tsx`);
    - `renderizarSomDoVideo` monta num `OfflineAudioContext`, criando cada nota pouco antes de tocar (um
      `suspend` a cada segundo). Com tudo criado de uma vez, a montagem passava de um minuto;
    - o pico sai normalizado em -1 dBFS, e o WebCodecs codifica em AAC de 160 kbit/s, 48 kHz, estéreo.
  - O modo estrito do React roda os efeitos duas vezes no dev, então a mesma deixa em 80 ms toca uma vez só.

  **O vídeo de cada investidor (pedido de 17/12/2026: "crie um vídeo para cada investidor com essa animação, com
  os valores atualizados de quanto o dinheiro dele rendeu em 2026"; o usuário escolheu gravar cada vídeo antes,
  e não gerar no aparelho):**
  - É a própria retrospectiva, tocada em modo de gravação (`gravacao` no `Retrospectiva`): abre na hora, não
    lembra nem registra nada, esconde o X e os controles e troca a tela final pelo fecho (`TelaDoFim`: símbolo,
    escrita e o ano), que fica `FIM_DO_VIDEO` e avisa o fim em `data-fim-do-video` no `<html>`.
  - O palco é `/retrospectiva-video?ano=` (`app/retrospectiva-video/`), que só existe em desenvolvimento (404 em
    produção) e não lê banco. Os contratos de cada pessoa chegam por um evento do navegador, e a conta é a do
    portal (`montarRetrospectiva`, no aparelho). O comparativo sai do servidor, como no portal.
  - O gravador é `db/videos-retrospectiva.mjs`. Ele lê do banco do alvo os investidores com aporte até dezembro
    (dev por padrão, `--prod` para os reais), pela mesma consulta de `getContratosDaRetrospectiva`. Abre o
    `chrome-headless-shell` que a HyperFrames e o Puppeteer deixam em `~/.cache`, com o tempo da página virtual
    (`Emulation.setVirtualTimePolicy` e `HeadlessExperimental.beginFrame`): timers, `requestAnimationFrame` e CSS
    andam o mesmo tanto por quadro, por mais que a captura demore: 1/30 s vezes a `--velocidade`, que é 1. Codifica em H.264 com o WebCodecs do próprio
    Chrome e monta o MP4 à mão, com o índice na frente, sem ffmpeg e sem dependência nova. O som (ver "O som",
    acima) entra como uma segunda trilha, AAC, entrelaçada com o vídeo a cada segundo. `SOM_TEMPO=1` mostra quanto
    a montagem do som levou: uns 12 s num vídeo de 48 s, dentro do prazo de 60 s de cada pedido ao Chrome.
  - Precisa do `npm run dev` de pé (`--servidor=http://localhost:<porta>`) e entra nele com o Investidor Teste,
    só para passar pelo proxy. Grava `<--saida>/<ano>/<nome> (<começo do id>).mp4` e um `indice.csv` com o que
    cada um rendeu, a viagem e o veículo; a saída tem dado de investidor, e o script recusa pasta dentro do
    repositório. Quem espera o crédito de dezembro ou não tem o que lembrar fica sem vídeo, como no portal.
  - `--listar` não grava: escreve `escolhas.csv` com o que o vídeo de cada pessoa mostraria (quanto rendeu, a
    viagem, o veículo, ou por que fica sem vídeo), pela mesma conta da animação. A página de gravação marca isso
    no `<html>` (`data-rendeu`, `data-viagem`, `data-veiculo`).
  - O console mostra só o começo do id de cada pessoa; os nomes ficam nos CSV. O `npm run dev` já travou (CPU em
    100%, sem responder) depois de umas 20 gravações seguidas: num lote grande, suba-o de novo antes.
  - Medido em 17/12/2026 com os 30 investidores de produção, já com o som: 1080 × 1920, 30 qps, de 37 a 53 s de
    vídeo (conforme saem viagem e garagem), de 9 a 15 MB, e de 30 a 56 s de gravação por pessoa (uns 45 s).
  - `--enviar` sobe cada vídeo ao Storage do alvo, o mesmo que o portal lê (o Neon com `NEON_STORAGE_*`, senão o
    Supabase), em `retrospectivas/<ano>/<id>.mp4`: uma pasta própria e privada (`BUCKETS.retrospectivas`,
    `caminhoDoVideo` em `lib/portal/video-da-retrospectiva.ts`; pedido de 17/12/2026: "cria uma pasta chamada
    retrospectivas... e é dali que eles baixam"). Ela só existe no Neon: no Supabase não há bucket com esse nome.
    **A produção lê do Neon:** a Vercel tem `NEON_STORAGE_ENDPOINT` (confirmado pelo usuário em 17/12/2026),
    mas o `.env` local não tem as chaves `NEON_STORAGE_*`; sem elas no ambiente, o envio vai ao Supabase, onde a
    produção não procura.
  - **`db/storage-para-neon.ts --copiar` sobrescreve no Neon o arquivo de tamanho diferente** com a versão do
    Supabase. Em 17/12/2026, 35 fotos e 1 contrato no Neon eram versões mais novas que as do Supabase (enviadas
    depois da troca): rode antes sem `--copiar` e não copie o que "difere" sem olhar.
  - **As fotos no Neon saem do tamanho do arquivo.** O Supabase reduzia na borda (`CARTAO`, `CHEIA`); o Neon não reduz,
    e o `transformar` não tem efeito lá. Em 17/12/2026, a pedido ("tao muito pesadas"), as 108 fotos do Tourmaline
    foram reduzidas no próprio lugar para caber em 1600 × 1600, webp 75: de 21,7 MB para 11,2 MB, sem mudar o banco.
    Os originais ficaram em `originais/fotos-empreendimentos/`. O envio do admin (`[tabela]/webp.ts`) passou a
    gravar no mesmo tamanho: até 1600 px, com qualidade 0,75 (antes, 2560 px e 0,82).
  - **"Baixar vídeo":** a tela final mostra o botão só para quem tem o arquivo (`temVideoDaRetrospectiva`,
    conferido em paralelo na `RetrospectivaDoAno`); sem ele, sobra "Ver minha carteira". O link é
    `/portal/retrospectiva/video?ano=`, com as regras de `/arquivo`: sessão conferida no banco e só investidor,
    o id da sessão no caminho (da URL só o ano, em quatro dígitos), 404 para tudo, o download registrado e um 302
    para uma URL assinada de 60 s que baixa como `retrospectiva-amaan-<ano>.mp4` (`assinarLeitura` com
    `baixarComo`, que pede `Content-Disposition: attachment`).
  - Em 17/12/2026 os 30 vídeos de produção, com a música, subiram ao Neon em `retrospectivas/2026/`, da pasta
    local, conferidos pelo tamanho. Uma cópia antiga ficou no Supabase, em `scp/retrospectiva/2026/`, que o
    portal não lê mais. No mesmo dia foi ao Neon o que faltava do Supabase: 21 arquivos de contratos, 17
    documentos (entre eles 9 relatórios que o banco citava e que davam 404 em produção), 11 fotos (9 citadas) e
    os 3 vídeos. Uma cópia dos vídeos, com o `escolhas.txt` (a viagem e o veículo de
    cada um), está no Drive de Marketing, em `6. TI/Retrospectiva 2026/`. O "Baixar vídeo" e o som ainda
    dependem do deploy.

  Como funciona:
  - A janela e o que abrir vêm de `anoDaRetrospectiva` e `pedidoDeRetrospectiva` (`lib/portal/retrospectiva.ts`),
    pela data do banco.
  - A conta (`montarRetrospectiva`) é por contrato e não estima nada, como o resto do portal:
    - mensal: os créditos lançados de cada mês, que já saem das participações reais e incluem correções;
    - final: `apurarPosicao`, contrato a contrato, até o fim do prazo (`fimDoPrazoDe`).
  - Enquanto algum contrato mensal deve o crédito de dezembro e o admin não o lançou (`dezembroPendente`), ela não
    abre nem marca como vista. Abre na primeira visita depois do lançamento.
  - Dados pela peça de servidor `RetrospectivaDoAno`, em `<Suspense>`: os contratos (`getContratosDaRetrospectiva`,
    `dados.ts`), o comparativo e se há vídeo, em paralelo. Um erro nela devolve nada, sem derrubar a carteira.
  - O componente é `Retrospectiva` (`portal/_componentes/retrospectiva.tsx`). Ele lembra que foi vista no
    `localStorage` (`amaan:retrospectiva:<ano>:<id>`), e é isso que decide se ela abre.
  - **Quem viu (pedido de 16/12/2026):** cada abertura vira uma linha em `retrospectivas`
    (`db/retrospectivas.sql`), pelas ações de `portal/acoes.ts` e `lib/portal/retrospectivas.ts`, que nunca
    derrubam a animação. Cada tela nova alcançada entra em `vistas`, pela chave. Chegar à tela final
    (`TELA_FINAL`) marca `concluida_em`, o "assistiu toda". O admin lê em `/admin/retrospectiva`
    (`lib/admin/retrospectivas.ts`), por pessoa e por ano. Também aparece quem tem aporte até dezembro e ainda
    não abriu. A lista das telas, com chave e nome, é `TELAS_DA_RETROSPECTIVA` em `lib/portal/retrospectiva.ts`,
    a mesma no componente, no registro e no painel. Em 17/12/2026, `db/retrospectivas.sql` foi
    aplicado em produção e no dev.
  - `/portal?retrospectiva` reabre a do ano na janela e, fora dela, a do último ano fechado.
    `/portal?retrospectiva=previa` mostra o ano em curso com o que já foi lançado, só em desenvolvimento.
  - Com movimento reduzido, nada passa sozinho e cada tela já aparece pronta.
  - No banco de dev, o "Investidor Teste" (`investidor.teste@exemplo.com`, senha `123456`) tem contratos nas
    taxas de `FAIXAS` e entrou em 2025, para a retrospectiva cobrir o ano inteiro. Os créditos de 17/12/2026 já
    estão lançados no dev para a prévia.
  - `fimDoPrazoDe` e `PRAZO_PADRAO` moram em `lib/portal/prazo.ts` (puro); `lib/admin/investidor.ts` os reexporta.

## 3. Onde fica cada coisa

| Preciso de | Onde |
|---|---|
| consultas do investidor | `lib/portal/dados.ts`, `lib/portal/notificacoes.ts` |
| cálculo de carteira, créditos e simulação (puro, roda também no cliente) | `lib/portal/calculo.ts`, `recebimentos.ts`, `simulacao.ts`, `retrospectiva.ts`, `equivalencias.ts`, `mapa-mundi.ts`, `prazo.ts` |
| formatação de moeda, data e percentual | `lib/portal/formato.ts` |
| tabelas e campos do `/admin` | `lib/admin/tabelas.ts` (registro único); CRUD em `lib/admin/crud.ts` |
| dashboard e relatórios do admin | `lib/admin/painel.ts`, `pagamentos.ts`, `investidor.ts`, `lancamentos.ts`, `acessos.ts`, `telemetria.ts` (+ `telas.ts`), `simulacoes.ts`, `retrospectivas.ts` |
| sessão, login e senha | `lib/sessao.ts`, `lib/auth.ts`, `lib/senha.ts`, `lib/limite.ts` |
| auditoria e registro de acesso | `lib/auditoria.ts` (`registrar`), `lib/acessos.ts`, `lib/dispositivo.ts` |
| gravação de simulações | `lib/portal/simulacoes.ts` (servidor), `app/(app)/simulador/acoes.ts` (ações) |
| arquivos | `lib/storage.ts` (`BUCKETS`, assinatura), `lib/upload.ts` |
| integrações | `lib/n8n.ts`, `lib/push.ts` + `public/sw.js`, `lib/artigos.ts`, `lib/portal/mercado.ts` (índices do comparativo) |
| componentes do portal | `app/(app)/portal/_componentes/` (kit em `ui.tsx`, `icones.tsx`, `moldura.tsx`; a retrospectiva em `retrospectiva*.tsx` e `retrospectiva-cartao.ts`, o som em `retrospectiva-som.ts`, com os símbolos em `public/retrospectiva/`; o vídeo do fundador em `mensagem-do-fundador.tsx`), `app/(app)/obras/_componentes/`, `app/_componentes/` |
| ícones (portal e admin) | `app/(app)/portal/_componentes/icones.tsx`: Font Awesome Free 6 inline, com o mapa antigo → novo e a atribuição no topo |
| componentes do admin | `app/admin/(painel)/_componentes/`, `app/admin/(painel)/[tabela]/` |
| cores e utilitários de CSS | `app/globals.css` (`@theme`, `@utility`; `.tema-painel` troca a paleta no admin) |
| banco | `db/schema.sql` é o schema inicial e não é atualizado; cada mudança posterior é um `.sql` em `db/` |

## 4. Convenções

O que o código segue de fato:

- **Português em tudo:** arquivos em kebab-case (`cartao-obra.tsx`), identificadores (`exigirSessao`, `TelaDaObra`),
  pastas privadas `_componentes`, Server Actions em `acoes.ts`. As consultas do portal usam prefixo `get`
  (`getObra`); o resto é verbo em português.
- **Comentário explica o porquê**, em bloco no topo do arquivo e antes de cada decisão. É o estilo da casa. Muitos
  comentários estão sem acento; o texto da interface tem acento.
- Componentes com export nomeado; `page.tsx` e `layout.tsx` com `export default`. Server Component por padrão,
  `"use client"` no componente interativo.
- Tela com dado de investidor ou do admin: `export const dynamic = "force-dynamic"`. Não há `"use cache"`,
  `unstable_cache` nem `cacheComponents`. `params` e `searchParams` são `Promise` e levam `await`.
- **Banco:** só `consultar<T>(sql, valores)` de `lib/db.ts`, com `$1, $2…`. Nome de tabela ou coluna dinâmico só pelo
  `ident()` de `lib/admin/crud.ts`, saído do registro de `lib/admin/tabelas.ts`. O driver devolve `numeric` como
  string: converta no SQL (`::float8`) ou com `Number()`. Data trafega como `AAAA-MM-DD`, por `to_char(...)`, no fuso
  `America/Sao_Paulo` (constante `FUSO` repetida em `lib/portal/dados.ts`, `lib/portal/notificacoes.ts` e
  `lib/admin/acessos.ts`).
- **Mudança de banco:** um `db/<assunto>.sql` com o porquê comentado no topo, entre `BEGIN` e `COMMIT` (todos
  seguem isso), quase sempre com `IF NOT EXISTS`. Aplicado à mão com `db/aplica.mjs`; não há registro de quais já
  foram aplicados.
- **Onde mora o SQL:** em `lib/` na maior parte. Também há SQL direto nas `acoes.ts`, nas rotas de `arquivo` e de
  disparo e em dois Server Components do admin (`_componentes/agendamentos.tsx`, `_componentes/enviar-agora.tsx`).
- Módulo de servidor abre com `import "server-only"`. Módulo que componente cliente também importa não tem essa
  linha nem toca em `lib/db.ts`: `lib/senha.ts`, `lib/portal/calculo.ts`, `recebimentos.ts`, `simulacao.ts`,
  `retrospectiva.ts`, `equivalencias.ts`, `mapa-mundi.ts`, `prazo.ts`, `formato.ts`, `tema.ts`, `fundador.ts`, `lib/admin/periodo.ts`, `telas.ts`, `dias-da-semana.ts`. Importar um módulo `server-only` num `"use client"` não
  dá erro de tipo nem de lint; quem recusa é o build. Também ficam sem a linha: `lib/sessao.ts`, porque o proxy a
  importa (a proteção vem do `next/headers`); `lib/push.ts`, que `db/push-teste.ts` importa fora do Next; e
  `lib/sanitizar.ts`.
- `lib/` não importa de `app/`.
- **Retorno de ação, sem padrão único.** Siga o do arquivo que você está tocando:
  - formulário com `useActionState`: `{ ok: true } | { erro: string }` (`trocarSenha`, `acaoRedefinirSenha`),
    `EstadoDoLogin` no login do investidor, `string | null` no login do admin;
  - CRUD do admin: `redirect` para a listagem com `?ok=…` ou `?erro=duplicado|invalido&motivo=<chave>`. A URL leva a
    chave, nunca a frase (`MOTIVOS` e `JA_EXISTE` em `lib/admin/crud.ts`). Como `redirect` lança, ele fica fora do
    `try` ou dentro do `catch`;
  - entrada impossível pela tela: `throw new Error`.
- **Mutação:** `registrar({...})` de `lib/auditoria.ts`, que nunca derruba a ação e guarda o nome do campo, nunca o
  valor sigiloso; `revalidatePath` da tela do admin. O lado do investidor é `force-dynamic` e não precisa de
  revalidação.
- Erro do Postgres vira frase por `ehDuplicado` e `recusaDe` (`lib/admin/crud.ts`).
- Variável de ambiente é lida dentro da função, com erro claro se faltar. Nenhuma usa `NEXT_PUBLIC_`. Não há
  `.env.example`.
- **Interface:** Tailwind com os tokens do `@theme` (`tinta`, `marinho`, `azul`, `ceu`, `ciano`, `verde`, `ouro`); o
  admin usa as mesmas classes sob `.tema-painel`. Não há modo escuro de sistema; a mesa do desktop tem tema claro e
  escuro escolhido por botão (ver "Desktop", abaixo), com cores próprias `m-*` que trocam com o tema. Cada rota tem `loading.tsx`. O uso principal é no celular, com o app
  instalado. Os `<img>` de URL assinada levam `eslint-disable-next-line @next/next/no-img-element`.
- **Ícones (desde 22/10/2026):** Font Awesome Free 6, estilos solid e brands, com o `path` de cada ícone copiado
  para `app/(app)/portal/_componentes/icones.tsx` em vez de instalar `@fortawesome/*`. O kit é um só para o portal e
  o admin: cada ícone é `export function IconeX({ className })`, `fill="currentColor"`, e o primitivo `Glifo` abre
  uma folga de 64/512 na caixa para o glifo cheio não pesar mais que o traço antigo ao lado do texto. Ícone novo
  entra na tabela `TRACOS` e no mapa antigo → novo do topo; a atribuição CC BY 4.0 fica lá e não sai. Não há mais
  SVG de ícone desenhado à mão; os únicos SVG próprios são os gráficos e o anel de andamento.
- **Linguagem visual do investidor (redesenho de 22/10/2026):** chão branco e cartão em cinza bem claro com a
  utilidade `superficie` (`nevoa`, `#f4f6fa`, sem borda e sem sombra; o tom é que separa) — regra pedida pelo
  usuário em 25/11/2026, no lugar do cartão branco com borda `zinc-200`. Dentro do cartão, o que se destaca é
  branco e sem borda (opção, chip, bloco, trilha); hover e press sobre o cartão usam `nevoa-funda`. Peça solta no
  chão (botão "Documentos", selo de estado, chips de obra, "Ver tudo", "Sair da conta") é `bg-nevoa`, sem borda.
  Sobreposições (balões do gráfico, sino, diálogos, cartão de avisos) mantêm sombra e borda. Peças escuras em `tinta` com
  `luz-azul`, `luz-ciano` e `grade-tech` em camadas próprias (painel do saldo, `Cartao tom="escuro"`), rótulo miúdo
  em caixa alta (`Rotulo`, `TituloDeSecao` em `ui.tsx`; o simulador e a obra não usam mais), cantos `rounded-3xl`
  no celular e `rounded-[20px]` no desktop, chips e botões `rounded-full`. **A única exceção ao chão branco é a aba
  `/simulador`** (fora a retrospectiva do ano, que é sobreposição e segue a identidade dos posts da AMAAN, ver §2, e a mesa do desktop, ver "Desktop"), escura inteira por pedido: `fundo-simulador` (preto, azul radial abrindo no meio, luzes ciano e
  céu nos cantos, sem grade), só o título centrado e, abaixo, um fluxo em etapas no formato de onboarding —
  pontos de progresso, uma pergunta por tela centrada, botão no pé, troca com `animate-deslizar` —; a resposta
  vem em blocos de vidro (`bg-white/[0.06]`, borda `white/10`, `backdrop-blur`) com acento em ciano. O
  componente `Simulador` tem `tom="escuro"` (a aba) e
  `tom="claro"` (a coluna do `/portal`, cartão branco com barras "hoje" × "com o aporte"); a pele inteira mora em
  `TONS`. O `<main>` leva `min-h-dvh` porque o `body` não estica até o pé da tela (Lenis) e o preto acabaria onde
  o conteúdo acaba; o `loading.tsx` da rota é escuro pelo mesmo motivo. O cabeçalho é transparente sempre e fica
  fixo no topo (`sticky`), sem vidro: ao rolar, a saudação some e sobram o retrato e o sino, que mudam de cor
  conforme o que há atrás (branco sobre o painel do saldo e no `/simulador`, `tinta` no resto; `tom` pela rota na
  `Moldura`). **Não há barra no rodapé** (desde 25/11/2026, por pedido): no celular e no tablet as seções são os
  atalhos do painel do saldo (ver "Abas do `/portal`", abaixo) e o Perfil abre pelo cartão do usuário (foto e nome)
  no cabeçalho; no desktop a navegação é a da mesa (ver "Desktop", abaixo). A
  pílula de vidro líquido que fazia esse papel (`navegacao.tsx`, com a lente `#lente-liquida` em
  `backdrop-filter: url()`) ficou no repositório sem uso. A tela da
  obra abre com a galeria como capa (larga e baixa no desktop, `larga`), depois o cabeçalho (nome com o botão
  "Documentos" ao lado, que abre a lista numa folha — `BotaoDocumentos`; selo de estado com ponto colorido, local,
  atualizado) e, abaixo, o andamento (anel animado `anel-ate`, `PainelDeAndamento`, um link "Ver etapas" para
  `/etapas/<id>`). **O investidor não vê previsão de prazo** (pedido de 14/12/2026): nenhuma tela, do celular ou
  da mesa, mostra o início das obras, a entrega prevista ou um cronograma, embora o admin ainda cadastre as datas. As etapas são a tela `/etapas` — fora dos
  atalhos, por pedido, com "Voltar" — com `ProjetosDaObra`: filtro segmentado, barras em
  doze gomos e linhas que abrem em `<details>`; os dados vêm de `getEtapasDaObra`, mais leve que `getObra`. Sem
  fila de atalhos de seção, por pedido. Nessas telas, também por pedido,
  **não há rótulo em caixa alta nem texto colorido**: a cor fica em pontos, barras, anel e ícones. Tudo isso vive em
  `globals.css`, `app/(app)/portal/_componentes/` e `app/(app)/obras/_componentes/`.
- **Abas do `/portal` (desde 25/11/2026, por pedido):** os atalhos do painel do saldo (Aportes, Simular, Extrato,
  Obras) trocam o que aparece abaixo do painel, no lugar, sem ir ao servidor nem passar por `loading.tsx`.
  "Aportes" é o Início. O Perfil é uma quinta aba, sem atalho, aberta pelo cartão do usuário no cabeçalho, e é a
  única com "Voltar". As abas não têm título nem descrição, por pedido: abrem direto no primeiro cartão, que sobe
  sobre a borda do painel como o do Início. Como funciona:
  - A página já monta o Início e as quatro abas. `AreaDasAbas` mostra uma e esconde as outras com
    `invisible h-0 overflow-hidden` + `inert`, e não com `display: none`, porque o carrossel e os gráficos medem a
    largura.
  - Obras e Perfil buscam dado próprio e chegam por `<Suspense>` (`abas-com-dados.tsx`).
  - O estado é `?aba=` na URL, escrito por `history.pushState`/`replaceState` em `abrirAba` (`abas.ts`):
    - do Início para a aba é push; entre abas é replace;
    - o "Voltar" e o botão voltar do celular levam ao Início num passo;
    - o filtro `e` é preservado.
  - Tocar o atalho aberto não faz nada. Fora do `/portal`, o cartão do usuário leva a `/portal?aba=perfil`.
  - Telemetria: grava cada aba com o nome da rota que ela substitui (`ROTA_DA_ABA`).
  - As rotas `/simulador`, `/portal/historico`, `/obras` e `/perfil` continuam existindo para links e avisos.
    Extrato e Perfil são a mesma peça nas duas (`Extrato`, `ConteudoDoPerfil`).
  - Depois da primeira troca, a aba entra inteira (`animate-trocar-aba`, 200ms), e as cascatas de dentro ficam
    paradas (`data-sem-entrada`).
- **Desktop (`lg`, desde 14/12/2026, por pedido): a mesa.** Um desenho à parte que **não usa peça nenhuma do
  celular** ("não quero que utilize nada, realmente nada do mobile"). Só os dados e as contas de `lib/portal/` são os
  mesmos. A língua é a da LP do ARI: ouro só onde a tela aponta, ganho em verde, números grandes em Inter
  `font-extralight` com os centavos apagados (`Reais`). Sem rótulo em caixa alta, sem texto em degradê, sem vidro de
  enfeite, sem caixa vazia (obra sem foto não ganha moldura de foto). Abaixo do `lg` nada muda. Peças em
  `app/(app)/portal/_componentes/desktop/`.
  - **Tema claro e escuro (pedido de 14/12/2026: "botão pra claro e escuro").** As cores são variáveis `--m-*` na
    `.mesa-moldura` (`globals.css`, `@layer components`), trocadas por `data-tema="claro|escuro"`, e viram
    utilitários por `@theme inline`: `m-chao`, `m-painel`, `m-painel-alto`, `m-texto`, `m-texto-2`, `m-texto-3`,
    `m-tinta` (fio e fundo translúcido, sempre com opacidade), `m-ouro` (linha e barra), `m-ouro-texto` (ouro de
    texto, mais escuro no claro), `m-ganho`, `m-acao`/`m-sobre-acao` (botão principal: ouro no escuro, tinta no
    claro). Painel é `painel-mesa`; sobreposição é `flutuante-mesa`. SVG usa `var(--m-*)`. Peça nova da mesa usa
    só essas cores, nunca `white/[…]` nem hex. O escuro é o padrão. A escolha fica no cookie `amaan-tema`
    (`lib/portal/tema.ts`), lido no layout (`temaDaMesa`, `lib/portal/aparelho.ts`) para a página já vir no tema
    certo; o `ChaveDoTema` do topo grava o cookie e troca na hora, com View Transition. O `html` é pintado na cor
    do chão do tema por `html:has(.mesa-moldura[data-tema=…])`. Olho e sino têm `tom="mesa"`.
    **No claro, chão branco e painel cinza** (pedido de 18/12/2026: "inverta as cores... o fundo geral branco.
    componentes cinza claro por cima"): `m-chao` é `#ffffff`, `m-painel` é o `nevoa` do celular (`#f4f6fa`), e o
    `painel-mesa` fica sem fio e sem sombra (`--m-borda-painel` transparente), como os cartões do celular. O que
    acende dentro de um painel (segmento ativo) é `m-painel-alto`, branco no claro. `m-ganho` escureceu para
    `#087c51`, para passar de 4,5:1 sobre o cinza. O escuro não mudou.
  - **Casca**: `BarraLateral` (`fixed`, 5,5rem, pele `painel-mesa`, solta 0,75rem da borda e `rounded-lg`, pedido
    de 18/12/2026; a `Moldura` recua `lg:pl-[6.25rem]`) com o símbolo da AMAAN, as quatro seções de
    `SECOES` (`desktop/secoes.ts`), ícone com o nome embaixo, e, no pé, o retrato que abre o menu da conta. O
    `TopoDoDesktop` fica preso no alto (`sticky`, chão translúcido com blur, sem fio embaixo desde 18/12/2026, a
    pedido): o título (saudação no Visão geral,
    o nome da seção nas outras), a data, a chave do tema, o olho e o sino. O conteúdo vai até 1360px, centrado. O
    `Cabecalho` do celular é `lg:hidden`. Fora do `/portal` o miolo (telas claras do celular) vira uma folha branca
    de canto redondo na mesa.
  - **Quatro seções**, com os endereços das abas do celular para um link valer nas duas formas: Visão geral (sem
    `aba`), Aportes (`?aba=extrato`), Simular (`?aba=simular`) e Obra (`?aba=obras`). `?aba=perfil` cai no Visão
    geral. `AbasDoDesktop` troca no lugar por `abrirAba`, com `hidden` nas outras.
  - **Visão geral** (`VisaoGeral`), grade de 8 + 4 colunas: na primeira dobra, o patrimônio com o rendimento, o
    filtro (`?e=`, `FiltroDaMesa`) e o gráfico do saldo (`GraficoDoPatrimonio`: SVG no tamanho real por
    `ResizeObserver`, curva monótona, eixo do zero, cada aporte um anel na linha, linha em ouro que se desenha uma
    vez — o único movimento de enfeite —, leitura por ponteiro e setas, 6M/12M/tudo), e ao lado o "Resumo da
    carteira" (aportado, rendimento, participação com o ao ano em juros simples, créditos) com o botão "Simular
    novo aporte". Depois, créditos dos últimos doze meses e onde está o capital; a obra e as últimas movimentações.
  - **Final e mensal (pedido de 18/12/2026: "se o lead tem 2 tipos de contrato... um seletor de final e mensal",
    "mesma coisa no mobile", "um de linha pra final e um mensal de barras... lembre que são contratos
    diferentes"):** quem tem as duas modalidades ganha um seletor Final | Mensal no canto direito de cima do
    gráfico, na mesa (`GraficoPorModalidade`) e no cartão do Início do celular (`AbaAporte`). Abre no Final. O
    Final é a linha do saldo só dos contratos `final` (`serieDoFinal` da `page.tsx`, um `apurarPosicao` só com
    eles); o Mensal são as barras do crédito de cada mês, só do `mensal` (na mesa, `GraficoDoMensal`; no
    celular, `GraficoRecebimentos`). Um não entra no outro. Com uma modalidade só, nada muda: o gráfico da mesa é
    o do patrimônio inteiro.
  - **Aportes** (`AportesDaMesa`): o extrato em `<table>` com duas vistas (aportes por ano com subtotal; créditos),
    e ao lado os aportes somados por ano e o atalho para Simular.
  - **Simular** (`SimuladorDaMesa`, pedido de 14/12/2026: "módulo próprio e bem bonitão"): à esquerda "Monte o
    aporte" (contrato, valor digitado ou na régua `regua-mesa`, um `<input type="range">` de 50 mil a 1 mi com os
    degraus de participação marcados, e atalhos); à direita a resposta **ao vivo**, sem botão de simular: o número
    principal, hoje × com o aporte em barras, participação, capital e prazo, e a escada de participação do contrato
    (`FAIXAS` da forma e do prazo dele) com o degrau alcançado e quanto falta para o próximo. A conta é `simular()`.
    **Registro:** `registrarSimulacao` roda quando o valor fica parado 1,5 s, a partir do piso, uma vez por
    contrato e valor e só depois que a pessoa mexeu (o valor de partida, 100 mil, não conta); "Quero fazer este
    aporte" registra na hora se ainda não registrou, marca o interesse e abre o `WHATSAPP` de `dialogo-aporte.tsx`:
    desde 18/12/2026, a pedido, o da Fernanda, do comercial (`5547992864926`, o mesmo do site da Amaan). É o
    mesmo link do "Fazer aporte" do celular.
  - **Obra** (`ObraDaMesa`): o nome, o estado, o local e o seletor no alto; com fotos, a galeria (`GaleriaDaMesa`,
    tela cheia pela `/galeria/<id>`) ao lado do andamento da incorporação, e a descrição num painel embaixo;
    sem fotos, a descrição toma o lugar da galeria. Sem datas nem cronograma. Depois, etapas e documentos.
  - A página busca uma vez e monta as duas formas: a árvore do celular em `lg:hidden` e a `MesaDoDesktop`
    (`painel-do-desktop.tsx`) em `hidden lg:block`. **Num celular a mesa nem é montada:** `ehCelular`
    (`lib/portal/aparelho.ts`, pelo `User-Agent` com o `userAgent` do `next/server`) desliga a `MesaDoDesktop`, a
    consulta `getObra` e, no layout, a barra lateral e o topo (`comDesktop` da `Moldura`). Só `mobile` conta:
    tablet e iPad recebem as duas formas. A emulação de celular do painel do navegador do app troca o
    `navigator.userAgent` mas não o cabeçalho, então lá a mesa continua no HTML; confira com um celular de
    verdade. O `loading.tsx` do `/portal` tem as duas formas.
- **Movimento, toque e foco (desde 25/11/2026, skill de taste + Web Interface Guidelines):** a resposta de cada peça
  mora em utilitários do `globals.css`, nunca escrita à mão no componente:
  - `toque` em todo botão. Sobe 1px no hover (só ponteiro fino), afunda 1px e 98,5% no press, 150/120/90ms, curva
    `--ease-ui`. Tire os outros `transition-*` do elemento. Nunca o use em peça posicionada por `-translate-*`.
  - `toque-cartao` no cartão que é link: sobe 2px e encolhe a 99,5% no press. A borda escurece com
    `hover:border-zinc-300`.
  - `toque-foto` na foto dentro de link ou `group`: 1.03 dentro da moldura `overflow-hidden`.
  - `alvo-de-toque` leva a 44px o controle menor (`::after`; o elemento precisa ser posicionado).
  - `animate-abrir` é o painel que abre em 200ms.
  - Linha de lista sem `toque` responde por cor: hover em 150ms e `active:bg-*` no press.
  - O realce de toque do WebKit está desligado, então todo controle precisa de estado `:active`.
  - O foco de reserva e o `touch-action` ficam em `@layer base`. Fora de camada, eles venceriam os utilitários.
  - Nada sobe ou aparece com o scroll, nada inclina nem brilha sob o cursor, e o laço de enfeite do login saiu.
  - Diálogo e faixa com rolagem própria levam `data-lenis-prevent` / `data-lenis-prevent-horizontal`.
  - A `Moldura` tem o "Pular para o conteúdo" (`#conteudo`).
  - Os valores ocultos vão por `MarcaDeValoresOcultos`: script `text/plain` no cliente, como no guia
    `preventing-flash-before-hydration.md`.
  - Os gráficos usam `touch-pan-y`.
  - Escala de raio: cartão `rounded-3xl md:rounded-[20px]`, botão e chip `rounded-full`, campo `rounded-xl`.
- **Vidro azul (`.vidro-azul`, `globals.css`, pedido de 17/12/2026):** o botão "Ver retrospectiva" do Início do
  celular (`BotaoRetrospectiva`) é uma cápsula azul de vidro líquido com o texto no meio, sem ouro e sem seta. A
  mecânica é a do botão da LP `arck1pro.amaan.com.br`: corpo em degradê (do `azul` clareado pelo `ceu` até o `marinho`), aro de luz
  de 1px recortado por máscara no `::before` e um reflexo que atravessa a cada 5 s no `::after`, parado com
  movimento reduzido. O foco é o contorno da base, e não `ring`: o `ring` é sombra e apagaria a do vidro.
- Arquivo grande é aceito quando é uma coisa só (`lib/admin/tabelas.ts`, `app/admin/acoes.ts`,
  `app/admin/(painel)/[tabela]/page.tsx` com quase mil linhas). Não divida fora do escopo.

## 5. Comandos

| Comando | Para quê | Cuidado |
|---|---|---|
| `npm run dev` | servidor de desenvolvimento | quase sempre já está de pé; a porta varia (o AmaanOffice também usa a 3000). Confira de quem é a porta antes de testar. |
| `npm run lint` | ESLint (`eslint-config-next`) | seguro |
| `npx tsc --noEmit -p .` | tipos | seguro; reescreve `tsconfig.tsbuildinfo`, que o git ignora. `db/**/*.ts` fica fora. |
| `$env:NEXT_DIST_DIR='.next-verifica'; npm run build` | build de verificação | nunca `npm run build` puro com o dev de pé (ver `AGENTS.md`) |
| `node db/aplica.mjs db/<arquivo>.sql` | aplica um SQL | usa o `DATABASE_URL` do `.env`, que é produção |
| `node db/seed.mjs`, `db/senha.mjs`, `db/*-douglas.mjs`, `db/fotos-orfas.mjs`, `db/imagens-para-webp.mjs`, `node --experimental-strip-types db/push-teste.ts` | manutenção | todos leem o `.env` e tocam banco, Storage ou push reais |

Estado em 21/10/2026, às 15h, com as alterações em andamento na árvore: `npm run lint` sem erro nem aviso e
`npx tsc --noEmit -p .` sem erro.

## 6. Segurança e o que exige autorização

**O modelo de defesa, que precisa continuar verdadeiro:**
- O proxy fecha tudo, menos `PUBLICAS` (`/login`, `/admin/login`), `DE_MAQUINA` (`/api/`) e os estáticos do
  `matcher`. Rota nova sob `/api/` nasce sem a guarda do proxy e só serve para máquina, com tranca própria.
- A guarda real fica junto do dado: página, ação e rota conferem a sessão. A posse está na própria consulta
  (`where c.usuario_id = $1`, `exists (… contratos …)`). Id alheio dá 404, igual a id inexistente.
- Server Action é endpoint alcançável por POST: cada uma confere sessão e, no admin, o papel.
- Segredo só no servidor: `AUTH_SECRET`, `DATABASE_URL`, `SUPABASE_SECRET_KEY`, `VAPID_PRIVATE_KEY`, `N8N_API_KEY`,
  `N8N_WEBHOOK_SECRET`, `BLOG_API`. Segredo se compara com `timingSafeEqual`.
- Documento privado só pela rota `/arquivo`. Foto de obra sai assinada da consulta, válida por 1 h. O bucket
  `videos` é público.
- HTML de terceiro passa por `sanitizarHtml`. CSP e cabeçalhos ficam em `next.config.ts`; a lista de raízes com
  `Cache-Control: no-store` precisa incluir toda raiz nova com dado.

**Pontos fracos conhecidos, ainda não corrigidos:**
- As páginas de `admin/(painel)/` não conferem o papel; só o layout confere. O guia do Next
  (`01-app/02-guides/authentication.md`) avisa que o layout não roda de novo na navegação e não impede o resto da
  rota de renderizar.
- `trocarSenha` (perfil) e `sairDeTodos` (login) usam `lerSessao`, que não confere a `versao` no banco.
- O freio de tentativas vale por instância, porque fica na memória do processo.

**O banco.** O `.env` local aponta para o mesmo Neon da produção na Vercel. Não existe banco de desenvolvimento.
Script de `db/`, consulta avulsa e cadastro feito pelo `npm run dev` leem e gravam dado real de investidor.

**Só com pedido explícito do usuário naquela vez** (aprovação anterior não vale para a próxima):
- Qualquer acesso ao banco de produção, inclusive leitura: script de `db/`, consulta avulsa, ação com escrita
  disparada pelo dev.
- Migration ou qualquer SQL aplicado; criar tabela ou coluna que o usuário não especificou.
- Commit, push, merge, deploy e variáveis da Vercel.
- Instalar, remover ou atualizar dependência.
- Editar o `.env`, que também reinicia o dev. Ler ou copiar valor do `.env` ou do `vercel.txt`.
- Apagar dado ou arquivo: linha do banco, objeto do Storage (`db/fotos-orfas.mjs --apagar`), arquivo do repositório,
  `git reset`, `git clean`, `git checkout --`, `git stash`.
- Mandar push real, disparar aviso, criar ou remover fluxo no n8n.
- `npm run build` na pasta padrão.
- Mudar o comportamento do produto quando o pedido era documentação, análise ou revisão.
- Mexer em alteração de outra pessoa que ainda não foi commitada.

Nunca versione dado de investidor, contrato, PDF, planilha ou segredo.

## 7. Subagentes e como colaboram

Ficam em `.claude/agents/`, todos em Opus com esforço `xhigh`. Eles recebem este arquivo; o de cada um traz só o
papel, a área e o checklist. A sessão principal decide, fala com o usuário e é a única que faz commit, sempre a
pedido.

| Agente | Papel | Edita? |
|---|---|---|
| `code-reviewer` | revisa diff, commit ou branch: bugs, regressões, dinheiro e datas, legibilidade, fronteiras | não |
| `security-reviewer` | sessão, papel, posse, segredos, injeção, XSS, upload, rotas de máquina, integrações | não |
| `backend-engineer` | `lib/`, `acoes.ts`, rotas `route.ts`, `proxy.ts`, `next.config.ts`, `db/`; bugs de servidor | sim |
| `frontend-engineer` | `page.tsx` (composição), layouts, `loading.tsx`, componentes `.tsx`, `globals.css`, `public/`; bugs de tela | sim |

**Como colaborar:**
1. **Antes:** a sessão principal localiza os módulos e fecha o contrato entre servidor e tela (assinatura da ação,
   tipo do retorno, forma do dado). Mudança em sessão, papel, rota, upload, documento ou integração passa antes pelo
   `security-reviewer`, para avaliar o desenho.
2. **Durante:** os dois engenheiros podem trabalhar em paralelo só sobre o contrato fechado e nunca no mesmo
   arquivo. Quem precisa de mudança na área do outro pede pela sessão principal.
3. **Depois:** `code-reviewer` no diff inteiro, incluindo os arquivos novos. `security-reviewer` também, quando a
   mudança toca acesso, rota, arquivo, integração ou dado pessoal. Achado crítico ou alto volta ao dono do arquivo.
4. **Fechamento:** a sessão principal confere a verificação real (lint, `tsc`, a tela no dev), atualiza este arquivo
   se uma convenção mudou e relata o que foi e o que não foi verificado.

Nenhum agente acessa banco nenhum sem o pedido do usuário naquela vez, porque o único banco é o de produção.
