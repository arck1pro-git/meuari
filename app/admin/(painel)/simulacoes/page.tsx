import { usuarioDaUrl } from "@/lib/admin/acessos";
import { resolverPeriodo } from "@/lib/admin/periodo";
import {
  pessoasComSimulacao,
  porObra,
  porValor,
  resumoDeSimulacoes,
  simulacoesRecentes,
  TETO_DE_SIMULACOES,
  type LinhaDeSimulacao,
} from "@/lib/admin/simulacoes";
import { dataDeReferencia } from "@/lib/portal/dados";
import {
  formatarDataCurta,
  formatarMoedaCurta,
  formatarPercentual,
} from "@/lib/portal/formato";
import {
  Bloco,
  Cabeca,
  Indicador,
  LinhaComBarra,
} from "../_componentes/blocos";
import { CabecalhoDaSecao } from "../_componentes/cabecalho";
import { FiltrosDeAcesso } from "../acessos/filtros";

/**
 * O que as pessoas andam simulando: quem, quanto, sobre qual obra — e quem
 * foi atras do comercial depois de ver a resposta.
 *
 * Tudo vem de `simulacoes`, uma linha por "Simular" (ver `db/simulacoes.sql`).
 * Os numeros sao os que a pessoa viu naquele dia, copiados na linha: a tabela
 * de faixas muda com o produto, e a pergunta aqui é o que foi mostrado, e nao
 * o que seria mostrado hoje.
 *
 * Mesma moldura e mesmos filtros da tela de Acessos — periodo e pessoa pela
 * URL —, porque é a pergunta vizinha: la, o que abriram; aqui, o que
 * calcularam. O simulador da coluna do /portal grava igual ao da aba, entao
 * as duas entradas chegam aqui.
 */
export const dynamic = "force-dynamic";

