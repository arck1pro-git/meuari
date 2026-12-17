import "server-only";
import { consultar } from "@/lib/db";
import type { Periodo } from "@/lib/admin/periodo";
import { semDemonstracao } from "@/lib/admin/demonstracao";
import { GRADE, type Forma } from "@/lib/admin/telas";

/**
 * As consultas da telemetria da tela de Acessos: o calendario do mes, o tempo
 * em cada tela, os toques, o mapa de calor, os videos, os downloads e o que
 * interessa a cada pessoa (pedido de 17/12/2026).
 *
 * Mesmo recorte de `lib/admin/acessos.ts` — periodo em dias de Brasilia e, se
 * houver, uma pessoa —, com os limites convertidos para `timestamptz` antes da
 * comparacao, para os indices por `criado_em` valerem.
 *
 * **O painel tem de abrir antes da migracao.** `eventos` e a coluna `rolagem`
 * nascem em `db/eventos.sql`; `retrospectivas`, em `db/retrospectivas.sql`.
 * Enquanto um banco nao tiver recebido o arquivo, a consulta que depende dele
 * devolve vazio e avisa (`Opcional`), em vez de derrubar a tela inteira.
 */

const FUSO = "America/Sao_Paulo";

/**
 * A rota com todo id trocado por `:id`: uma tela por tipo, nao por obra. O id
 * é uuid nas telas do portal e numero nos artigos (`/portal/sugestoes/123`).
 */
const TELA = `regexp_replace(regexp_replace(a.rota,
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', ':id', 'gi'),
  '/[0-9]+(/|$)', '/:id\\1', 'g')`;

/*
 * Celular ou mesa, pela largura da janela que o navegador mandou. Sem ela
 * (linha antiga), pelo aparelho que o `user-agent` declarou. O corte é o `lg`
 * do Tailwind: abaixo dele o portal é o do celular, acima é a mesa.
 */
const FORMA = `case when coalesce(a.largura,
    case when a.dispositivo = 'desktop' then 1280 else 390 end) >= 1024
  then 'mesa' else 'celular' end`;

/*
 * O dia vai da meia-noite a meia-noite de Brasilia. O `::timestamp` antes do
 * `at time zone` é o que garante isso: sem ele, o Postgres le a `date` como
 * `timestamptz` no fuso da sessao (GMT no Neon), e o "dia 17" comecava as 18h
 * do dia 16.
 */
const RECORTE_ACESSOS = `
  where a.criado_em >= ($1::date::timestamp at time zone $3)
    and a.criado_em <  (($2::date + 1)::timestamp at time zone $3)
    and ($4::uuid is null or a.usuario_id = $4)
    and ${semDemonstracao("a.usuario_id")}
`;

const RECORTE_EVENTOS = `
  where e.criado_em >= ($1::date::timestamp at time zone $3)
    and e.criado_em <  (($2::date + 1)::timestamp at time zone $3)
    and ($4::uuid is null or e.usuario_id = $4)
    and ${semDemonstracao("e.usuario_id")}
`;

function valores(periodo: Periodo, usuario: string | null) {
  return [periodo.inicio, periodo.fim, FUSO, usuario];
}

/** O resultado de uma consulta que depende de uma migracao. */
export type Opcional<T> = { dado: T; semTabela: boolean };

/**
 * Roda a consulta e, se a tabela ou a coluna ainda nao existir neste banco,
 * devolve o vazio com o aviso. Qualquer outro erro segue para o `error.tsx`,
 * como nas outras consultas do painel.
 */
export async function opcional<T>(
  consulta: Promise<T>,
  vazio: T,
): Promise<Opcional<T>> {
  try {
    return { dado: await consulta, semTabela: false };
  } catch (erro) {
    const { code, message } = erro as { code?: string; message?: string };
    // 42P01: tabela que nao existe; 42703: coluna que nao existe. E só as das
    // migracoes: um erro de digitacao numa coluna nao vira "aplique o .sql".
    if (
      (code === "42P01" || code === "42703") &&
      MIGRACOES.some((nome) => message?.includes(nome))
    ) {
      return { dado: vazio, semTabela: true };
    }
    throw erro;
  }
}

