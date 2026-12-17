-- O que a pessoa fez dentro de cada tela: onde tocou, em que botao e quanto
-- assistiu de um video. Mais a profundidade de rolagem de cada tela aberta.
--
-- `acessos` diz que a tela foi aberta e por quanto tempo. Faltava o resto do
-- que o painel precisa para responder "o que interessa a esta pessoa": os
-- botoes que ela aperta, o mapa de calor de cada tela e o tempo do video do
-- fundador (pedido de 17/12/2026: "quero que metrifique tudo").
--
-- **Uma linha por toque, e uma por video em cada tela aberta.** O toque é
-- gravado com a posicao em fracao (0 a 1): x sobre a largura da janela, y
-- sobre a altura da pagina inteira. Fracao e nao pixel porque o mapa de calor
-- junta aparelhos de tamanhos diferentes. O video é uma linha só por tela,
-- atualizada com o maior tempo relatado (indice unico abaixo): o navegador
-- manda o acumulado, e reenviar nao soma duas vezes.
--
-- **Pendurada em `acessos`.** Rota, secao, aparelho, largura e a pessoa saem
-- do `join` pelo `acesso_id`, e nao sao repetidos aqui: menos texto vindo do
-- navegador, e o aparelho é o que o servidor leu do `user-agent`. Evento sem
-- tela valida da mesma sessao nao entra (ver `registrarEventos`).
--
-- **`ON DELETE CASCADE`**, ao contrario de `acessos`: isto nao é trilha de
-- auditoria, é perfil de uso. Apagar a pessoa apaga o que ela clicou.
--
-- **O que nunca entra:** o valor digitado num campo, o texto de documento, o
-- endereco de um arquivo e numero nenhum (os digitos viram "#", no navegador e
-- de novo no servidor). O rotulo do botao é a chave `data-metrica` quando ha,
-- senao o texto curto que a pessoa leu.
--
-- Aditiva: cria uma tabela, uma coluna anulavel em `acessos` e indices.

BEGIN;

CREATE TABLE IF NOT EXISTS eventos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- A tela em que aconteceu. Dela vem todo o contexto.
  acesso_id        uuid NOT NULL REFERENCES acessos (id) ON DELETE CASCADE,
  -- Copiados de `acessos` para o freio de volume e o filtro por pessoa sem
  -- `join`. Saem do cookie no servidor, nunca do corpo da requisicao.
  sessao_id        uuid NOT NULL,
  usuario_id       uuid REFERENCES usuarios (id) ON DELETE CASCADE,

  tipo             text NOT NULL CHECK (tipo IN ('toque', 'video')),

  -- O que foi tocado, ou qual video. Curto e saneado no servidor.
  alvo             text,
  -- De onde saiu o rotulo: a chave `data-metrica`, o texto lido ou só o papel
  -- do elemento ("link", "botao", "campo"). O painel mostra a chave com mais
  -- confianca que o texto.
  origem           text CHECK (origem IN ('chave', 'texto', 'papel')),

  -- O toque. Fracao de 0 a 1; `altura` é a da pagina inteira, em px, para o
  -- mapa de calor saber a proporcao da tela.
  x                real CHECK (x BETWEEN 0 AND 1),
  y                real CHECK (y BETWEEN 0 AND 1),
  largura          integer,
  altura           integer,

  -- O video: quanto foi visto, em ms de trechos distintos (rever o mesmo
  -- trecho nao soma), a duracao e se chegou ao fim.
  video_ms         integer,
  video_duracao_ms integer,
  video_fim        boolean,

  criado_em        timestamptz NOT NULL DEFAULT now(),
  atualizado_em    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS eventos_recentes ON eventos (criado_em DESC);
CREATE INDEX IF NOT EXISTS eventos_usuario ON eventos (usuario_id, criado_em DESC);
-- O freio de volume conta por sessao nos ultimos minutos.
CREATE INDEX IF NOT EXISTS eventos_sessao ON eventos (sessao_id, criado_em);
CREATE INDEX IF NOT EXISTS eventos_acesso ON eventos (acesso_id);
-- Um video por tela aberta: o relato seguinte atualiza a mesma linha.
CREATE UNIQUE INDEX IF NOT EXISTS eventos_video_por_tela
  ON eventos (acesso_id, alvo) WHERE tipo = 'video';

-- Ate onde a pessoa rolou a tela, de 0 (nao rolou) a 1 (chegou ao pe). Vem no
-- mesmo envio do tempo visivel, e guarda o maior valor relatado.
ALTER TABLE acessos ADD COLUMN IF NOT EXISTS rolagem real
  CHECK (rolagem BETWEEN 0 AND 1);

COMMIT;
