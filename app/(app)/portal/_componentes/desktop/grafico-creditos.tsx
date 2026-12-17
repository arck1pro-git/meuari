"use client";

import { useState } from "react";
import { formatarCompetencia, formatarMoeda, MESES_CURTOS } from "@/lib/portal/formato";

/**
 * Os creditos dos ultimos doze meses, uma barra por mes, na mesa do desktop.
 *
 * Barras estreitas (no maximo 28px), centradas na coluna do mes, em ouro
 * translucido; o mes corrente em ouro cheio, o "agora" de todo o portal. O
 * valor de cada mes aparece no alto, ao passar o ponteiro ou o foco — doze
 * numeros fixos sobre as barras seriam ruido. Sem ponteiro, o rotulo mostra o
 * ultimo mes com credito.
 *
 * Feito com `flex`, e nao SVG: sao retangulos alinhados por baixo, e o CSS
 * ja os distribui pela largura sem medir nada. As cores sao as do tema.
 */
export function GraficoDeCreditos({
  meses,
  atual,
}: {
  meses: { competencia: string; valor: number }[];
  /** `AAAA-MM` do mes corrente. */
  atual: string;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const maior = Math.max(...meses.map((m) => m.valor), 1);
  const ultimoComCredito = meses.findLastIndex((m) => m.valor > 0);
  const indice = ativo ?? (ultimoComCredito >= 0 ? ultimoComCredito : null);
  const mostrado = indice !== null ? meses[indice] : null;

  return (
    <div className="grafico-sensivel">
      <p aria-live="polite" className="valor-sensivel h-5 text-[0.8125rem] text-m-texto-2">
        {mostrado ? (
          <>
            <span className="first-letter:uppercase">
              {formatarCompetencia(mostrado.competencia)}
            </span>
            <span className="text-m-texto-3"> · </span>
            <span className="font-medium text-m-texto">
              {mostrado.valor > 0 ? formatarMoeda(mostrado.valor) : "sem crédito"}
            </span>
          </>
        ) : null}
      </p>

      <div className="relative mt-4">
        {/* Duas linhas de grade, a metade e o topo: a escala sem numeros. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          <span className="border-t border-dashed border-m-tinta/[0.08]" />
          <span className="border-t border-dashed border-m-tinta/[0.08]" />
          <span className="border-t border-m-tinta/[0.12]" />
        </div>

        <ul className="relative flex h-36 items-end" onPointerLeave={() => setAtivo(null)}>
          {meses.map((mes, i) => {
            const corrente = mes.competencia === atual;
            const aceso = indice === i;
            const altura = mes.valor > 0 ? Math.max(3, (mes.valor / maior) * 100) : 0;
            return (
              <li key={mes.competencia} className="flex h-full flex-1 justify-center">
                <button
                  type="button"
                  aria-label={`${formatarCompetencia(mes.competencia)}: ${
                    mes.valor > 0 ? formatarMoeda(mes.valor) : "sem crédito"
                  }`}
                  onPointerEnter={() => setAtivo(i)}
                  onFocus={() => setAtivo(i)}
                  onBlur={() => setAtivo(null)}
                  className="flex h-full w-full max-w-7 items-end rounded-md"
                >
                  <span
                    className={`block w-full rounded-t-[6px] rounded-b-[2px] transition-[background-color,opacity] duration-150 ${
                      mes.valor === 0
                        ? "h-[2px] bg-m-tinta/[0.1]"
                        : corrente
                          ? "bg-m-ouro"
                          : aceso
                            ? "bg-m-ouro/70"
                            : "bg-m-ouro/30"
                    }`}
                    style={mes.valor > 0 ? { height: `${altura}%` } : undefined}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ul aria-hidden className="mt-2.5 flex">
        {meses.map((mes) => {
          const [, numero] = mes.competencia.split("-").map(Number);
          return (
            <li
              key={mes.competencia}
              className={`flex-1 text-center text-[0.6875rem] ${
                mes.competencia === atual ? "font-medium text-m-ouro-texto" : "text-m-texto-3"
              }`}
            >
              {MESES_CURTOS[numero - 1]}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
