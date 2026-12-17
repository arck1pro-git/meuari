import "server-only";
import { consultar } from "@/lib/db";
import { contextoDaRequisicao } from "@/lib/dispositivo";
import { TELA_FINAL, TELAS_DA_RETROSPECTIVA } from "@/lib/portal/retrospectiva";
import type { Sessao } from "@/lib/sessao";

/**
 * Guarda quem abriu a retrospectiva do ano e ate que tela chegou (pedido de
 * 16/12/2026: ver no /admin quem viu e quem olhou a animacao inteira). A
 * tabela é `retrospectivas` (ver `db/retrospectivas.sql`); a leitura,
 * `lib/admin/retrospectivas.ts`.
 *
 * Vale a regra de `lib/acessos.ts` e de `lib/portal/simulacoes.ts`: **nunca
 * derruba a tela**. A retrospectiva é a animacao que a pessoa esta vendo, e
 * um registro que falha nao pode interrompe-la. Erro vai para o log e a funcao
 * devolve `null` (ou nada).
 *
 * Tudo aqui vem do navegador, entao a forma é conferida antes do banco: o ano
 * e o tamanho do roteiro sao inteiros num intervalo, a chave da tela tem de
 * estar em `TELAS_DA_RETROSPECTIVA`, e o id só vale com o dono na condicao.
 */

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CHAVES = new Set<string>(TELAS_DA_RETROSPECTIVA.map((t) => t.chave));

const inteiroEntre = (valor: unknown, min: number, max: number) =>
  typeof valor === "number" && Number.isInteger(valor) && valor >= min && valor <= max;

/**
 * Grava a abertura e devolve o id da linha — ou `null` se nao gravou.
 *
 * So investidor: a retrospectiva é dele, e uma abertura de outro tipo de
 * conta so poria ruido na conta do painel.
 *
 * Abertura repetida da mesma sessao e do mesmo ano em poucos segundos devolve
 * a linha que ja existe, como em `registrarAcesso`: o efeito que chama esta
 * funcao roda de novo na recarga a quente do dev e na remontagem que o Next faz
 * ao recuperar o foco, e cada vez viraria uma abertura a mais no painel.
 */
export async function gravarAberturaDaRetrospectiva(
  sessao: Sessao,
  dados: { ano: unknown; telas: unknown },
): Promise<string | null> {
  if (sessao.tipo !== "investidor") return null;
  if (!inteiroEntre(dados.ano, 2020, 2100)) return null;
  if (!inteiroEntre(dados.telas, 1, TELAS_DA_RETROSPECTIVA.length)) return null;

  try {
    const contexto = await contextoDaRequisicao();

    const [linha] = await consultar<{ id: string | null }>(
      `with recente as (
         select id from retrospectivas
          where usuario_id = $1
            and ano = $4
            and sessao_id is not distinct from $3::uuid
            and criado_em > now() - interval '5 seconds'
          order by criado_em desc
          limit 1
       ), nova as (
         insert into retrospectivas
           (usuario_id, usuario_nome, sessao_id, ano, telas,
            dispositivo, sistema, navegador, vistas)
         select $1, $2, $3, $4, $5, $6, $7, $8, $9::text[]
          where not exists (select 1 from recente)
         returning id
       )
       select coalesce((select id from nova), (select id from recente))::text as id`,
      [
        sessao.id,
        sessao.nome,
        sessao.sid ?? null,
        dados.ano,
        dados.telas,
        contexto.dispositivo,
        contexto.sistema,
        contexto.navegador,
        // A primeira tela ja foi vista ao abrir. Vem da lista, e nao do
        // default da coluna: o roteiro mudou de primeira tela mais de uma vez.
        [TELAS_DA_RETROSPECTIVA[0].chave],
      ],
    );

    return linha?.id ?? null;
  } catch (erro) {
    console.error("[retrospectivas] nao gravou a abertura:", erro);
    return null;
  }
}

/**
 * Anota que a pessoa chegou a mais uma tela. Na final (`TELA_FINAL`), marca a
 * retrospectiva como assistida ate o fim.
 *
 * A tela entra no array uma vez só (voltar e avancar de novo nao repete), e a
 * marca de conclusao fica a da primeira chegada. `usuario_id` na condicao
 * porque o id viaja pelo navegador: sem ele alguem poderia anotar tela na
 * linha de outra pessoa.
 */
export async function anotarTelaDaRetrospectiva(
  sessao: Sessao,
  dados: { id: unknown; chave: unknown },
): Promise<void> {
  if (typeof dados.id !== "string" || !UUID.test(dados.id)) return;
  if (typeof dados.chave !== "string" || !CHAVES.has(dados.chave)) return;

  try {
    await consultar(
      `update retrospectivas
          set vistas = case when $3::text = any(vistas) then vistas
                            else array_append(vistas, $3::text) end,
              concluida_em = case when $3::text = $4::text
                                  then coalesce(concluida_em, now())
                                  else concluida_em end
        where id = $1 and usuario_id = $2`,
      [dados.id, sessao.id, dados.chave, TELA_FINAL],
    );
  } catch (erro) {
    console.error("[retrospectivas] nao anotou a tela:", erro);
  }
}
