import "server-only";
import { consultar } from "@/lib/db";
import { semDemonstracao } from "@/lib/admin/demonstracao";
import { TELAS_DA_RETROSPECTIVA, type ChaveDaTela } from "@/lib/portal/retrospectiva";

/**
 * As consultas da tela de Retrospectiva do painel: quem abriu a retrospectiva
 * do ano e quem assistiu ate o fim (pedido de 16/12/2026).
 *
 * A tabela `retrospectivas` guarda **uma linha por abertura** (ver
 * `db/retrospectivas.sql`); aqui tudo é agrupado por pessoa. Uma pessoa
 * "assistiu toda" quando alguma abertura dela chegou a tela final, a do
 * cartao (`TELA_FINAL`).
 *
 * Quem nao abriu tambem entra, para a lista responder as duas perguntas: os
 * investidores com aporte (contrato ou aditivo) ate dezembro do ano. É uma
 * aproximacao de quem tem retrospectiva — quem entrou em dezembro pode nao ter
 * rendido nada no ano, e entao ela nao abre (`montarRetrospectiva`) —, e a
 * tela diz isso.
 */

const FUSO = "America/Sao_Paulo";

/** Os anos com alguma abertura registrada, do mais recente para tras. */
export async function anosComRetrospectiva(): Promise<number[]> {
  const linhas = await consultar<{ ano: number }>(
    `select distinct ano from retrospectivas order by ano desc`,
  );
  return linhas.map((l) => l.ano);
}

export type PessoaDaRetrospectiva = {
  usuarioId: string;
  nome: string;
  /** Tinha aporte ate dezembro do ano: devia ter a retrospectiva. */
  comAporte: boolean;
  /** Quantas vezes abriu (reabrir pelo endereco ou noutro aparelho conta). */
  aberturas: number;
  /** A primeira abertura, ja no fuso de Brasilia. `null` = nunca abriu. */
  dia: string | null;
  hora: string | null;
  /** A tela mais longe a que chegou, em qualquer abertura. */
  ultimaTela: ChaveDaTela | null;
  /** Quantas telas tinha o roteiro dessa abertura (sem viagem, garagem ou comparativo, menos). */
  telas: number | null;
  /** A posicao dessa tela no roteiro dela: "chegou a 5 de 7". */
  alcance: number | null;
  /** Chegou a tela final, a do cartao. */
  assistiuToda: boolean;
  /** Da abertura a chegada na tela final, na primeira vez que chegou. */
  segundosAteOFim: number | null;
  /** Os aparelhos em que abriu, pelo slug de `acessos` (`mobile`…). */
  aparelhos: string[];
};

/**
 * Uma linha por pessoa: os investidores com aporte ate dezembro do ano, mais
 * quem abriu sem estar nessa conta (nao deveria haver, mas abriu e conta).
 *
 * A tela mais longe sai da abertura com mais telas alcancadas: as telas só
 * andam uma por vez, entao o tamanho de `vistas` é a posicao, e o ultimo item
 * dele é a tela.
 */
export async function pessoasDaRetrospectiva(
  ano: number,
): Promise<PessoaDaRetrospectiva[]> {
  return consultar<PessoaDaRetrospectiva>(
    `with aberturas as (
       select r.usuario_id,
              max(r.usuario_nome) as nome,
              count(*)::int as aberturas,
              min(r.criado_em) as primeira,
              (array_agg(r.vistas[cardinality(r.vistas)]
                 order by cardinality(r.vistas) desc, r.criado_em))[1] as ultima_tela,
              (array_agg(r.telas
                 order by cardinality(r.vistas) desc, r.criado_em))[1] as telas,
              max(cardinality(r.vistas))::int as alcance,
              bool_or(r.concluida_em is not null) as assistiu_toda,
              (array_agg(extract(epoch from r.concluida_em - r.criado_em)
                 order by r.concluida_em)
                 filter (where r.concluida_em is not null))[1] as segundos_ate_o_fim,
              array_agg(distinct coalesce(r.dispositivo, 'desconhecido')) as aparelhos
         from retrospectivas r
        where r.ano = $1
          and r.usuario_id is not null
          and ${semDemonstracao("r.usuario_id")}
        group by r.usuario_id
     ),
     com_aporte as (
       select u.id, u.nome
         from usuarios u
        where u.tipo = 'investidor'
          and ${semDemonstracao("u.id")}
          and (exists (select 1 from contratos c
                        where c.usuario_id = u.id
                          and c.data <= make_date($1, 12, 31))
               or exists (select 1 from aditivos a
                            join contratos c on c.id = a.contrato_id
                           where c.usuario_id = u.id
                             and a.data <= make_date($1, 12, 31)))
     )
     select coalesce(i.id, a.usuario_id)::text as "usuarioId",
            coalesce(i.nome, a.nome, 'Sem nome') as nome,
            (i.id is not null) as "comAporte",
            coalesce(a.aberturas, 0) as aberturas,
            to_char(a.primeira at time zone $2, 'YYYY-MM-DD') as dia,
            to_char(a.primeira at time zone $2, 'HH24:MI') as hora,
            a.ultima_tela as "ultimaTela",
            a.telas,
            a.alcance,
            coalesce(a.assistiu_toda, false) as "assistiuToda",
            round(a.segundos_ate_o_fim)::int as "segundosAteOFim",
            coalesce(a.aparelhos, '{}') as aparelhos
       from com_aporte i
       full join aberturas a on a.usuario_id = i.id
      order by (a.usuario_id is null), a.primeira desc nulls last, 2`,
    [ano, FUSO],
  );
}

export type TelaDoFunil = {
  chave: ChaveDaTela;
  nome: string;
  /** Pessoas diferentes que chegaram a esta tela, em qualquer abertura. */
  pessoas: number;
};

/**
 * Ate onde as pessoas chegaram: quantas alcancaram cada tela, na ordem do
 * roteiro. A primeira é quem abriu; a ultima, quem assistiu tudo. A viagem, a
 * garagem e o comparativo contam só quem os teve no roteiro (as duas saem
 * quando o rendimento nao paga nem o destino nem o veiculo mais barato; o
 * comparativo, quando o mercado nao responde).
 */
export async function funilDaRetrospectiva(ano: number): Promise<TelaDoFunil[]> {
  const linhas = await consultar<{ chave: string; pessoas: number }>(
    `select v.chave, count(distinct r.usuario_id)::int as pessoas
       from retrospectivas r
       cross join lateral unnest(r.vistas) as v(chave)
      where r.ano = $1
        and r.usuario_id is not null
        and ${semDemonstracao("r.usuario_id")}
      group by v.chave`,
    [ano],
  );
  const porChave = new Map(linhas.map((l) => [l.chave, l.pessoas]));
  return TELAS_DA_RETROSPECTIVA.map(({ chave, nome }) => ({
    chave,
    nome,
    pessoas: porChave.get(chave) ?? 0,
  }));
}
