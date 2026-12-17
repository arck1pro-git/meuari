"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatarMoeda, formatarPercentual } from "@/lib/portal/formato";
import {
  APORTE_MAXIMO,
  APORTE_MINIMO,
  FAIXAS,
  simular,
  type ContratoParaSimular,
  type Simulacao,
} from "@/lib/portal/simulacao";
import { registrarInteresse, registrarSimulacao } from "@/app/(app)/simulador/acoes";
import { WHATSAPP } from "../dialogo-aporte";
import { Reais, Seta } from "./ui";

/** Os valores de um clique, na faixa comercial — do piso para cima. */
const ATALHOS = [
  { valor: APORTE_MINIMO, rotulo: "50 mil" },
  { valor: 100_000, rotulo: "100 mil" },
  { valor: 250_000, rotulo: "250 mil" },
  { valor: 500_000, rotulo: "500 mil" },
];

/** O passo da regua: de dez em dez mil. */
const PASSO = 10_000;

/** Quanto o valor precisa ficar parado para a simulacao ser registrada, em ms. */
const PAUSA_PARA_REGISTRAR = 1500;

const milhar = new Intl.NumberFormat("pt-BR");

/** `250000` -> `250 mil`; `1000000` -> `1 mi`. Para a regua. */
function curto(valor: number): string {
  if (valor >= 1_000_000) {
    return `${(valor / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  }
  return `${Math.round(valor / 1_000)} mil`;
}

/** Diferenca em centavos, para o resto do ponto flutuante nao aparecer. */
function menos(a: number, b: number): number {
  return (Math.round(a * 100) - Math.round(b * 100)) / 100;
}

type Registro = { chave: string; id: Promise<string | null> };

/**
 * Registra a simulacao uma vez por contrato e valor. Devolve a promessa do id
 * da linha, que o "Quero fazer este aporte" usa para marcar o interesse.
 */
function registrarUmaVez(
  registro: React.RefObject<Registro | null>,
  contratoId: string,
  aporte: number,
): Promise<string | null> {
  const chave = `${contratoId}:${aporte}`;
  if (registro.current?.chave === chave) return registro.current.id;
  const id = registrarSimulacao({ contratoId, aporte }).then(
    (resposta) => resposta.id,
    () => null,
  );
  registro.current = { chave, id };
  return id;
}

/**
 * O simulador da mesa (desde 14/12/2026, por pedido): **uma secao propria**,
 * e nao mais um cartao no canto de Aportes. A esquerda a pessoa monta o
 * aporte — o contrato, o valor digitado ou arrastado na regua, os atalhos —;
 * a direita a resposta, **ao vivo**: cada mudanca refaz a conta na hora, sem
 * botao de "simular" no meio.
 *
 * - **A regua mostra as faixas.** Onde o aporte, somado ao capital do
 *   contrato, alcanca um degrau de participacao, ha uma marca com a taxa
 *   nova. A pessoa ve o degrau antes de chegar nele.
 * - **A escada do contrato** (as faixas da forma e do prazo dele) fica na
 *   resposta, com o degrau de hoje e o que o aporte alcanca.
 * - **Hoje × com o aporte**: duas barras, do credito mensal (contrato mensal)
 *   ou do aporte e do que ele vira no fim do prazo (contrato final).
 *
 * A conta é a mesma do celular (`simular`, em `lib/portal/simulacao.ts`): o
 * aporte entra no contrato que a pessoa ja tem, na participacao dele, e só a
 * faixa pode subi-la.
 *
 * **O registro.** Sem botao de simular, a simulacao é registrada
 * (`registrarSimulacao`, que refaz a conta no servidor) quando o valor fica
 * parado por um segundo e meio, a partir do piso, uma vez por contrato e
 * valor — e só depois que a pessoa mexeu: o valor de partida nao conta. "Quero
 * fazer este aporte" registra na hora, se ainda nao foi, marca o interesse
 * (`registrarInteresse`) e abre o comercial.
 */
export function SimuladorDaMesa({ contratos }: { contratos: ContratoParaSimular[] }) {
  const [escolhido, setEscolhido] = useState(0);
  const [valor, setValor] = useState(100_000);
  const [mexeu, setMexeu] = useState(false);
  const registro = useRef<Registro | null>(null);
  const idCampo = useId();
  const idRegua = useId();

  const contrato = contratos[Math.min(escolhido, contratos.length - 1)];
  const resultado = useMemo(() => simular({ contrato, aporte: valor }), [contrato, valor]);
  const escada = FAIXAS[resultado.forma][resultado.prazo] ?? [];

  useEffect(() => {
    if (!mexeu || valor < APORTE_MINIMO) return;
    const relogio = window.setTimeout(
      () => registrarUmaVez(registro, contrato.id, valor),
      PAUSA_PARA_REGISTRAR,
    );
    return () => window.clearTimeout(relogio);
  }, [mexeu, contrato.id, valor]);

  function mudarValor(novo: number) {
    setValor(novo);
    setMexeu(true);
  }

  function quero() {
    if (valor <= 0) return;
    registrarUmaVez(registro, contrato.id, valor).then((id) => {
      if (id) registrarInteresse(id).catch(() => {});
    });
  }

  /*
   * As marcas da regua: os degraus que o aporte alcanca dentro dela, cada um
   * no valor de aporte que leva o capital do contrato ate ele.
   */
  const marcas = escada
    .filter((f) => f.taxa > contrato.taxa)
    .map((f) => ({ taxa: f.taxa, aporte: f.aPartirDe - contrato.capital }))
    .filter((m) => m.aporte > APORTE_MINIMO && m.aporte <= APORTE_MAXIMO);

  const naRegua = Math.min(APORTE_MAXIMO, Math.max(APORTE_MINIMO, valor));
  const progresso = (naRegua - APORTE_MINIMO) / (APORTE_MAXIMO - APORTE_MINIMO);

  return (
    <div className="grid grid-cols-12 gap-5">
      {/* --------------------------------------------- monte o aporte -- */}
      <section
        id="simular-desktop"
        aria-labelledby="simular-montar"
        className="painel-mesa col-span-5 flex flex-col p-7"
      >
        <h2
          id="simular-montar"
          className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto"
        >
          Monte o aporte
        </h2>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-m-texto-2">
          O aporte entra no contrato que você já tem, na participação dele.
        </p>

        <fieldset className="mt-6">
          <legend className="mb-2.5 text-[0.8125rem] text-m-texto-2">
            {contratos.length > 1 ? "Em qual contrato" : "Contrato"}
          </legend>
          <div className="space-y-2">
            {contratos.map((c, i) => {
              const marcado = i === escolhido;
              return (
                <label
                  key={c.id}
                  className={`flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-m-ouro ${
                    contratos.length > 1 ? "cursor-pointer" : ""
                  } ${
                    marcado
                      ? "border-m-ouro/60 bg-m-ouro/[0.06]"
                      : "border-m-tinta/[0.08] hover:border-m-tinta/[0.16]"
                  }`}
                >
                  <input
                    type="radio"
                    name="contrato-da-mesa"
                    checked={marcado}
                    onChange={() => {
                      setEscolhido(i);
                      setMexeu(true);
                    }}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                      marcado ? "border-m-ouro" : "border-m-tinta/25"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full bg-m-ouro transition-transform duration-150 ${
                        marcado ? "scale-100" : "scale-0"
                      }`}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-m-texto">
                      {c.empreendimento}
                    </span>
                    <span className="mt-0.5 block text-[0.75rem] text-m-texto-3">
                      <span className="valor-sensivel">{formatarMoeda(c.capital)}</span> ·{" "}
                      {formatarPercentual(c.taxa)} ao mês ·{" "}
                      {c.modalidade === "mensal" ? "crédito mensal" : "retorno no fim"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label htmlFor={idCampo} className="mt-7 block text-[0.8125rem] text-m-texto-2">
          Quanto você quer aportar?
        </label>
        <div className="mt-2 flex items-baseline gap-2.5 border-b border-m-tinta/[0.12] pb-2 transition-colors duration-150 focus-within:border-m-ouro">
          <span className="text-[1.5rem] font-extralight text-m-texto-3">R$</span>
          <input
            id={idCampo}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={valor > 0 ? milhar.format(valor) : ""}
            onChange={(evento) => {
              const digitos = evento.target.value.replace(/\D/g, "").slice(0, 10);
              mudarValor(digitos ? Number(digitos) : 0);
            }}
            className="valor-sensivel w-full min-w-0 bg-transparent text-[2.75rem] leading-tight font-extralight tracking-[-0.035em] text-m-texto placeholder:text-m-texto-3 focus:outline-none focus-visible:outline-none"
          />
        </div>

        {/* A regua, com os degraus de participacao marcados em cima. */}
        <div className="mt-7">
          <div aria-hidden className="relative h-6">
            {marcas.map((m) => {
              const x = (m.aporte - APORTE_MINIMO) / (APORTE_MAXIMO - APORTE_MINIMO);
              const alcancada = valor >= m.aporte;
              return (
                <span
                  key={m.taxa}
                  className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
                  style={{ left: `${x * 100}%` }}
                >
                  <span
                    className={`text-[0.6875rem] font-semibold transition-colors duration-150 ${
                      alcancada ? "text-m-ouro-texto" : "text-m-texto-3"
                    }`}
                  >
                    {formatarPercentual(m.taxa)}
                  </span>
                  <span
                    className={`mt-0.5 h-1.5 w-px ${alcancada ? "bg-m-ouro" : "bg-m-tinta/30"}`}
                  />
                </span>
              );
            })}
          </div>
          <input
            id={idRegua}
            type="range"
            min={APORTE_MINIMO}
            max={APORTE_MAXIMO}
            step={PASSO}
            value={naRegua}
            aria-label="Valor do aporte"
            aria-valuetext={formatarMoeda(naRegua)}
            onChange={(evento) => mudarValor(Number(evento.target.value))}
            className="regua-mesa"
            style={{ "--progresso": `${progresso * 100}%` } as React.CSSProperties}
          />
          <div aria-hidden className="mt-1 flex justify-between text-[0.6875rem] text-m-texto-3">
            <span>{curto(APORTE_MINIMO)}</span>
            <span>{curto(APORTE_MAXIMO)}</span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {ATALHOS.map((atalho) => (
            <button
              key={atalho.valor}
              type="button"
              aria-pressed={valor === atalho.valor}
              onClick={() => mudarValor(atalho.valor)}
              className={`rounded-full px-3.5 py-1.5 text-[0.75rem] font-medium transition-colors duration-150 ${
                valor === atalho.valor
                  ? "bg-m-texto text-m-chao"
                  : "bg-m-tinta/[0.05] text-m-texto-2 hover:bg-m-tinta/[0.09] hover:text-m-texto"
              }`}
            >
              {atalho.rotulo}
            </button>
          ))}
        </div>

        <p className="mt-auto pt-6 text-[0.75rem] leading-relaxed text-m-texto-3">
          {valor > 0 && valor < APORTE_MINIMO
            ? `O aporte mínimo é de ${formatarMoeda(APORTE_MINIMO)}.`
            : valor > APORTE_MAXIMO
              ? `Acima de ${formatarMoeda(APORTE_MAXIMO)}, o comercial monta a proposta com você.`
              : `Aportes de ${curto(APORTE_MINIMO)} a ${curto(APORTE_MAXIMO)}, no prazo e na forma de retorno do contrato.`}
        </p>
      </section>

      {/* ------------------------------------------------- a resposta -- */}
      <Resposta
        resultado={resultado}
        contrato={contrato}
        escada={escada}
        aoQuerer={quero}
      />
    </div>
  );
}