/** As tabelas e colunas que podem faltar num banco atrasado. */
const MIGRACOES = ["eventos", "rolagem", "retrospectivas", "simulacoes"];

// -----------------------------------------------------------------------------
// O calendario do mes
// -----------------------------------------------------------------------------

export type DiaDoCalendario = {
  dia: string;
  sessoes: number;
  pessoas: number;
  telas: number;
  tempoMs: number;
};

const MES = /^20\d{2}-(0[1-9]|1[0-2])$/;

/** O `?m=` da URL, ou o mes de hoje. */
export function mesDaUrl(bruto: string | undefined, hoje: string): string {
  return bruto && MES.test(bruto) ? bruto : hoje.slice(0, 7);
}

/**
 * Todos os dias do mes, inclusive os vazios: o calendario é a grade do mes, e
 * dia sem acesso é dado, nao ausencia.
 *
 * Só o filtro de pessoa vale aqui; o de periodo, nao. O calendario tem o seu
 * proprio recorte, o mes, e navega por ele.
 */
export async function calendarioDoMes(
  mes: string,
  usuario: string | null,
): Promise<DiaDoCalendario[]> {
  return consultar<DiaDoCalendario>(
    `with dias as (
       select generate_series($1::date,
                              ($1::date + interval '1 month' - interval '1 day')::date,
                              interval '1 day')::date as dia
     )
     select to_char(d.dia, 'YYYY-MM-DD') as dia,
            count(distinct a.sessao_id)::int as sessoes,
            count(distinct a.usuario_id)::int as pessoas,
            count(a.id)::int as telas,
            coalesce(sum(a.visivel_ms), 0)::float8 as "tempoMs"
       from dias d
       left join acessos a
         on a.criado_em >= (d.dia::timestamp at time zone $2)
        and a.criado_em <  ((d.dia + 1)::timestamp at time zone $2)
        and ($3::uuid is null or a.usuario_id = $3)
        and ${semDemonstracao("a.usuario_id")}
      group by d.dia
      order by d.dia`,
    [`${mes}-01`, FUSO, usuario],
  );
}

// -----------------------------------------------------------------------------
// Tempo em cada tela e aba
// -----------------------------------------------------------------------------

export type UsoDaTela = {
  tela: string;
  aberturas: number;
  pessoas: number;
  /** Soma do tempo visivel relatado. Um piso: ver `lib/admin/acessos.ts`. */
  tempoMs: number;
  /** Mediana do tempo visivel de cada abertura. */
  medianaMs: number;
  /** Media de ate onde se rolou, de 0 a 1. `null` sem relato. */
  rolagem: number | null;
};

/**
 * Cada tela e aba, com quanto tempo se passa nela e ate onde se rola.
 *
 * Mediana e nao media no tempo de cada abertura: uma aba esquecida aberta por
 * uma hora puxaria a media para cima de todas as outras visitas.
 */
export async function usoDasTelas(
  periodo: Periodo,
  usuario: string | null,
): Promise<Opcional<UsoDaTela[]>> {
  const consulta = (rolagem: string) =>
    consultar<UsoDaTela>(
      `select ${TELA} as tela,
              count(*)::int as aberturas,
              count(distinct a.usuario_id)::int as pessoas,
              coalesce(sum(a.visivel_ms), 0)::float8 as "tempoMs",
              coalesce(percentile_cont(0.5) within group (order by a.visivel_ms), 0)::float8
                as "medianaMs",
              avg(${rolagem})::float8 as rolagem
         from acessos a
         ${RECORTE_ACESSOS}
        group by 1
        order by 4 desc, 2 desc`,
      valores(periodo, usuario),
    );

  // Sem a coluna `rolagem` (banco sem `db/eventos.sql`), o resto do bloco
  // continua valendo: só a rolagem fica em branco.
  const comRolagem = await opcional(consulta("a.rolagem"), null);
  if (!comRolagem.semTabela && comRolagem.dado) {
    return { dado: comRolagem.dado, semTabela: false };
  }
  // `null::real`, e nao `null`: `avg(null)` sem tipo o Postgres recusa (42725).
  return { dado: await consulta("null::real"), semTabela: true };
}

