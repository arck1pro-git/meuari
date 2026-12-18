"use client";

import { useMemo, useState, type ReactNode } from "react";
import { abrirAba, cliqueSimples } from "./abas";
import type { ItemDoHistorico, MesDaPosicao } from "@/lib/portal/calculo";
import type { Recebimentos } from "@/lib/portal/recebimentos";
import { formatarMoeda } from "@/lib/portal/formato";
import { GraficoProgresso } from "./grafico-progresso";
import { GraficoRecebimentos } from "./grafico-recebimentos";
import { IconeSetaDireita, IconeSubindo } from "./icones";
import { ListaHistorico } from "./lista-historico";
import { Cartao, PastilhaDeIcone, TituloDeSecao } from "./ui";

/** Quantos aportes cabem no recorte do portal. O resto fica no "Ver tudo". */
const VISIVEIS = 3;

/**
 * Os recortes de tempo do grafico.
 *
 * `meses` conta creditos, e nao meses do calendario: o credito é mensal e cai
 * sempre no dia 17, entao os tres ultimos creditos sao os tres ultimos meses
 * com dinheiro. Contar pelo calendario traria o mes corrente vazio ate o dia
 * 17 e o recorte de tres meses mostraria duas barras.
 */
const PERIODOS = [
  // `Tudo` abre a fila por ser o padrao: o primeiro da esquerda é o que a
  // pessoa ja esta vendo quando o cartao aparece.
  { id: "tudo", rotulo: "Tudo", meses: null },
  { id: "3m", rotulo: "3 meses", meses: 3 },
  { id: "6m", rotulo: "6 meses", meses: 6 },
  { id: "ano", rotulo: "Neste ano", meses: null },
] as const;

type Periodo = (typeof PERIODOS)[number]["id"];

/**
 * O recorte vale para as duas series — os creditos do mensal e os meses da
 * posicao do final —, porque as duas sao uma lista mensal com `competencia`.
 */
function recortar<T extends { competencia: string }>(
  itens: T[],
  periodo: Periodo,
  competenciaAtual: string,
): T[] {
  if (periodo === "tudo") return itens;
  if (periodo === "ano") {
    const ano = competenciaAtual.slice(0, 4);
    return itens.filter((i) => i.competencia.startsWith(ano));
  }
  const { meses } = PERIODOS.find((p) => p.id === periodo)!;
  return itens.slice(-meses!);
}

