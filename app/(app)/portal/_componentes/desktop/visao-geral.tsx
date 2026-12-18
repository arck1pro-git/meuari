import type { ItemDoHistorico } from "@/lib/portal/calculo";
import type { Obra } from "@/lib/portal/dados";
import {
  formatarDataCurta,
  formatarMoeda,
  formatarPercentual,
  MESES_CURTOS,
} from "@/lib/portal/formato";
import { etapasConcluidas, mediaDasEtapas } from "@/app/(app)/obras/_componentes/andamento";
import { IconeLocal, IconeSimulador } from "../icones";
import { LinkDaSecao } from "./abas-do-desktop";
import { FiltroDaMesa } from "./filtro";
import { GraficoDeCreditos } from "./grafico-creditos";
import type { MesDoMensal } from "./grafico-mensal";
import { GraficoDoPatrimonio, type PontoDoPatrimonio } from "./grafico-patrimonio";
import { GraficoPorModalidade } from "./grafico-por-modalidade";
import { LINK_DE_ACAO, Painel, Reais, Seta, Vazio } from "./ui";

/** A legenda do grafico de linha: o saldo e o anel de cada aporte. */
const LEGENDA_DO_SALDO = (
  <p className="flex items-center gap-4 text-[0.75rem] text-m-texto-3">
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="h-0.5 w-3.5 rounded-full bg-m-ouro" />
      Saldo no fim do mês
    </span>
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className="h-2 w-2 rounded-full border-[1.5px] border-m-ouro bg-m-painel"
      />
      Aporte
    </span>
  </p>
);

export type FatiaDaCarteira = {
  id: string;
  nome: string;
  capital: number;
  /** Participacao media do empreendimento, pesada pelo capital. */
  taxa: number;
};

/*
 * As cores das fatias da carteira, na ordem do maior para o menor: o ouro do
 * tema primeiro, depois quatro tons que funcionam sobre o branco e sobre o
 * quase preto (luminosidade do meio, croma moderado).
 */
const CORES = ["var(--m-ouro)", "#6f8fe0", "#3fae84", "#a184e0", "#e0866a"];

/**
 * A Visao geral da mesa (desde 14/12/2026, por pedido): tudo o que a carteira
 * é, numa tela, sem nada do Inicio do celular.
 *
 * A primeira dobra responde as duas perguntas de quem abre: **quanto eu
 * tenho** e **de onde veio**. A esquerda, o patrimonio e o grafico do saldo;
 * a direita, o resumo que explica o numero (aportado, rendimento,
 * participacao, creditos) e o atalho para simular. Embaixo, numa grade de
 * 8 + 4 colunas que se repete:
 *
 * 1. os creditos mensais dos ultimos doze meses e onde esta o capital;
 * 2. a obra e as ultimas movimentacoes, cada uma com o caminho para a secao.
 */