// -----------------------------------------------------------------------------
// Toques e botoes
// -----------------------------------------------------------------------------

export type ToqueContado = {
  tela: string;
  alvo: string;
  origem: "chave" | "texto" | "papel";
  toques: number;
  pessoas: number;
};

export type ResumoDeToques = {
  toques: number;
  /** Toques fora de qualquer botao ou link: o que parecia tocavel e nao era. */
  semAlvo: number;
  pessoas: number;
};

/** Os botoes e links mais tocados, em que tela, e por quantas pessoas. */
export function toquesMaisFeitos(
  periodo: Periodo,
  usuario: string | null,
): Promise<Opcional<{ lista: ToqueContado[]; resumo: ResumoDeToques }>> {
  return opcional(
    Promise.all([
      consultar<ToqueContado>(
        `select ${TELA} as tela, e.alvo, e.origem,
                count(*)::int as toques,
                count(distinct e.usuario_id)::int as pessoas
           from eventos e
           join acessos a on a.id = e.acesso_id
           ${RECORTE_EVENTOS}
            and e.tipo = 'toque'
            and e.alvo is not null
          group by 1, 2, 3
          order by 4 desc, 5 desc
          limit 25`,
        valores(periodo, usuario),
      ),
      consultar<ResumoDeToques>(
        `select count(*)::int as toques,
                (count(*) filter (where e.alvo is null))::int as "semAlvo",
                count(distinct e.usuario_id)::int as pessoas
           from eventos e
           ${RECORTE_EVENTOS}
            and e.tipo = 'toque'`,
        valores(periodo, usuario),
      ),
    ]).then(([lista, [resumo]]) => ({
      lista,
      resumo: resumo ?? { toques: 0, semAlvo: 0, pessoas: 0 },
    })),
    { lista: [], resumo: { toques: 0, semAlvo: 0, pessoas: 0 } },
  );
}

// -----------------------------------------------------------------------------
// O mapa de calor
// -----------------------------------------------------------------------------

export type MapaDaTela = {
  tela: string;
  forma: Forma;
  toques: number;
  pessoas: number;
  /** Altura da pagina sobre a largura da janela, a mediana dos toques. */
  proporcao: number;
  /** Cada celula da grade com toque: coluna, linha e quantos. */
  celulas: [number, number, number][];
  /** O que mais se tocou nesta tela. */
  alvos: { alvo: string; toques: number }[];
};

/** Quantas telas o mapa oferece, das mais tocadas para baixo. */
const TELAS_NO_MAPA = 10;

/**
 * Os toques de cada tela numa grade, separados por forma: o portal do
 * celular e a mesa do computador sao desenhos diferentes, e somar os dois
 * num mapa só desenharia uma tela que nao existe.
 *
 * Só toque com posicao: o do teclado e o de peca presa na janela (cabecalho,
 * botao flutuante, dialogo) nao tem lugar na pagina — ver `telemetria.tsx`.
 */