export function AbaAporte({
  historico,
  recebimentos,
  serie,
  temMensal,
  competenciaAtual,
  verTudoHref,
  retrospectiva,
}: {
  historico: ItemDoHistorico[];
  recebimentos: Recebimentos;
  /**
   * A posicao mes a mes só dos contratos `final`. Nesse regime o resultado
   * nao cai na conta: fica retido e o saldo sobe, entao o grafico que faz
   * sentido é o do progresso, em linha. `null` sem contrato `final`.
   */
  serie: MesDaPosicao[] | null;
  /**
   * Ha contrato `mensal`: o grafico dele sao as barras do que foi creditado.
   * Com as duas modalidades, um seletor Final | Mensal no canto do cartao
   * troca um grafico pelo outro (pedido de 18/12/2026).
   */
  temMensal: boolean;
  /** `AAAA-MM` de hoje, apurado no banco. So atravessa ate o grafico. */
  competenciaAtual: string;
  /** Leva a `/portal/historico`, carregando o filtro de empreendimento. */
  verTudoHref: string;
  /**
   * O botao "Ver retrospectiva", vindo do servidor, ou nada fora da epoca.
   * Fica entre o grafico e os ultimos aportes.
   */
  retrospectiva?: ReactNode;
}) {
  // `tudo` é o padrao: a primeira leitura do cartao é a vida inteira do aporte.
  const [periodo, setPeriodo] = useState<Periodo>("tudo");
  // Abre no Final quando ha contrato `final`; senao, nos creditos.
  const [modalidade, setModalidade] = useState<"final" | "mensal">(
    serie !== null ? "final" : "mensal",
  );

  const ambas = serie !== null && temMensal;
  const progresso = serie !== null && modalidade === "final";

  const { visiveis, mesesVisiveis, total } = useMemo(() => {
    const visiveis = recortar(
      recebimentos.pagamentos,
      periodo,
      competenciaAtual,
    );
    const mesesVisiveis =
      serie && modalidade === "final"
        ? recortar(serie, periodo, competenciaAtual)
        : [];

    /*
     * O numero de cima acompanha o recorte, e cada regime conta o seu: no
     * `final` é o resultado acumulado no periodo — a diferenca entre o saldo
     * do ultimo mes e o capital que havia no inicio dele —, no `mensal` é a
     * soma do que caiu na conta.
     */
    const ultimo = mesesVisiveis[mesesVisiveis.length - 1];
    return {
      visiveis,
      mesesVisiveis,
      total: ultimo
        ? ultimo.saldoFinal
        : visiveis.reduce((soma, p) => soma + p.valor, 0),
    };
  }, [recebimentos.pagamentos, serie, modalidade, periodo, competenciaAtual]);

  return (
    <div className="escalonar">
      {/*
       * Este bloco era dois — a evolucao do saldo e o que caiu na conta — e
       * virou um só. Titulo e cartao num invólucro: `escalonar` atrasa cada
       * filho direto do container, e soltos eles entrariam em tempos
       * diferentes.
       *
       * **Branco, e nao mais o azul saturado.** O cartao azul era a peca de
       * maior peso da tela, e brigava com o cartao de saldo pelo olho. O peso da
       * marca agora mora no painel escuro de cima; aqui, o grafico em marinho
       * sobre branco é dado, e dado se le melhor em superficie calma. O mes
       * corrente continua em ouro — é o unico ponto quente do cartao.
       */}
      <div id="recebimentos" className="scroll-mt-24">
        <Cartao>
          {ambas || progresso || recebimentos.pagamentos.length > 0 ? (
            <>
              {/* O nome do grafico em cima, e o numero dele logo abaixo — a
                  mesma leitura do painel de saldo, um degrau menor. */}
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <div className="min-w-0 grow">
                  {/* O mesmo par do painel do saldo, um degrau menor: rotulo
                      miudo em caixa alta, numero grande embaixo. */}
                  {/* Com as duas modalidades, o seletor fica no canto
                      direito, na linha do titulo. */}
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-[0.6875rem] leading-none font-semibold tracking-[0.12em] text-neutral-500 uppercase">
                      {progresso
                        ? "Evolução do saldo"
                        : periodo === "tudo"
                          ? "Créditos recebidos"
                          : "Recebido no período"}
                    </h2>
                    {ambas && (
                      <div
                        role="group"
                        aria-label="Modalidade do gráfico"
                        className="flex shrink-0 rounded-full bg-nevoa-funda p-1"
                      >
                        {(["final", "mensal"] as const).map((id) => {
                          const ligado = id === modalidade;
                          return (
                            <button
                              key={id}
                              type="button"
                              aria-pressed={ligado}
                              onClick={() => setModalidade(id)}
                              className={`toque alvo-de-toque relative rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-azul ${
                                ligado
                                  ? "bg-white text-tinta shadow-[0_2px_8px_-2px_rgba(0,20,73,0.28)]"
                                  : "text-neutral-500 hover:text-tinta"
                              }`}
                            >
                              {id === "final" ? "Final" : "Mensal"}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <p className="valor-sensivel mt-2.5 text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums text-tinta">
                    {formatarMoeda(total)}
                  </p>
                </div>

                {/*
                 * O recorte de tempo, em controle segmentado: uma trilha só
                 * com o escolhido em relevo. Eram quatro pilulas soltas, e
                 * pilula solta le como etiqueta — este le como chave, que é o
                 * que ele é. `aria-pressed`, e nao `radiogroup`: sao botoes que
                 * trocam o que o grafico mostra.
                 *
                 * **No celular as colunas sao `auto`, e nao quatro iguais.** Em
                 * 320px a trilha tem uns 232px: quatro colunas de 58px nao
                 * comportam "Neste ano" (56px de texto mais o recuo), e o rotulo
                 * vazava por cima do vizinho. Com `auto` cada chave tem a
                 * largura do proprio nome, e a sobra da trilha se divide entre
                 * elas — a 390px a diferenca entre as quatro nem se ve. O recuo
                 * lateral encolhe abaixo de 380px pelo mesmo motivo. Do `sm` em
                 * diante a trilha tem a largura do conteudo e as quatro voltam
                 * a ser iguais.
                 *
                 * Cada chave tem 28px de altura; o `alvo-de-toque` estica o toque
                 * a 44px sem mudar a trilha.
                 */}
                <div
                  role="group"
                  aria-label="Período do gráfico"
                  // Trilha um grau abaixo do cartao nevoa, sem anel: o tom
                  // separa. A chave ligada é branca, com a sombra curta.
                  className="grid w-full grid-cols-[repeat(4,auto)] rounded-full bg-nevoa-funda p-1 sm:w-auto sm:grid-cols-4"
                >
                  {PERIODOS.map(({ id, rotulo }) => {
                    const ligado = id === periodo;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={ligado}
                        onClick={() => setPeriodo(id)}
                        className={`toque alvo-de-toque relative rounded-full px-1.5 py-1.5 text-xs font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-azul min-[380px]:px-3 ${
                          ligado
                            ? "bg-white text-tinta shadow-[0_2px_8px_-2px_rgba(0,20,73,0.28)]"
                            : "text-neutral-500 hover:text-tinta"
                        }`}
                      >
                        {rotulo}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Só o grafico. A participacao de cada ciclo — e o rateio,
                  quando a taxa muda no meio — continua no toque da barra. */}
              {!progresso && recebimentos.pagamentos.length === 0 ? (
                // O Mensal de quem tem as duas, antes do primeiro credito.
                <div className="mt-7">
                  <GraficoVazio />
                </div>
              ) : (
              <div className="grafico-sensivel mt-7">
                {(progresso ? mesesVisiveis.length : visiveis.length) > 0 ? (
                  progresso ? (
                    <GraficoProgresso
                      serie={mesesVisiveis}
                      competenciaAtual={competenciaAtual}
                    />
                  ) : (
                    <GraficoRecebimentos
                      pagamentos={visiveis}
                      competenciaAtual={competenciaAtual}
                    />
                  )
                ) : (
                  // Acontece em "Neste ano" enquanto nada aconteceu no ano
                  // corrente. O grafico precisa de pelo menos um ponto.
                  <p className="py-10 text-center text-sm text-neutral-500">
                    Nada neste período.
                  </p>
                )}
              </div>
              )}
            </>
          ) : (
            // O grafico precisa de pelo menos um ponto para existir; sem
            // nenhum ele nao é desenhado vazio, é substituido.
            <GraficoVazio />
          )}
        </Cartao>
      </div>

      {/* Um filho do `escalonar` como os outros, para entrar na mesma cascata.
          Enquanto o servidor nao responde, ou quando nao ha retrospectiva, o
          invólucro fica vazio e some (`empty:hidden`), sem deixar margem. */}
      {retrospectiva && <div className="mt-6 empty:hidden">{retrospectiva}</div>}

      {/* A ancora passa para o invólucro, e nao fica no cartao: assim a rolagem
          para nele com o titulo visivel, e nao logo abaixo dele. O `scroll-mt`
          vem junto, porque era o `Cartao` quem o trazia.

          Sem aporte nenhum, a secao nao aparece. Ela so repetiria, num cartao
          vazio, o "voce ainda nao tem aportes" que o cartao de saldo ja disse —
          a tela vazia chegava a dar a mesma noticia tres vezes. */}
      {historico.length > 0 && (
        <div id="historico" className="mt-10 scroll-mt-24">
          {/*
           * O titulo da lista agora aparece.
           *
           * Ele era `sr-only`, e a lista entrava logo abaixo do grafico com um
           * "Ver tudo" solto na direita — um link sem dizer *ver tudo de que*. Os
           * cartoes de baixo sao valores verdes com data, e sem nome eles se
           * confundiam com os creditos do grafico logo acima. "Últimos aportes"
           * diz que sao o dinheiro que entrou, e que ha mais do que isso.
           */}
          <TituloDeSecao
            apoio="O dinheiro que entrou, do mais recente para o primeiro."
            acessorio={
              // Só aparece quando ha o que ver alem do recorte — senao levaria
              // a uma copia da tela.
              historico.length > VISIVEIS ? (
                // `toque` no botao e a seta andando 3px: os dois gestos da
                // skill de taste para botao com seta. A seta so anda com
                // movimento liberado — com `reduce`, so a cor responde.
                //
                // Abre a aba Extrato no lugar (ver `abas.ts`) e sobe ao topo:
                // o botao fica no meio da tela, e a aba comeca logo abaixo do
                // painel. O `href` é o da aba, para Ctrl+clique e sem
                // JavaScript tambem chegarem la.
                <a
                  href={verTudoHref}
                  onClick={(evento) => {
                    if (!cliqueSimples(evento)) return;
                    evento.preventDefault();
                    abrirAba("extrato", { topo: true });
                  }}
                  className="toque alvo-de-toque group relative inline-flex shrink-0 items-center gap-1 rounded-full bg-nevoa px-3 py-1.5 text-xs font-semibold text-marinho hover:bg-nevoa-funda hover:text-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul"
                >
                  Ver tudo
                  <IconeSetaDireita className="h-3.5 w-3.5 transition-transform duration-150 ease-ui motion-safe:group-hover:translate-x-[3px]" />
                </a>
              ) : undefined
            }
          >
            Últimos aportes
          </TituloDeSecao>

          <ListaHistorico itens={historico.slice(0, VISIVEIS)} />
        </div>
      )}
    </div>
  );
}

/** As barras-fantasma: uma subida que lembra a dos creditos, sem numero nenhum. */
const FANTASMA = [16, 28, 28, 34, 34, 48, 56, 56, 64, 78, 86, 100];

/**
 * O cartao do grafico antes do primeiro credito.
 *
 * Era um bloco de 150px com uma frase no meio — lia como espaco que nao
 * carregou. Agora ele mostra a forma do que vai chegar: barras-fantasma, quase
 * transparentes, subindo da esquerda para a direita, e por cima delas o icone
 * e o recado. Quem abre o app pela primeira vez entende o que este cartao vai
 * ser antes de ele ter dado nenhum.
 *
 * As barras sao enfeite (`aria-hidden`), e nao dado: nenhuma altura aqui é
 * credito de ninguem, e por isso elas nao tem eixo, valor nem ano.
 */
function GraficoVazio() {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="flex h-40 items-end gap-1.5 [mask-image:linear-gradient(to_top,black_20%,transparent)] sm:gap-2"
      >
        {FANTASMA.map((altura, i) => (
          <span
            key={i}
            className="flex-1 rounded-t-[3px] bg-marinho/[0.06]"
            style={{ height: `${altura}%` }}
          />
        ))}
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <PastilhaDeIcone>
          <IconeSubindo />
        </PastilhaDeIcone>
        <p className="mt-3 text-sm font-semibold text-tinta">
          Seus créditos vão aparecer aqui
        </p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-neutral-500">
          Mês a mês, assim que o primeiro for registrado.
        </p>
      </div>
    </div>
  );
}
