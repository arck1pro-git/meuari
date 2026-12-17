-- Quem abriu a retrospectiva do ano, e ate onde assistiu.
--
-- A retrospectiva (ver `app/(app)/portal/_componentes/retrospectiva.tsx`)
-- lembrava que ja tinha sido vista só no `localStorage` do aparelho, e o
-- painel nao sabia de nada: nem quem abriu, nem quem chegou ao "boas festas".
-- Pedido de 16/12/2026: metrificar no /admin quem viu e quem olhou a animacao
-- inteira.
--
-- **Uma linha por abertura**, e nao por pessoa: rever no computador depois do
-- celular, ou reabrir pelo `?retrospectiva`, é outra linha. "Quem viu" e "quem
-- assistiu toda" saem agrupando por pessoa (`lib/admin/retrospectivas.ts`).
--
-- **`vistas` guarda as telas alcancadas pela chave** (as de
-- `TELAS_DA_RETROSPECTIVA`, em `lib/portal/retrospectiva.ts`: `abertura`,
-- `ola`, `dias`... `cartao`), e nao por posicao: viagem, garagem e comparativo
-- saem do roteiro quando nao tem o que mostrar, e a tela 7 de uma pessoa seria
-- a 6 de outra. Pela chave, "quantos chegaram ao comparativo" é a mesma
-- pergunta para todo mundo. As telas só andam uma por vez, entao o tamanho do
-- array é tambem a posicao mais longe a que a pessoa chegou.
--
-- `concluida_em` marca a chegada a ultima tela, a final: é o "olhou toda".
-- Fica a primeira vez; voltar e avancar de novo nao move a marca.
--
-- Aditiva: só cria tabela e indice, nao altera nem apaga nada do que existe.

BEGIN;

CREATE TABLE IF NOT EXISTS retrospectivas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Quem. `SET NULL` e o nome a parte, como em `acessos` e `simulacoes`:
  -- apagar o usuario nao apaga o rastro, e "quem era" continua legivel.
  usuario_id    uuid REFERENCES usuarios (id) ON DELETE SET NULL,
  usuario_nome  text,
  -- O `sid` do cookie, para amarrar a abertura a sessao de `acessos`. Sem FK,
  -- pelo mesmo motivo de la: nao ha tabela de sessoes.
  sessao_id     uuid,

  -- De que ano é a retrospectiva, e nao em que ano foi aberta: a de 2026 abre
  -- ate 17/01/2027.
  ano           integer NOT NULL,

  -- Quantas telas o roteiro tinha nesta abertura: ate 10 (de 7 a 10, conforme
  -- saem viagem, garagem e comparativo).
  telas         integer NOT NULL,
  -- As telas alcancadas, pela chave, na ordem em que chegaram. A primeira ja
  -- entra na abertura, mandada pelo portal (`lib/portal/retrospectivas.ts`).
  vistas        text[] NOT NULL DEFAULT '{abertura}',
  -- Chegou a ultima tela.
  concluida_em  timestamptz,

  -- O aparelho, como em `acessos` (`lib/dispositivo.ts`).
  dispositivo   text,
  sistema       text,
  navegador     text,

  criado_em     timestamptz NOT NULL DEFAULT now()
);

-- A tela do painel abre num ano e agrupa por pessoa.
CREATE INDEX IF NOT EXISTS retrospectivas_ano ON retrospectivas (ano, usuario_id);

COMMIT;