export function mapaDeCalor(
  periodo: Periodo,
  usuario: string | null,
): Promise<Opcional<MapaDaTela[]>> {
  const comPosicao = `${RECORTE_EVENTOS} and e.tipo = 'toque' and e.x is not null`;

  return opcional(
    (async () => {
      const telas = await consultar<{
        tela: string;
        forma: Forma;
        toques: number;
        pessoas: number;
        proporcao: number | null;
      }>(
        `select ${TELA} as tela, ${FORMA} as forma,
                count(*)::int as toques,
                count(distinct e.usuario_id)::int as pessoas,
                percentile_cont(0.5) within group
                  (order by e.altura::float8 / nullif(e.largura, 0))::float8
                  as proporcao
           from eventos e
           join acessos a on a.id = e.acesso_id
           ${comPosicao}
          group by 1, 2
          order by 3 desc
          limit ${TELAS_NO_MAPA}`,
        valores(periodo, usuario),
      );
      if (telas.length === 0) return [];

      const [celulas, alvos] = await Promise.all([
        consultar<{ tela: string; forma: Forma; c: number; l: number; n: number }>(
          `select ${TELA} as tela, ${FORMA} as forma,
                  least(floor(e.x * ${GRADE.colunas}), ${GRADE.colunas - 1})::int as c,
                  least(floor(e.y * ${GRADE.linhas}), ${GRADE.linhas - 1})::int as l,
                  count(*)::int as n
             from eventos e
             join acessos a on a.id = e.acesso_id
             ${comPosicao}
            group by 1, 2, 3, 4`,
          valores(periodo, usuario),
        ),
        consultar<{ tela: string; forma: Forma; alvo: string; toques: number }>(
          `select tela, forma, alvo, toques from (
             select g.*,
                    row_number() over (partition by tela, forma
                                       order by toques desc) as ordem
               from (
                 select ${TELA} as tela, ${FORMA} as forma, e.alvo,
                        count(*)::int as toques
                   from eventos e
                   join acessos a on a.id = e.acesso_id
                   ${comPosicao}
                    and e.alvo is not null
                  group by 1, 2, 3
               ) g
           ) t
           where ordem <= 5
           order by toques desc`,
          valores(periodo, usuario),
        ),
      ]);

      const chave = (tela: string, forma: string) => `${forma}|${tela}`;
      return telas.map((t) => {
        const k = chave(t.tela, t.forma);
        return {
          tela: t.tela,
          forma: t.forma,
          toques: t.toques,
          pessoas: t.pessoas,
          // Entre uma tela e seis: fora disso é medida estranha, e o desenho
          // ficaria um fio ou uma faixa.
          proporcao: Math.min(6, Math.max(0.5, t.proporcao ?? 2)),
          celulas: celulas
            .filter((c) => chave(c.tela, c.forma) === k)
            .map((c): [number, number, number] => [c.c, c.l, c.n]),
          alvos: alvos
            .filter((a) => chave(a.tela, a.forma) === k)
            .map((a) => ({ alvo: a.alvo, toques: a.toques })),
        };
      });
    })(),
    [],
  );
}

// -----------------------------------------------------------------------------
// Videos
// -----------------------------------------------------------------------------

export type ResumoDoVideo = {
  video: string;
  sessoes: number;
  pessoas: number;
  /** Media do quanto se viu por sessao, em ms. */
  mediaMs: number;
  /** Media da fracao vista, de 0 a 1. */
  mediaFracao: number | null;
  duracaoMs: number | null;
  terminaram: number;
};

export type QuemAssistiu = {
  video: string;
  usuarioId: string | null;
  usuarioNome: string | null;
  ms: number;
  duracaoMs: number | null;
  fim: boolean;
  dia: string;
  hora: string;
};

/**
 * Quanto se assistiu de cada video.
 *
 * Por sessao, o maior tempo relatado: o navegador manda o acumulado de cada
 * tela, e a mesma visita pode ter o video aberto em duas telas (o painel do
 * fundador fica aberto na troca de aba). Somar as linhas contaria o mesmo
 * trecho duas vezes.
 */
export function videosAssistidos(
  periodo: Periodo,
  usuario: string | null,
): Promise<Opcional<{ resumo: ResumoDoVideo[]; pessoas: QuemAssistiu[] }>> {
  return opcional(
    Promise.all([
      consultar<ResumoDoVideo>(
        `with por_sessao as (
           select e.alvo, e.sessao_id,
                  min(e.usuario_id::text) as usuario,
                  max(e.video_ms) as ms,
                  max(e.video_duracao_ms) as duracao,
                  bool_or(e.video_fim) as fim
             from eventos e
             ${RECORTE_EVENTOS}
              and e.tipo = 'video'
            group by 1, 2
         )
         select alvo as video,
                count(*)::int as sessoes,
                count(distinct usuario)::int as pessoas,
                avg(ms)::float8 as "mediaMs",
                avg(least(1, ms::float8 / nullif(duracao, 0)))::float8 as "mediaFracao",
                max(duracao)::float8 as "duracaoMs",
                (count(*) filter (where fim))::int as terminaram
           from por_sessao
          group by 1
          order by 2 desc`,
        valores(periodo, usuario),
      ),
      consultar<QuemAssistiu>(
        `select e.alvo as video,
                e.usuario_id::text as "usuarioId",
                u.nome as "usuarioNome",
                max(e.video_ms)::float8 as ms,
                max(e.video_duracao_ms)::float8 as "duracaoMs",
                bool_or(e.video_fim) as fim,
                to_char(max(e.atualizado_em) at time zone $3, 'YYYY-MM-DD') as dia,
                to_char(max(e.atualizado_em) at time zone $3, 'HH24:MI') as hora
           from eventos e
           left join usuarios u on u.id = e.usuario_id
           ${RECORTE_EVENTOS}
            and e.tipo = 'video'
          group by 1, 2, 3
          order by max(e.atualizado_em) desc
          limit 100`,
        valores(periodo, usuario),
      ),
    ]).then(([resumo, pessoas]) => ({ resumo, pessoas })),
    { resumo: [], pessoas: [] },
  );
}