export default async function SimulacoesPage({
  searchParams,
}: {
  /** `d` = periodo ou dia, `u` = pessoa. Ver `FiltrosDeAcesso`. */
  searchParams: Promise<{ d?: string; u?: string }>;
}) {
  const { d, u } = await searchParams;
  const periodo = resolverPeriodo(d, await dataDeReferencia());
  const usuario = usuarioDaUrl(u);

  // As cinco de uma vez: nenhuma depende da outra.
  const [resumo, obras, valores, simulacoes, pessoas] = await Promise.all([
    resumoDeSimulacoes(periodo, usuario),
    porObra(periodo, usuario),
    porValor(periodo, usuario),
    simulacoesRecentes(periodo, usuario),
    pessoasComSimulacao(),
  ]);

  const filtros = (
    <FiltrosDeAcesso
      base="/admin/simulacoes"
      periodo={periodo}
      pessoas={pessoas}
      usuario={usuario}
      hoje={periodo.hoje}
    />
  );

  if (resumo.simulacoes === 0) {
    return (
      <>
        <CabecalhoDaSecao titulo="Simulações" />
        {filtros}
        <p className="mt-4 animate-surgir rounded-xl border border-zinc-200 bg-white px-5 py-12 text-center text-sm text-neutral-500">
          {/* Duas ausencias diferentes, como na tela de Acessos: "ninguem
              simulou terca" é um dado; "nada registrado ainda" é a tela que
              acabou de nascer. */}
          {pessoas.length === 0 ? (
            <>
              Nenhuma simulação registrada ainda. Cada toque em
              &ldquo;Simular&rdquo; no portal vira uma linha aqui.
            </>
          ) : (
            <>
              Nenhuma simulação em{" "}
              <strong>{periodo.rotulo.toLowerCase()}</strong>
              {usuario && " para esta pessoa"}. Experimente um período maior.
            </>
          )}
        </p>
      </>
    );
  }

  // Para as barras proporcionais dos dois blocos.
  const maiorObra = Math.max(...obras.map((o) => o.simulacoes));
  const maiorValor = Math.max(...valores.map((v) => v.simulacoes));

  return (
    <>
      <CabecalhoDaSecao titulo="Simulações" />
      {filtros}

      {/* A faixa de indicadores, como no Dashboard e nos Acessos. */}
      <dl className="mt-4 grid animate-surgir grid-cols-2 divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white sm:grid-cols-4 sm:divide-x">
        <Indicador
          rotulo="Simulações"
          valor={String(resumo.simulacoes)}
          apoio={`${resumo.pessoas} ${
            resumo.pessoas === 1 ? "pessoa diferente" : "pessoas diferentes"
          }`}
          destaque
        />
        <Indicador
          rotulo="Aporte médio"
          valor={formatarMoedaCurta(resumo.aporteMedio)}
          apoio="por simulação"
        />
        <Indicador
          rotulo="Soma simulada"
          valor={formatarMoedaCurta(resumo.aporteTotal)}
          apoio="todos os valores testados"
        />
        <Indicador
          rotulo="Viraram contato"
          valor={String(resumo.comInteresse)}
          apoio={`de ${resumo.simulacoes} ${
            resumo.simulacoes === 1 ? "simulação" : "simulações"
          }`}
        />
      </dl>

      {/* Os dois cortes: sobre o que se simula, e quanto. */}
      <div className="escalonar mt-4 grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Por obra" apoio="Sobre qual contrato as pessoas simulam.">
          <dl className="divide-y divide-zinc-200 border-t border-zinc-200">
            {obras.map((obra) => (
              <LinhaComBarra
                key={obra.rotulo}
                rotulo={obra.rotulo}
                valor={obra.simulacoes}
                apoio={`${obra.pessoas} ${
                  obra.pessoas === 1 ? "pessoa" : "pessoas"
                }`}
                proporcao={obra.simulacoes / maiorObra}
              />
            ))}
          </dl>
        </Bloco>

        <Bloco
          titulo="Valores mais simulados"
          apoio="Os aportes testados com mais frequência."
        >
          <dl className="divide-y divide-zinc-200 border-t border-zinc-200">
            {valores.map((valor) => (
              <LinhaComBarra
                key={valor.aporte}
                rotulo={formatarMoedaCurta(valor.aporte)}
                valor={valor.simulacoes}
                apoio={`${valor.pessoas} ${
                  valor.pessoas === 1 ? "pessoa" : "pessoas"
                }`}
                proporcao={valor.simulacoes / maiorValor}
              />
            ))}
          </dl>
        </Bloco>
      </div>

      {/* Uma linha por simulacao, da mais recente para tras: o que a pessoa
          perguntou e o que ela viu. */}
      <div className="escalonar mt-4">
        <Bloco
          titulo="Simulações"
          apoio="Cada simulação, da mais recente para trás, com o que a pessoa viu."
          acessorio={
            simulacoes.length >= TETO_DE_SIMULACOES ? (
              <span className="shrink-0 text-xs text-neutral-500">
                Mostrando as {TETO_DE_SIMULACOES} mais recentes de{" "}
                {resumo.simulacoes}
              </span>
            ) : undefined
          }
        >
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[62rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left">
                  <Cabeca>Pessoa</Cabeca>
                  <Cabeca>Quando</Cabeca>
                  <Cabeca>Obra</Cabeca>
                  <Cabeca numero>Aporte</Cabeca>
                  <Cabeca>Capital</Cabeca>
                  <Cabeca>Participação</Cabeca>
                  <Cabeca>Resultado</Cabeca>
                  <Cabeca>Depois</Cabeca>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {simulacoes.map((simulacao) => (
                  <LinhaDaSimulacao key={simulacao.id} simulacao={simulacao} />
                ))}
              </tbody>
            </table>
          </div>
        </Bloco>
      </div>
    </>
  );
}

/** A seta entre o "antes" e o "depois". Miuda e cinza: a informacao é o numero. */
function Seta() {
  return (
    <span aria-hidden className="mx-1 text-neutral-400">
      →
    </span>
  );
}

function LinhaDaSimulacao({
  simulacao: s,
}: {
  simulacao: LinhaDeSimulacao;
}) {
  const mensal = s.forma === "mensal";

  return (
    <tr>
      <td className="py-3 pr-4">
        <span className="font-semibold text-tinta">{s.usuarioNome ?? "—"}</span>
      </td>

      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600 tabular-nums">
        <span className="font-medium text-tinta">{s.hora}</span>
        <span className="ml-1.5 text-xs text-neutral-400">
          {formatarDataCurta(s.dia)}
        </span>
      </td>

      <td className="py-3 pr-4 text-neutral-600">
        <span className="block whitespace-nowrap">{s.empreendimento ?? "—"}</span>
        <span className="block text-xs text-neutral-400">
          {mensal ? "mensal" : "final"} · {s.prazoMeses} meses
        </span>
      </td>

      <td className="py-3 pr-4 text-right font-bold whitespace-nowrap text-tinta tabular-nums">
        {formatarMoedaCurta(s.aporte)}
      </td>

      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600 tabular-nums">
        {formatarMoedaCurta(s.capitalAtual)}
        <Seta />
        {formatarMoedaCurta(s.capitalTotal)}
      </td>

      {/* A participacao só ganha seta quando mudou: na maioria das linhas ela
          é a mesma, e "2,30% → 2,30%" seria ruido. */}
      <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
        {s.subiu ? (
          <>
            <span className="text-neutral-600">
              {formatarPercentual(s.taxaAtual)}
            </span>
            <Seta />
            <span className="font-semibold text-tinta">
              {formatarPercentual(s.taxa)}
            </span>
            <span className="ml-1.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-amber-700">
              subiu
            </span>
          </>
        ) : (
          <span className="text-neutral-600">{formatarPercentual(s.taxa)}</span>
        )}
      </td>

      {/* O numero grande que a pessoa viu: a renda mensal nova, ou o que sai
          no vencimento (aporte mais rendimento) na forma final. */}
      <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
        {mensal ? (
          <>
            <span className="text-neutral-600">
              {formatarMoedaCurta(s.mensalAtual)}
            </span>
            <Seta />
            <span className="font-semibold text-tinta">
              {formatarMoedaCurta(s.mensalTotal)}
            </span>
            <span className="ml-1 text-xs text-neutral-400">/mês</span>
          </>
        ) : (
          <>
            <span className="font-semibold text-tinta">
              {formatarMoedaCurta(s.aporte + s.retornoTotal)}
            </span>
            <span className="ml-1 text-xs text-neutral-400">no vencimento</span>
          </>
        )}
      </td>

      <td className="py-3">
        {s.interesse ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap text-verde">
            Falou com comercial
          </span>
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </td>
    </tr>
  );
}