function Resposta({
  resultado,
  contrato,
  escada,
  aoQuerer,
}: {
  resultado: Simulacao;
  contrato: ContratoParaSimular;
  escada: { aPartirDe: number; taxa: number }[];
  aoQuerer: () => void;
}) {
  const mensal = resultado.forma === "mensal";
  const vazio = resultado.aporte <= 0;

  const principal = mensal ? resultado.mensalTotal : resultado.capitalMaisRetorno;
  const barras = mensal
    ? [
        { rotulo: "Crédito mensal hoje", valor: resultado.mensalDoContrato, forte: false },
        { rotulo: "Com o aporte", valor: resultado.mensalTotal, forte: true },
      ]
    : [
        { rotulo: "Aporte", valor: resultado.aporte, forte: false },
        { rotulo: `No fim de ${resultado.prazo} meses`, valor: resultado.capitalMaisRetorno, forte: true },
      ];
  const maior = Math.max(...barras.map((b) => b.valor), 1);

  return (
    <section
      aria-labelledby="simular-resposta"
      aria-live="polite"
      className="painel-mesa col-span-7 flex flex-col p-7"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id="simular-resposta"
          className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto"
        >
          O que esse aporte faz
        </h2>
        {resultado.subiu && !vazio && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-m-ouro/[0.14] px-2.5 py-1 text-[0.75rem] font-semibold text-m-ouro-texto">
            Participação sobe para {formatarPercentual(resultado.taxa)}
          </span>
        )}
      </div>

      <p className="mt-6 text-[0.8125rem] text-m-texto-2">
        {mensal
          ? "O crédito mensal do contrato passa a"
          : `Este aporte, no fim do prazo de ${resultado.prazo} meses`}
      </p>
      <p className="valor-sensivel mt-2 text-[3.5rem] leading-none font-extralight tracking-[-0.045em] text-m-texto">
        <Reais valor={formatarMoeda(vazio ? 0 : principal)} />
      </p>
      <p className="valor-sensivel mt-3 text-sm font-medium text-m-ganho">
        {vazio
          ? " "
          : mensal
            ? `+${formatarMoeda(menos(resultado.mensalTotal, resultado.mensalDoContrato))} a mais por mês`
            : `+${formatarMoeda(resultado.retornoTotal)} de rendimento (+${formatarPercentual(resultado.ganho, 1)})`}
      </p>

      {/* Hoje × com o aporte: duas barras na mesma escala. */}
      <div className="grafico-sensivel mt-7 space-y-3.5">
        {barras.map((barra) => (
          <div key={barra.rotulo}>
            <div className="flex items-baseline justify-between gap-4 text-[0.8125rem]">
              <span className="text-m-texto-2">{barra.rotulo}</span>
              <span
                className={`valor-sensivel font-medium ${barra.forte ? "text-m-texto" : "text-m-texto-2"}`}
              >
                {formatarMoeda(barra.valor)}
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-m-tinta/[0.06]">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                  barra.forte ? "bg-m-ouro" : "bg-m-tinta/25"
                }`}
                style={{ width: `${(barra.valor / maior) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <dl className="mt-7 grid grid-cols-3 border-y border-m-tinta/[0.07] text-[0.8125rem]">
        <div className="py-4 pr-4">
          <dt className="text-m-texto-3">Participação</dt>
          <dd className="mt-1 font-medium text-m-texto">
            {resultado.subiu && (
              <span className="text-m-texto-3">{formatarPercentual(contrato.taxa)} → </span>
            )}
            {formatarPercentual(resultado.taxa)} ao mês
          </dd>
        </div>
        <div className="border-x border-m-tinta/[0.07] px-4 py-4">
          <dt className="text-m-texto-3">Capital no contrato</dt>
          <dd className="valor-sensivel mt-1 font-medium text-m-texto">
            {formatarMoeda(resultado.capitalTotal)}
          </dd>
        </div>
        <div className="py-4 pl-4">
          <dt className="text-m-texto-3">Prazo</dt>
          <dd className="mt-1 font-medium text-m-texto">{resultado.prazo} meses</dd>
        </div>
      </dl>

      {escada.length > 0 && (
        <Escada
          escada={escada}
          capitalAntes={contrato.capital}
          resultado={resultado}
        />
      )}

      <div className="mt-auto flex items-center gap-4 pt-7">
        <a
          href={WHATSAPP}
          target="_blank"
          rel="noopener noreferrer"
          onClick={aoQuerer}
          aria-disabled={vazio}
          tabIndex={vazio ? -1 : undefined}
          className={`group inline-flex h-12 items-center gap-2.5 rounded-full bg-m-acao px-6 text-sm font-semibold text-m-sobre-acao transition-opacity duration-150 hover:opacity-90 active:opacity-80 ${
            vazio ? "pointer-events-none opacity-40" : ""
          }`}
        >
          Quero fazer este aporte
          <Seta />
        </a>
        <p className="text-[0.75rem] leading-relaxed text-m-texto-3">
          Abre a conversa com o comercial
          <br />
          com esta simulação.
        </p>
      </div>
    </section>
  );
}

/**
 * A escada de participacao do contrato: um degrau por faixa, da forma e do
 * prazo dele, com a altura pela taxa. Os degraus que o capital ja alcancava
 * ficam em ouro apagado, o que o aporte alcanca em ouro cheio, e os de cima
 * num fio. Embaixo, quanto falta para o proximo.
 */
function Escada({
  escada,
  capitalAntes,
  resultado,
}: {
  escada: { aPartirDe: number; taxa: number }[];
  capitalAntes: number;
  resultado: Simulacao;
}) {
  const menor = Math.min(...escada.map((f) => f.taxa));
  const maiorTaxa = Math.max(...escada.map((f) => f.taxa));
  const indiceAgora = escada.findLastIndex((f) => resultado.capitalTotal >= f.aPartirDe);
  const indiceAntes = escada.findLastIndex((f) => capitalAntes >= f.aPartirDe);
  const acimaDaEscada = resultado.taxa > maiorTaxa;

  return (
    <div className="mt-6">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[0.8125rem] text-m-texto-2">Escada de participação do contrato</p>
        <p className="text-[0.75rem] text-m-texto-3">
          {resultado.forma === "mensal" ? "Crédito mensal" : "Retorno no fim"} ·{" "}
          {resultado.prazo} meses
        </p>
      </div>

      <ol className="mt-3 grid grid-cols-4 items-end gap-2">
        {escada.map((faixa, i) => {
          const altura = 36 + ((faixa.taxa - menor) / Math.max(maiorTaxa - menor, 1e-9)) * 44;
          const estado =
            i === indiceAgora && !acimaDaEscada
              ? "agora"
              : i <= indiceAntes || i <= indiceAgora
                ? "alcancada"
                : "acima";
          return (
            <li key={faixa.aPartirDe} className="flex flex-col">
              <span
                className={`mb-1.5 text-[0.75rem] font-semibold ${
                  estado === "agora" ? "text-m-ouro-texto" : "text-m-texto-3"
                }`}
              >
                {formatarPercentual(faixa.taxa)}
              </span>
              <span
                aria-hidden
                className={`block rounded-t-lg rounded-b-sm transition-colors duration-300 ${
                  estado === "agora"
                    ? "bg-m-ouro"
                    : estado === "alcancada"
                      ? "bg-m-ouro/30"
                      : "bg-m-tinta/[0.07]"
                }`}
                style={{ height: altura }}
              />
              <span className="mt-1.5 text-[0.6875rem] text-m-texto-3">
                a partir de {curto(faixa.aPartirDe)}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="mt-3 text-[0.8125rem] leading-relaxed text-m-texto-2">
        {acimaDaEscada ? (
          <>
            A sua participação negociada,{" "}
            <span className="font-medium text-m-texto">
              {formatarPercentual(resultado.taxa)} ao mês
            </span>
            , já está acima da escada.
          </>
        ) : resultado.proxima ? (
          <>
            Com mais{" "}
            <span className="valor-sensivel font-medium text-m-texto">
              {formatarMoeda(resultado.proxima.falta)}
            </span>
            , a participação sobe para{" "}
            <span className="font-medium text-m-ouro-texto">
              {formatarPercentual(resultado.proxima.taxa)} ao mês
            </span>
            .
          </>
        ) : (
          "Este aporte leva o contrato ao degrau mais alto da escada."
        )}
      </p>
    </div>
  );
}