// -----------------------------------------------------------------------------
// Downloads
// -----------------------------------------------------------------------------

export type Download = {
  id: string;
  usuarioId: string | null;
  usuarioNome: string | null;
  dia: string;
  hora: string;
  /** `contratos`, `aditivos`, `etapas`, `documentos` ou `retrospectivas`. */
  tipo: string | null;
  /** O nome do documento ou da etapa, quando ha. */
  item: string | null;
  obra: string | null;
  /** O ano, no video da retrospectiva. */
  ano: string | null;
};

/** Teto de linhas na lista de downloads. */
export const TETO_DE_DOWNLOADS = 200;

/**
 * Quem baixou o que (pedido de 17/12/2026: "quero saber tbm quem fez
 * download").
 *
 * Nao ha tabela nova: cada download do portal ja passa por `registrar`, com a
 * acao `download` em `audit_logs` — o documento da obra e o da etapa e o
 * contrato pela rota `/arquivo`, o video da retrospectiva pela
 * `/portal/retrospectiva/video`. O nome do item e a obra vem do registro que o
 * download aponta.
 *
 * Fica de fora o que o administrador baixou pelo painel (`detalhe.por`): esta
 * tela é sobre o investidor. E a foto da galeria, que o navegador salva sem
 * passar pelo servidor, aparece só como toque no botao.
 */
export function downloads(
  periodo: Periodo,
  usuario: string | null,
): Promise<Opcional<Download[]>> {
  return opcional(
    consultar<Download>(
      `select l.id::text as id,
              l.usuario_id::text as "usuarioId",
              l.usuario_nome as "usuarioNome",
              to_char(l.criado_em at time zone $3, 'YYYY-MM-DD') as dia,
              to_char(l.criado_em at time zone $3, 'HH24:MI') as hora,
              l.alvo_tabela as tipo,
              coalesce(d.nome, et.nome) as item,
              coalesce(ed.nome, ee.nome, ec.nome, ea.nome) as obra,
              l.detalhe ->> 'ano' as ano
         from audit_logs l
         left join documentos d
           on l.alvo_tabela = 'documentos' and d.id::text = l.alvo_id
         left join empreendimentos ed on ed.id = d.empreendimento_id
         left join etapas et
           on l.alvo_tabela = 'etapas' and et.id::text = l.alvo_id
         left join empreendimentos ee on ee.id = et.empreendimento_id
         left join contratos c
           on l.alvo_tabela = 'contratos' and c.id::text = l.alvo_id
         left join empreendimentos ec on ec.id = c.empreendimento_id
         left join aditivos ad
           on l.alvo_tabela = 'aditivos' and ad.id::text = l.alvo_id
         left join contratos ca on ca.id = ad.contrato_id
         left join empreendimentos ea on ea.id = ca.empreendimento_id
        where l.acao = 'download'
          and coalesce(l.detalhe ->> 'por', '') <> 'admin'
          and l.criado_em >= ($1::date::timestamp at time zone $3)
          and l.criado_em <  (($2::date + 1)::timestamp at time zone $3)
          and ($4::uuid is null or l.usuario_id = $4)
          and ${semDemonstracao("l.usuario_id")}
        order by l.criado_em desc
        limit ${TETO_DE_DOWNLOADS}`,
      valores(periodo, usuario),
    ),
    [],
  );
}

