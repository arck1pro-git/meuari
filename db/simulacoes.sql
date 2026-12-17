-- Toda simulacao feita no portal, amarrada a quem a fez.
--
-- O simulador respondia e esquecia: a conta corria no navegador e numero
-- nenhum ficava. Para quem vende, cada simulacao é um sinal — fulano olhou
-- quanto renderiam 250 mil na terca a noite —, e sinal que nao se guarda nao
-- se usa.
--
-- **Uma linha por "Simular".** Alterar o valor e simular de novo é outra
-- linha: a sequencia de valores que a pessoa tentou diz mais do que o ultimo.
--
-- **A conta é refeita no servidor.** O navegador manda só o contrato e o
-- valor; taxa, faixa alcancada e renda saem de `lib/portal/simulacao.ts` de
-- novo antes de gravar, para a linha nunca depender de numero que veio de
-- fora.
--
-- **Os resultados ficam copiados na linha**, e nao sao recalculados na
-- leitura: a tabela de faixas muda com o produto, e a pergunta do painel é
-- "o que a pessoa viu naquele dia", nao "o que ela veria hoje".
--
-- `interesse_em` marca o clique em "Falar com comercial" depois do resultado:
-- a simulacao que virou intencao.
--
-- Aditiva: só cria tabela e indices, nao altera nem apaga nada do que existe.

BEGIN;

CREATE TABLE IF NOT EXISTS simulacoes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Quem. `SET NULL` e o nome a parte, como em `acessos`: apagar o usuario
  -- nao apaga o rastro, e "quem era" continua legivel.
  usuario_id        uuid REFERENCES usuarios (id) ON DELETE SET NULL,
  usuario_nome      text,
  -- O `sid` do cookie: amarra a simulacao a sessao de `acessos`. Sem FK, pelo
  -- mesmo motivo de la — nao ha tabela de sessoes.
  sessao_id         uuid,

  -- Sobre o que. O nome da obra fica copiado pelo mesmo motivo do nome da
  -- pessoa.
  contrato_id       uuid REFERENCES contratos (id) ON DELETE SET NULL,
  empreendimento_id uuid REFERENCES empreendimentos (id) ON DELETE SET NULL,
  empreendimento    text,

  -- A pergunta.
  aporte            numeric(14,2) NOT NULL,

  -- O contrato como estava no momento: a forma e o prazo que o aditivo
  -- segue, o capital ja aportado e a participacao vigente.
  forma             text NOT NULL CHECK (forma IN ('mensal', 'final')),
  prazo_meses       integer NOT NULL,
  capital_atual     numeric(14,2) NOT NULL,
  taxa_atual        numeric(8,6) NOT NULL,

  -- A resposta, como a pessoa viu.
  taxa              numeric(8,6) NOT NULL,   -- a que passa a valer
  subiu             boolean NOT NULL,        -- a soma cruzou uma faixa
  capital_total     numeric(14,2) NOT NULL,  -- capital atual + aporte
  renda_mensal      numeric(14,2) NOT NULL,  -- do aditivo sozinho, por mes
  mensal_atual      numeric(14,2) NOT NULL,  -- o contrato paga hoje (0 no final)
  mensal_total      numeric(14,2) NOT NULL,  -- com o aporte (0 no final)
  retorno_total     numeric(14,2) NOT NULL,  -- do aditivo, no prazo inteiro

  -- Clicou em "Falar com comercial" depois do resultado. O primeiro clique
  -- vale; os seguintes nao movem a marca.
  interesse_em      timestamptz,

  criado_em         timestamptz NOT NULL DEFAULT now()
);

-- "O que simularam hoje", que é como a tela abre.
CREATE INDEX IF NOT EXISTS simulacoes_recentes ON simulacoes (criado_em DESC);
-- "O que fulano simulou", o filtro por pessoa.
CREATE INDEX IF NOT EXISTS simulacoes_usuario  ON simulacoes (usuario_id, criado_em DESC);

COMMIT;