export function VisaoGeral({
  saldo,
  aportado,
  quantidadeDeAportes,
  rendimento,
  rentabilidade,
  participacao,
  meses,
  pontos,
  porModalidade,
  creditos,
  fatias,
  obra,
  recentes,
  empreendimentos,
  selecionado,
}: {
  saldo: number;
  aportado: number;
  quantidadeDeAportes: number;
  rendimento: number;
  rentabilidade: number;
  participacao: number;
  meses: number;
  pontos: PontoDoPatrimonio[];
  /**
   * Com contratos `final` e `mensal`, a serie de cada modalidade: a linha do
   * saldo só dos `final` e o credito de cada mes só dos `mensal`. `null` com
   * uma modalidade só, e ai o grafico é o do patrimonio inteiro.
   */
  porModalidade: { final: PontoDoPatrimonio[]; mensal: MesDoMensal[] } | null;
  creditos: {
    meses: { competencia: string; valor: number }[];
    atual: string;
    total: number;
    ultimo: { data: string; valor: number } | null;
    /** Ha contrato `mensal` no recorte — sem ele nao ha credito a esperar. */
    temMensal: boolean;
  };
  fatias: FatiaDaCarteira[];
  obra: Obra | null;
  recentes: ItemDoHistorico[];
  empreendimentos: { id: string; nome: string }[];
  selecionado: string | null;
}) {
  const vazia = quantidadeDeAportes === 0;

  return (
    <div className="grid grid-cols-12 gap-5">
      {/* ------------------------------------------------ o patrimonio -- */}
      <section
        aria-labelledby="mesa-patrimonio-titulo"
        className="painel-mesa col-span-8 px-7 pt-6 pb-5"
      >
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <h2 id="mesa-patrimonio-titulo" className="text-sm font-medium text-m-texto-2">
              Patrimônio
            </h2>
            <p className="valor-sensivel mt-2 text-[3.25rem] leading-none font-extralight tracking-[-0.04em] text-m-texto">
              <Reais valor={formatarMoeda(saldo)} />
            </p>
            {vazia ? (
              <p className="mt-4 max-w-md text-sm leading-relaxed text-m-texto-2">
                O seu patrimônio aparece aqui assim que o primeiro aporte for registrado.
              </p>
            ) : (
              <p className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                <span className="valor-sensivel inline-flex items-center rounded-full bg-m-ganho/[0.12] px-2 py-0.5 text-[0.75rem] font-semibold text-m-ganho">
                  +{formatarPercentual(rentabilidade)}
                </span>
                <span className="valor-sensivel font-medium text-m-ganho">
                  +{formatarMoeda(rendimento)}
                </span>
                <span className="text-m-texto-3">
                  de rendimento em {meses} {meses === 1 ? "mês" : "meses"}
                </span>
              </p>
            )}
          </div>

          <FiltroDaMesa empreendimentos={empreendimentos} selecionado={selecionado} />
        </div>

        {porModalidade ? (
          // As duas modalidades: um grafico para cada, com o seletor no canto.
          <div className="mt-5">
            <GraficoPorModalidade
              final={porModalidade.final}
              mensal={porModalidade.mensal}
              atual={creditos.atual}
              altura={232}
              legendaDoFinal={LEGENDA_DO_SALDO}
              legendaDoMensal={
                <p className="flex items-center gap-4 text-[0.75rem] text-m-texto-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden className="h-2.5 w-2 rounded-[2px] bg-m-ouro/40" />
                    Crédito do mês
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden className="h-2.5 w-2 rounded-[2px] bg-m-ouro" />
                    Mês atual
                  </span>
                </p>
              }
            />
          </div>
        ) : (
          pontos.length > 1 && (
            <div className="mt-5">
              <GraficoDoPatrimonio pontos={pontos} altura={232} cabecalho={LEGENDA_DO_SALDO} />
            </div>
          )
        )}
      </section>

      {/* ---------------------------------------------------- o resumo -- */}
      <section
        aria-labelledby="mesa-resumo-titulo"
        className="painel-mesa col-span-4 flex flex-col"
      >
        <h2
          id="mesa-resumo-titulo"
          className="px-6 pt-6 pb-2 text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto"
        >
          Resumo da carteira
        </h2>
        <dl className="px-6">
          <LinhaDoResumo
            rotulo="Total aportado"
            nota={quantidadeDeAportes === 1 ? "Em 1 aporte" : `Em ${quantidadeDeAportes} aportes`}
            valor={<Reais valor={formatarMoeda(aportado)} />}
          />
          <LinhaDoResumo
            rotulo="Rendimento"
            nota={`${formatarPercentual(rentabilidade)} sobre o aportado`}
            valor={
              <span className="text-m-ganho">
                +<Reais valor={formatarMoeda(rendimento)} />
              </span>
            }
          />
          <LinhaDoResumo
            rotulo="Participação"
            // Juros simples, como na retrospectiva: 2,5% ao mes sao 30% ao ano.
            nota={`${formatarPercentual(participacao * 12)} ao ano`}
            valor={<>{formatarPercentual(participacao)} ao mês</>}
            sensivel={false}
          />
          <LinhaDoResumo
            rotulo="Créditos recebidos"
            nota={
              creditos.ultimo
                ? `Último em ${formatarDataCurta(creditos.ultimo.data)}`
                : creditos.temMensal
                  ? "Lançados todo dia 17"
                  : "Contratos com retorno no fim do prazo"
            }
            valor={<Reais valor={formatarMoeda(creditos.total)} />}
          />
        </dl>

        <div className="mt-auto p-4 pt-3">
          <LinkDaSecao
            aba="simular"
            className="group flex h-12 w-full items-center justify-between gap-3 rounded-2xl bg-m-acao px-4 text-sm font-semibold text-m-sobre-acao transition-opacity duration-150 hover:opacity-90 active:opacity-80"
          >
            <span className="inline-flex items-center gap-2.5">
              <IconeSimulador className="h-4 w-4" />
              Simular novo aporte
            </span>
            <Seta />
          </LinkDaSecao>
        </div>
      </section>

      {/* ----------------------------------- creditos e onde esta o capital -- */}
      <Painel
        titulo="Créditos mensais"
        className="col-span-8"
        acao={
          creditos.total > 0 ? (
            <p className="text-[0.8125rem] text-m-texto-2">
              <span className="valor-sensivel font-medium text-m-texto">
                {formatarMoeda(somaDosMeses(creditos.meses))}
              </span>{" "}
              nos últimos 12 meses
            </p>
          ) : null
        }
      >
        {creditos.total > 0 ? (
          <GraficoDeCreditos meses={creditos.meses} atual={creditos.atual} />
        ) : (
          <Vazio>
            {creditos.temMensal
              ? "Os créditos dos seus contratos mensais aparecem aqui quando são lançados, todo dia 17."
              : "Seus contratos pagam no fim do prazo: o rendimento fica no saldo, e não há crédito mensal."}
          </Vazio>
        )}
      </Painel>

      <Painel titulo="Onde está seu capital" className="col-span-4">
        {fatias.length > 0 ? (
          <Composicao fatias={fatias} />
        ) : (
          <Vazio>Nenhum contrato neste recorte.</Vazio>
        )}
      </Painel>

      {/* ------------------------------------- a obra e as movimentacoes -- */}
      <Painel
        titulo="Sua obra"
        className="col-span-8"
        acao={
          obra ? (
            <LinkDaSecao aba="obras" className={LINK_DE_ACAO}>
              Abrir obra
              <Seta />
            </LinkDaSecao>
          ) : null
        }
      >
        {obra ? <ResumoDaObra obra={obra} /> : <Vazio>Nenhuma obra ainda.</Vazio>}
      </Painel>

      <Painel
        titulo="Últimas movimentações"
        className="col-span-4"
        acao={
          recentes.length > 0 ? (
            <LinkDaSecao aba="extrato" className={LINK_DE_ACAO}>
              Extrato
              <Seta />
            </LinkDaSecao>
          ) : null
        }
      >
        {recentes.length > 0 ? (
          <ol className="-my-2.5">
            {recentes.map(({ aporte }) => {
              const [ano, mes, dia] = aporte.data.split("-").map(Number);
              return (
                <li
                  key={aporte.id}
                  className="flex items-center gap-3.5 border-b border-m-tinta/[0.06] py-3 last:border-0"
                >
                  <time
                    dateTime={aporte.data}
                    className="flex w-10 shrink-0 flex-col items-center rounded-xl bg-m-tinta/[0.04] py-1.5 leading-none"
                  >
                    <span className="text-[0.9375rem] font-semibold text-m-texto">{dia}</span>
                    <span className="mt-1 text-[0.625rem] text-m-texto-3">
                      {MESES_CURTOS[mes - 1]} {String(ano).slice(2)}
                    </span>
                  </time>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-medium text-m-texto">
                      {aporte.tipo}
                    </p>
                    <p className="mt-0.5 truncate text-[0.75rem] text-m-texto-3">
                      {aporte.empreendimentoNome}
                    </p>
                  </div>
                  <p className="valor-sensivel shrink-0 text-[0.8125rem] font-medium text-m-texto">
                    +{formatarMoeda(aporte.valor)}
                  </p>
                </li>
              );
            })}
          </ol>
        ) : (
          <Vazio>Nenhum aporte ainda.</Vazio>
        )}
      </Painel>
    </div>
  );
}