// -----------------------------------------------------------------------------
// O que interessa a uma pessoa
// -----------------------------------------------------------------------------

export type InteresseDaPessoa = {
  nome: string | null;
  diasAtivos: number;
  ultimaVisita: { dia: string; hora: string } | null;
  /** As obras que abriu, com quanto tempo ficou em cada uma. */
  obras: { obra: string; aberturas: number; tempoMs: number }[];
  simulacoes: {
    quantas: number;
    maiorAporte: number | null;
    ultimoAporte: number | null;
    comInteresse: number;
  };
  /** A retrospectiva mais recente que abriu. `null` se nunca abriu. */
  retrospectiva: Opcional<{
    ano: number;
    telas: number;
    vistas: number;
    concluida: boolean;
  } | null>;
};

/**
 * O que só faz sentido para uma pessoa: as obras pelo nome, os dias em que
 * entrou, as simulacoes e a retrospectiva. O resto do perfil (tempo por tela,
 * botoes, videos, downloads) sai das mesmas consultas da tela, ja filtradas
 * pela pessoa.
 */
export async function interesseDaPessoa(
  periodo: Periodo,
  usuario: string,
): Promise<InteresseDaPessoa> {
  const v = valores(periodo, usuario);

  const [[visitas], obras, simulacoes, retrospectiva, [pessoa]] =
    await Promise.all([
      consultar<{ dias: number; dia: string | null; hora: string | null }>(
        `select count(distinct (a.criado_em at time zone $3)::date)::int as dias,
                to_char(max(a.criado_em) at time zone $3, 'YYYY-MM-DD') as dia,
                to_char(max(a.criado_em) at time zone $3, 'HH24:MI') as hora
           from acessos a
           ${RECORTE_ACESSOS}`,
        v,
      ),
      // O id da obra é o terceiro segmento da rota (`/obras/<id>`,
      // `/etapas/<id>`, `/galeria/<id>`). Texto com texto, como em
      // `paginasAbertas`: nem toda rota tem um uuid ali.
      consultar<{ obra: string; aberturas: number; tempoMs: number }>(
        `select emp.nome as obra,
                count(*)::int as aberturas,
                coalesce(sum(a.visivel_ms), 0)::float8 as "tempoMs"
           from acessos a
           join empreendimentos emp on emp.id::text = split_part(a.rota, '/', 3)
           ${RECORTE_ACESSOS}
          group by 1
          order by 3 desc, 2 desc
          limit 5`,
        v,
      ),
      opcional(consultar<InteresseDaPessoa["simulacoes"]>(
        `select count(*)::int as quantas,
                max(s.aporte)::float8 as "maiorAporte",
                (array_agg(s.aporte order by s.criado_em desc))[1]::float8
                  as "ultimoAporte",
                (count(*) filter (where s.interesse_em is not null))::int
                  as "comInteresse"
           from simulacoes s
          where s.criado_em >= ($1::date::timestamp at time zone $3)
            and s.criado_em <  (($2::date + 1)::timestamp at time zone $3)
            and s.usuario_id = $4`,
        v,
      ), []),
      opcional(
        consultar<{ ano: number; telas: number; vistas: number; concluida: boolean }>(
          `select r.ano, r.telas,
                  cardinality(r.vistas)::int as vistas,
                  r.concluida_em is not null as concluida
             from retrospectivas r
            where r.usuario_id = $1
            order by r.ano desc,
                     r.concluida_em is not null desc,
                     cardinality(r.vistas) desc,
                     r.criado_em desc
            limit 1`,
          [usuario],
        ).then(([linha]) => linha ?? null),
        null,
      ),
      consultar<{ nome: string | null }>(
        "select nome from usuarios where id = $1",
        [usuario],
      ),
    ]);

  return {
    nome: pessoa?.nome ?? null,
    diasAtivos: visitas?.dias ?? 0,
    ultimaVisita:
      visitas?.dia && visitas.hora ? { dia: visitas.dia, hora: visitas.hora } : null,
    obras,
    simulacoes: simulacoes.dado[0] ?? {
      quantas: 0,
      maiorAporte: null,
      ultimoAporte: null,
      comInteresse: 0,
    },
    retrospectiva,
  };
}
