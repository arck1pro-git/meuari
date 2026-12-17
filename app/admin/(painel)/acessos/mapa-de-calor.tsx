"use client";

import { useId, useState } from "react";
import type { MapaDaTela } from "@/lib/admin/telemetria";
import { GRADE, NOME_DA_FORMA, nomeDaTela } from "@/lib/admin/telas";

/**
 * Onde se toca em cada tela do portal (pedido de 17/12/2026: "mapa de calor
 * das telas").
 *
 * **Sem captura de tela por baixo.** O painel nao tem como abrir o portal de
 * um investidor, e foto da tela de alguem seria dado a mais. O desenho é a
 * pagina em proporcao — a largura da janela e a altura da pagina inteira, pela
 * mediana dos toques —, com o topo, o meio e o pe marcados, e ao lado o que
 * mais se tocou nela. É o bastante para ler "ninguem desce ate o fim" ou "o
 * toque se concentra no alto, a direita".
 *
 * Rampa sequencial de um tom (o mesmo do calendario): cor para "quanto". Cada
 * celula da grade é um borrao cuja opacidade segue a contagem contra a celula
 * mais tocada da tela; o filtro de desfoque funde as vizinhas numa mancha só.
 * O balao do ponteiro diz a contagem de cada celula.
 *
 * Celular e computador sao mapas separados: o portal tem um desenho em cada
 * um, e somar os dois desenharia uma tela que nao existe.
 */
export function MapaDeCalor({ telas }: { telas: MapaDaTela[] }) {
  const [escolhida, setEscolhida] = useState(0);
  const filtro = useId().replace(/:/g, "");
  const tela = telas[Math.min(escolhida, telas.length - 1)];

  if (!tela) return null;

  const maior = Math.max(1, ...tela.celulas.map(([, , n]) => n));
  // A largura do desenho é fixa; a altura segue a proporcao da pagina.
  const largura = tela.forma === "mesa" ? 320 : 200;
  const altura = Math.round(largura * tela.proporcao);
  const celulaX = largura / GRADE.colunas;
  const celulaY = altura / GRADE.linhas;
  /*
   * A mancha é redonda e do tamanho da largura da celula, e nao da celula: numa
   * pagina curta a linha da grade tem 4 px de altura, e o toque virava um risco
   * apagado.
   */
  const raio = celulaX * 0.9;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,15rem)_auto_minmax(0,1fr)]">
      {/* As telas, das mais tocadas para baixo. Lista e nao seletor: sao
          poucas, e ver todas de uma vez ja diz onde se toca mais. */}
      <ul className="flex flex-wrap gap-1.5 lg:flex-col" aria-label="Telas">
        {telas.map((t, i) => {
          const ativa = t === tela;
          return (
            <li key={`${t.forma}|${t.tela}`}>
              <button
                type="button"
                aria-pressed={ativa}
                onClick={() => setEscolhida(i)}
                className={`flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-azul ${
                  ativa
                    ? "bg-marinho text-white"
                    : "bg-zinc-50 text-neutral-600 hover:bg-zinc-100"
                }`}
              >
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{nomeDaTela(t.tela)}</span>
                  <span className={ativa ? "text-white/70" : "text-neutral-400"}>
                    {" "}
                    · {NOME_DA_FORMA[t.forma]}
                  </span>
                </span>
                <span className="shrink-0 font-bold tabular-nums">{t.toques}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <figure className="mx-auto">
        <div
          data-lenis-prevent
          className="max-h-[32rem] overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50"
        >
          <svg
            width={largura}
            height={altura}
            viewBox={`0 0 ${largura} ${altura}`}
            role="img"
            aria-label={`Mapa de calor de ${nomeDaTela(tela.tela)} no ${NOME_DA_FORMA[
              tela.forma
            ].toLowerCase()}: ${tela.toques} toques de ${tela.pessoas} ${
              tela.pessoas === 1 ? "pessoa" : "pessoas"
            }`}
            className="block"
          >
            <defs>
              <filter id={filtro} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation={raio * 0.45} />
              </filter>
            </defs>

            {/* Marcas do topo, do meio e do pe: a pagina é alta, e sem elas
                nao se sabe em que altura uma mancha esta. */}
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1={0}
                x2={largura}
                y1={altura * f}
                y2={altura * f}
                stroke="#e4e4e7"
                strokeDasharray="3 4"
              />
            ))}

            <g filter={`url(#${filtro})`}>
              {tela.celulas.map(([c, l, n]) => (
                <circle
                  key={`${c}-${l}`}
                  cx={(c + 0.5) * celulaX}
                  cy={(l + 0.5) * celulaY}
                  r={raio}
                  fill="#4338ca"
                  fillOpacity={0.25 + 0.75 * (n / maior)}
                />
              ))}
            </g>

            {/* A camada do ponteiro: sem desfoque, uma celula por toque
                contado, com a contagem no balao. */}
            {tela.celulas.map(([c, l, n]) => (
              <circle
                key={`alvo-${c}-${l}`}
                cx={(c + 0.5) * celulaX}
                cy={(l + 0.5) * celulaY}
                r={raio}
                fill="transparent"
              >
                {/* Um texto so: varios nos de texto dentro de <title> quebram a hidratacao. */}
                <title>{`${n} ${n === 1 ? "toque" : "toques"}`}</title>
              </circle>
            ))}
          </svg>
        </div>
        <figcaption className="mt-2 flex items-center justify-between gap-3 text-[0.6875rem] text-neutral-500">
          <span>Topo da página</span>
          <span className="flex items-center gap-1">
            Menos
            {[0.25, 0.5, 0.75, 1].map((o) => (
              <span
                key={o}
                aria-hidden
                className="size-2.5 rounded-full bg-[#4338ca]"
                style={{ opacity: o }}
              />
            ))}
            Mais
          </span>
        </figcaption>
      </figure>

      <div className="min-w-0">
        <p className="text-xs text-neutral-500">
          {tela.toques} {tela.toques === 1 ? "toque" : "toques"} de {tela.pessoas}{" "}
          {tela.pessoas === 1 ? "pessoa" : "pessoas"}, numa página{" "}
          {tela.proporcao >= 1.2
            ? `${tela.proporcao.toFixed(1).replace(".", ",")} vezes mais alta que larga`
            : "da altura da janela"}
          .
        </p>
        <h3 className="mt-4 text-xs font-bold text-tinta">Mais tocado nesta tela</h3>
        {tela.alvos.length === 0 ? (
          <p className="mt-2 text-xs text-neutral-500">
            Só toques fora de botões e links.
          </p>
        ) : (
          <ol className="mt-2 divide-y divide-zinc-200 border-t border-zinc-200">
            {tela.alvos.map((a) => (
              <li
                key={a.alvo}
                className="flex items-baseline justify-between gap-3 py-2 text-xs"
              >
                <span className="min-w-0 truncate font-medium text-tinta">
                  {a.alvo}
                </span>
                <span className="shrink-0 font-bold tabular-nums text-tinta">
                  {a.toques}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-4 text-[0.6875rem] leading-snug text-neutral-400">
          O mapa é da página: o que fica preso na tela (cabeçalho, botão
          flutuante, janelas) entra só na lista de botões.
        </p>
      </div>
    </div>
  );
}
