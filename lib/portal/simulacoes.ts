import "server-only";
import { consultar } from "@/lib/db";
import { getContratosParaSimular } from "@/lib/portal/dados";
import { simular } from "@/lib/portal/simulacao";
import type { Sessao } from "@/lib/sessao";

/**
 * Guarda o que o investidor simulou.
 *
 * Vale aqui a regra de `lib/acessos.ts`: **nunca derruba a tela**. A
 * simulacao é sinal para quem vende — fulano olhou quanto renderiam 250 mil —,
 * e sinal que falha ao ser gravado nao pode custar a resposta que a pessoa
 * veio ver. Erro vai para o log e a funcao devolve `null`.
 *
 * **A conta é refeita aqui.** O navegador manda só o contrato e o valor;
 * taxa, faixa alcancada e renda saem de `simular()` de novo, sobre o contrato
 * lido do banco. A linha nunca depende de numero que veio de fora.
 *
 * **A posse esta na consulta.** O contrato vem de
 * `getContratosParaSimular(sessao.id)`, que ja filtra pela pessoa: id de
 * contrato alheio simplesmente nao é encontrado, e nada é gravado.
 */

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O mesmo teto do campo da tela. Acima disso é lixo, nao aporte. */
const APORTE_TETO = 999_999_999;

/** Grava a simulacao e devolve o id da linha — ou `null` se nao gravou. */
export async function gravarSimulacao(
  sessao: Sessao,
  dados: { contratoId: unknown; aporte: unknown },
): Promise<string | null> {
  // Tudo aqui vem do navegador: confere a forma antes de ir ao banco.
  if (typeof dados.contratoId !== "string" || !UUID.test(dados.contratoId)) {
    return null;
  }
  if (typeof dados.aporte !== "number" || !Number.isFinite(dados.aporte)) {
    return null;
  }
  const aporte = Math.round(dados.aporte);
  if (aporte <= 0 || aporte > APORTE_TETO) return null;

  try {
    const contrato = (await getContratosParaSimular(sessao.id)).find(
      (c) => c.id === dados.contratoId,
    );
    if (!contrato) return null;

    const s = simular({ contrato, aporte });

    const [linha] = await consultar<{ id: string }>(
      `insert into simulacoes
         (usuario_id, usuario_nome, sessao_id,
          contrato_id, empreendimento_id, empreendimento,
          aporte, forma, prazo_meses, capital_atual, taxa_atual,
          taxa, subiu, capital_total, renda_mensal, mensal_atual,
          mensal_total, retorno_total)
       values ($1, $2, $3,
               $4, $5, $6,
               $7, $8, $9, $10, $11,
               $12, $13, $14, $15, $16,
               $17, $18)
       returning id`,
      [
        sessao.id,
        sessao.nome,
        sessao.sid ?? null,
        contrato.id,
        contrato.empreendimentoId,
        contrato.empreendimento,
        s.aporte,
        s.forma,
        s.prazo,
        contrato.capital,
        contrato.taxa,
        s.taxa,
        s.subiu,
        s.capitalTotal,
        s.rendaMensal,
        s.mensalDoContrato,
        s.mensalTotal,
        s.retornoTotal,
      ],
    );

    return linha?.id ?? null;
  } catch (erro) {
    console.error("[simulacoes] nao gravou:", erro);
    return null;
  }
}

/**
 * Marca que, depois do resultado, a pessoa foi falar com o comercial.
 *
 * `coalesce`: o primeiro clique vale, e clicar de novo nao move a marca.
 * `usuario_id` na condicao porque o id viaja pelo navegador — sem isso alguem
 * poderia carimbar interesse na simulacao de outra pessoa.
 */
export async function marcarInteresse(
  sessao: Sessao,
  id: unknown,
): Promise<void> {
  if (typeof id !== "string" || !UUID.test(id)) return;

  try {
    await consultar(
      `update simulacoes
          set interesse_em = coalesce(interesse_em, now())
        where id = $1 and usuario_id = $2`,
      [id, sessao.id],
    );
  } catch (erro) {
    console.error("[simulacoes] nao marcou interesse:", erro);
  }
}
