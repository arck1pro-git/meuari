import "server-only";
import { consultar } from "@/lib/db";
import type { Periodo } from "@/lib/admin/periodo";
import { semDemonstracao } from "@/lib/admin/demonstracao";

/**
 * As consultas da tela de Simulacoes do painel.
 *
 * A tabela `simulacoes` guarda **uma linha por "Simular"** no portal, com os
 * numeros que a pessoa viu naquele momento (ver `db/simulacoes.sql`). Tudo o
 * que a tela mostra é leitura direta ou agregacao disso — nada é recalculado:
 * a tabela de faixas muda com o produto, e a pergunta aqui é o que foi
 * mostrado, nao o que seria mostrado hoje.
 *
 * O recorte é o mesmo da tela de Acessos — periodo em dias de Brasilia e, se
 * houver, uma pessoa —, pelo mesmo motivo e com a mesma conversao de fuso
 * antes da comparacao (ver a nota em `lib/admin/acessos.ts`).
 */

const FUSO = "America/Sao_Paulo";

/** Teto de linhas na lista. Acima disso a tela avisa. */
export const TETO_DE_SIMULACOES = 300;

const RECORTE = `
  where s.criado_em >= ($1::date::timestamp at time zone $3)
    and s.criado_em <  (($2::date + 1)::timestamp at time zone $3)
    and ($4::uuid is null or s.usuario_id = $4)
    and ${semDemonstracao("s.usuario_id")}
`;

function valores(periodo: Periodo, usuario: string | null) {
  return [periodo.inicio, periodo.fim, FUSO, usuario];
}

export type ResumoDeSimulacoes = {
  simulacoes: number;
  pessoas: number;
  aporteMedio: number;
  aporteTotal: number;
  /** Simulacoes seguidas do clique em "Falar com comercial". */
  comInteresse: number;
};

export async function resumoDeSimulacoes(
  periodo: Periodo,
  usuario: string | null,
): Promise<ResumoDeSimulacoes> {
  const [linha] = await consultar<ResumoDeSimulacoes>(
    `select count(*)::int as simulacoes,
            count(distinct s.usuario_id)::int as pessoas,
            coalesce(avg(s.aporte), 0)::float8 as "aporteMedio",
            coalesce(sum(s.aporte), 0)::float8 as "aporteTotal",
            (count(*) filter (where s.interesse_em is not null))::int
              as "comInteresse"
       from simulacoes s
       ${RECORTE}`,
    valores(periodo, usuario),
  );

  return (
    linha ?? {
      simulacoes: 0,
      pessoas: 0,
      aporteMedio: 0,
      aporteTotal: 0,
      comInteresse: 0,
    }
  );
}

export type FatiaPorObra = {
  rotulo: string;
  simulacoes: number;
  pessoas: number;
};

/** Sobre qual obra se simula, e por quantas pessoas diferentes. */
export async function porObra(
  periodo: Periodo,
  usuario: string | null,
): Promise<FatiaPorObra[]> {
  return consultar<FatiaPorObra>(
    `select coalesce(s.empreendimento, 'Sem obra') as rotulo,
            count(*)::int as simulacoes,
            count(distinct s.usuario_id)::int as pessoas
       from simulacoes s
       ${RECORTE}
      group by 1
      order by 2 desc, 1`,
    valores(periodo, usuario),
  );
}

export type FatiaPorValor = {
  aporte: number;
  simulacoes: number;
  pessoas: number;
};

/**
 * Os valores mais testados. Seis, e nao todos: os atalhos da tela (50, 100,
 * 250 e 500 mil) concentram a maior parte, e o que interessa é ver quais deles
 * — e se algum valor digitado a mao aparece entre eles.
 */
export async function porValor(
  periodo: Periodo,
  usuario: string | null,
): Promise<FatiaPorValor[]> {
  return consultar<FatiaPorValor>(
    `select s.aporte::float8 as aporte,
            count(*)::int as simulacoes,
            count(distinct s.usuario_id)::int as pessoas
       from simulacoes s
       ${RECORTE}
      group by 1
      order by 2 desc, 1 desc
      limit 6`,
    valores(periodo, usuario),
  );
}

export type LinhaDeSimulacao = {
  id: string;
  usuarioId: string | null;
  usuarioNome: string | null;
  /** Ja no fuso de Brasilia pelo `to_char` — ver `sessoesDeAcesso`. */
  dia: string;
  hora: string;
  empreendimento: string | null;
  forma: "mensal" | "final";
  prazoMeses: number;
  aporte: number;
  capitalAtual: number;
  capitalTotal: number;
  taxaAtual: number;
  taxa: number;
  subiu: boolean;
  mensalAtual: number;
  mensalTotal: number;
  retornoTotal: number;
  /** Clicou em "Falar com comercial" depois do resultado. */
  interesse: boolean;
};

export async function simulacoesRecentes(
  periodo: Periodo,
  usuario: string | null,
): Promise<LinhaDeSimulacao[]> {
  return consultar<LinhaDeSimulacao>(
    `select s.id::text as id,
            s.usuario_id::text as "usuarioId",
            s.usuario_nome as "usuarioNome",
            to_char(s.criado_em at time zone $3, 'YYYY-MM-DD') as dia,
            to_char(s.criado_em at time zone $3, 'HH24:MI') as hora,
            s.empreendimento,
            s.forma,
            s.prazo_meses as "prazoMeses",
            s.aporte::float8 as aporte,
            s.capital_atual::float8 as "capitalAtual",
            s.capital_total::float8 as "capitalTotal",
            s.taxa_atual::float8 as "taxaAtual",
            s.taxa::float8 as taxa,
            s.subiu,
            s.mensal_atual::float8 as "mensalAtual",
            s.mensal_total::float8 as "mensalTotal",
            s.retorno_total::float8 as "retornoTotal",
            (s.interesse_em is not null) as interesse
       from simulacoes s
       ${RECORTE}
      order by s.criado_em desc
      limit ${TETO_DE_SIMULACOES}`,
    valores(periodo, usuario),
  );
}

/**
 * Quem aparece no filtro de pessoa. Sem recorte de periodo e só quem ja
 * simulou, pelos mesmos motivos de `pessoasComAcesso`.
 */
export async function pessoasComSimulacao(): Promise<
  { id: string; nome: string }[]
> {
  return consultar<{ id: string; nome: string }>(
    `select distinct s.usuario_id::text as id,
            coalesce(s.usuario_nome, 'Sem nome') as nome
       from simulacoes s
      where s.usuario_id is not null
        and ${semDemonstracao("s.usuario_id")}
      order by 2`,
  );
}