/** Uma linha do resumo: o rotulo e a nota a esquerda, o valor a direita. */
function LinhaDoResumo({
  rotulo,
  nota,
  valor,
  sensivel = true,
}: {
  rotulo: string;
  nota: string;
  valor: React.ReactNode;
  sensivel?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-m-tinta/[0.06] py-3.5 last:border-0">
      <div className="min-w-0">
        <dt className="text-[0.8125rem] text-m-texto-2">{rotulo}</dt>
        <dd className="mt-0.5 text-[0.75rem] text-m-texto-3">{nota}</dd>
      </div>
      <dd
        className={`shrink-0 text-right text-[1.0625rem] font-medium tracking-[-0.01em] text-m-texto ${
          sensivel ? "valor-sensivel" : ""
        }`}
      >
        {valor}
      </dd>
    </div>
  );
}

/**
 * A carteira por empreendimento: uma barra cheia dividida na proporcao do
 * capital de cada um, e embaixo a lista com o valor, a fatia e a
 * participacao. A barra da a proporcao num olhar; a lista, o numero.
 */
function Composicao({ fatias }: { fatias: FatiaDaCarteira[] }) {
  const total = fatias.reduce((soma, f) => soma + f.capital, 0);
  return (
    <div>
      <p className="valor-sensivel text-[1.75rem] leading-none font-extralight tracking-[-0.03em] text-m-texto">
        <Reais valor={formatarMoeda(total)} />
      </p>
      <p className="mt-2 text-[0.75rem] text-m-texto-3">
        Capital em {fatias.length} {fatias.length === 1 ? "empreendimento" : "empreendimentos"}
      </p>

      <div
        aria-hidden
        className="grafico-sensivel mt-5 flex h-2 gap-[3px] overflow-hidden rounded-full"
      >
        {fatias.map((f, i) => (
          <span
            key={f.id}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(f.capital / total) * 100}%`,
              background: CORES[i % CORES.length],
            }}
          />
        ))}
      </div>

      <ul className="mt-3">
        {fatias.map((f, i) => (
          <li
            key={f.id}
            className="flex items-center gap-3 border-b border-m-tinta/[0.06] py-3 last:border-0"
          >
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: CORES[i % CORES.length] }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.8125rem] font-medium text-m-texto">{f.nome}</p>
              <p className="mt-0.5 text-[0.75rem] text-m-texto-3">
                {formatarPercentual(f.taxa)} ao mês
              </p>
            </div>
            <div className="text-right">
              <p className="valor-sensivel text-[0.8125rem] font-medium text-m-texto">
                {formatarMoeda(f.capital)}
              </p>
              <p className="mt-0.5 text-[0.75rem] text-m-texto-3">
                {formatarPercentual(f.capital / total, 0)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A obra em resumo: o nome, onde fica, o andamento e quando foi atualizada
 * (sem previsao de entrega, por pedido de 14/12/2026) — e a foto
 * mais recente a esquerda, quando houver. **Sem foto, nao ha caixa vazia**: a
 * ficha ocupa a largura toda, e o andamento ganha o espaco.
 *
 * O andamento é a media das etapas, numa barra com um segmento por etapa —
 * cada segmento cheio na medida da propria etapa.
 */
function ResumoDaObra({ obra }: { obra: Obra }) {
  const foto = obra.imagens[0];
  const media = mediaDasEtapas(obra.etapas);
  const concluidas = etapasConcluidas(obra.etapas);
  const local = [obra.cidade, obra.uf].filter(Boolean).join(" · ");

  const ficha = (
    <div className="flex min-w-0 flex-col">
      <p className="truncate text-[1.125rem] font-semibold tracking-[-0.015em] text-m-texto">
        {obra.nome}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-m-texto-2">
        {obra.status && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-m-ouro" />
            {obra.status}
          </span>
        )}
        {local && (
          <span className="inline-flex items-center gap-1">
            <IconeLocal className="h-3.5 w-3.5 text-m-texto-3" />
            {local}
          </span>
        )}
      </div>

      {media !== null && (
        <div className="mt-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[0.8125rem] text-m-texto-2">Andamento da incorporação</p>
              <p className="mt-1.5 text-[2.25rem] leading-none font-extralight tracking-[-0.04em] text-m-texto">
                {Math.round(media)}%
              </p>
            </div>
            <p className="text-right text-[0.75rem] text-m-texto-3">
              {concluidas} de {obra.etapas.length}{" "}
              {obra.etapas.length === 1 ? "etapa aprovada" : "etapas aprovadas"}
            </p>
          </div>
          <div aria-hidden className="mt-3.5 flex gap-1">
            {obra.etapas.map((etapa) => (
              <span
                key={etapa.id}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-m-tinta/[0.08]"
              >
                <span
                  className="block h-full rounded-full bg-m-ouro"
                  style={{ width: `${etapa.percentual}%` }}
                />
              </span>
            ))}
          </div>
        </div>
      )}

      {obra.atualizadoEm && (
        <dl className="mt-auto pt-5 text-[0.8125rem]">
          <dt className="text-m-texto-3">Atualizada em</dt>
          <dd className="mt-0.5 font-medium text-m-texto">
            {formatarDataCurta(obra.atualizadoEm)}
          </dd>
        </dl>
      )}
    </div>
  );

  if (!foto) return ficha;

  return (
    <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-6">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-m-tinta/[0.04]">
        {/* URL assinada do Storage: o otimizador do Next nao alcanca. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={foto.url}
          alt={foto.nome || `Foto da obra ${obra.nome}`}
          className="h-full w-full object-cover"
        />
      </div>
      {ficha}
    </div>
  );
}

/** Em centavos, para o resto do ponto flutuante nao chegar ao ultimo digito. */
function somaDosMeses(meses: { valor: number }[]): number {
  return meses.reduce((soma, m) => soma + Math.round(m.valor * 100), 0) / 100;
}
