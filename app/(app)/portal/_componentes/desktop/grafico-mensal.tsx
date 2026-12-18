"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatarCompetencia, formatarMoeda, MESES_CURTOS } from "@/lib/portal/formato";
import {
  compacto,
  escalaRedonda,
  faixasDaSerie,
  MARGEM,
  Segmentos,
  type Faixa,
} from "./grafico-patrimonio";

export type MesDoMensal = {
  /** `AAAA-MM`. */
  competencia: string;
  /** O credito lancado no mes, so dos contratos `mensal`. */
  valor: number;
};

/**
 * Os creditos dos contratos `mensal`, uma barra por mes, na Visao geral da
 * mesa (pedido de 18/12/2026: "um de linha pra final e um mensal de barras").
 *
 * Só o que caiu na conta: o contrato `final` nao entra aqui, porque o
 * rendimento dele fica retido e é a linha do outro grafico.
 *
 * O mesmo desenho do grafico do patrimonio: SVG no tamanho real, eixo do zero
 * com o valor a direita, faixas de 6 e 12 meses, leitura por ponteiro e por
 * setas. O mes corrente em ouro cheio; os outros em ouro translucido.
 */
export function GraficoDoMensal({
  meses,
  atual,
  altura = 240,
  cabecalho,
  acessorio,
}: {
  meses: MesDoMensal[];
  /** `AAAA-MM` do mes corrente. */
  atual: string;
  altura?: number;
  cabecalho?: React.ReactNode;
  acessorio?: React.ReactNode;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const [faixa, setFaixa] = useState<Faixa>("tudo");
  const [ativo, setAtivo] = useState<number | null>(null);

  useEffect(() => {
    const elemento = caixa.current;
    if (!elemento) return;
    const observador = new ResizeObserver(([entrada]) =>
      setLargura(Math.round(entrada.contentRect.width)),
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  const visiveis = useMemo(
    () => (faixa === "tudo" ? meses : meses.slice(-faixa)),
    [meses, faixa],
  );
  const semCredito = meses.every((m) => m.valor <= 0);

  const conta = useMemo(() => {
    if (largura === 0 || visiveis.length === 0) return null;
    const area = {
      largura: largura - MARGEM.esquerda - MARGEM.direita,
      altura: altura - MARGEM.topo - MARGEM.base,
    };
    const maximo = escalaRedonda(Math.max(...visiveis.map((m) => m.valor)));
    const coluna = area.largura / visiveis.length;
    const barra = Math.max(3, Math.min(28, coluna * 0.6));
    const x = (i: number) => MARGEM.esquerda + coluna * (i + 0.5);
    const y = (valor: number) => MARGEM.topo + (1 - valor / maximo.topo) * area.altura;
    return { area, maximo, coluna, barra, x, y, base: MARGEM.topo + area.altura };
  }, [largura, altura, visiveis]);

  function apontar(evento: React.PointerEvent<SVGSVGElement>) {
    if (!conta) return;
    const px = evento.clientX - evento.currentTarget.getBoundingClientRect().left - MARGEM.esquerda;
    const i = Math.floor(px / conta.coluna);
    setAtivo(Math.max(0, Math.min(visiveis.length - 1, i)));
  }

  function teclar(evento: React.KeyboardEvent) {
    const ultimo = visiveis.length - 1;
    if (evento.key === "ArrowLeft" || evento.key === "ArrowRight") {
      evento.preventDefault();
      const passo = evento.key === "ArrowLeft" ? -1 : 1;
      setAtivo((agora) => Math.max(0, Math.min(ultimo, (agora ?? ultimo) + passo)));
    } else if (evento.key === "Escape") {
      setAtivo(null);
    }
  }

  // Um rotulo de mes a cada N, para caberem uns oito; o ultimo sempre. O ano
  // vai no primeiro e em cada rotulo que cai num ano novo.
  const passoDoEixo = Math.max(1, Math.ceil(visiveis.length / 8));
  const rotulosDoEixo: { i: number; ano: number; mes: number; comAno: boolean }[] = [];
  visiveis.forEach((m, i) => {
    const ultimoDoEixo = i === visiveis.length - 1;
    if (i % passoDoEixo !== 0 && !ultimoDoEixo) return;
    if (!ultimoDoEixo && visiveis.length - 1 - i < passoDoEixo / 2) return;
    const [ano, mes] = m.competencia.split("-").map(Number);
    const anterior = rotulosDoEixo[rotulosDoEixo.length - 1];
    rotulosDoEixo.push({ i, ano, mes, comAno: !anterior || anterior.ano !== ano });
  });

  const soma = visiveis.reduce((total, m) => total + Math.round(m.valor * 100), 0) / 100;
  const mes = ativo !== null ? visiveis[ativo] : null;
  const primeiro = visiveis[0];
  const ultimo = visiveis[visiveis.length - 1];

  return (
    <div>
      <div className="mb-3 flex min-h-8 items-center justify-between gap-4">
        <div className="min-w-0 flex-1">{cabecalho}</div>
        <div className="flex shrink-0 items-center gap-2">
          {meses.length > 6 && (
            <Segmentos
              rotulo="Período do gráfico"
              opcoes={faixasDaSerie(meses.length)}
              valor={faixa}
              aoEscolher={(f) => {
                setFaixa(f);
                setAtivo(null);
              }}
            />
          )}
          {acessorio}
        </div>
      </div>

      <div ref={caixa} className="grafico-sensivel relative" style={{ height: altura }}>
        {semCredito ? (
          <p className="flex h-full items-center justify-center px-8 text-center text-sm leading-relaxed text-m-texto-3">
            Os créditos dos seus contratos mensais aparecem aqui quando são lançados, todo dia 17.
          </p>
        ) : (
          conta &&
          primeiro &&
          ultimo && (
            <svg
              width={largura}
              height={altura}
              role="img"
              aria-label={`Créditos dos contratos mensais de ${formatarCompetencia(primeiro.competencia)} a ${formatarCompetencia(ultimo.competencia)}: ${formatarMoeda(soma)} no período. Use as setas para ler mês a mês.`}
              tabIndex={0}
              onPointerMove={apontar}
              onPointerLeave={() => setAtivo(null)}
              onKeyDown={teclar}
              onBlur={() => setAtivo(null)}
              className="block touch-pan-y rounded-lg"
            >
              {conta.maximo.marcas.map((valor) => (
                <g key={valor}>
                  <line
                    x1={MARGEM.esquerda}
                    x2={MARGEM.esquerda + conta.area.largura}
                    y1={conta.y(valor)}
                    y2={conta.y(valor)}
                    stroke="var(--m-tinta)"
                    strokeOpacity={valor === 0 ? 0.12 : 0.07}
                    strokeDasharray={valor === 0 ? undefined : "2 5"}
                  />
                  <text
                    x={largura - 2}
                    y={conta.y(valor)}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-m-texto-3 text-[11px]"
                  >
                    {compacto(valor)}
                  </text>
                </g>
              ))}

              {visiveis.map((m, i) => {
                const esquerda = conta.x(i) - conta.barra / 2;
                if (m.valor <= 0) {
                  return (
                    <rect
                      key={m.competencia}
                      x={esquerda}
                      y={conta.base - 2}
                      width={conta.barra}
                      height={2}
                      rx={1}
                      fill="var(--m-tinta)"
                      fillOpacity={0.1}
                    />
                  );
                }
                const topo = conta.y(m.valor);
                const corrente = m.competencia === atual;
                return (
                  <path
                    key={m.competencia}
                    d={barraArredondada(esquerda, topo, conta.barra, conta.base - topo, 6)}
                    fill="var(--m-ouro)"
                    fillOpacity={corrente ? 1 : ativo === i ? 0.7 : 0.32}
                    className="transition-[fill-opacity] duration-150"
                  />
                );
              })}

              {rotulosDoEixo.map(({ i, ano, mes: numero, comAno }) => {
                const primeiroDoEixo = i === 0;
                const ultimoDoEixo = i === visiveis.length - 1;
                return (
                  <text
                    key={i}
                    x={
                      primeiroDoEixo
                        ? conta.x(i) - conta.barra / 2
                        : ultimoDoEixo
                          ? conta.x(i) + conta.barra / 2
                          : conta.x(i)
                    }
                    y={altura - 6}
                    textAnchor={primeiroDoEixo ? "start" : ultimoDoEixo ? "end" : "middle"}
                    className="fill-m-texto-3 text-[11px]"
                  >
                    {MESES_CURTOS[numero - 1]}
                    {comAno ? ` ${ano}` : ""}
                  </text>
                );
              })}
            </svg>
          )
        )}

        {conta && mes && ativo !== null && (
          <div
            aria-live="polite"
            className="flutuante-mesa pointer-events-none absolute top-0 z-10 w-48 rounded-xl px-3.5 py-3"
            style={{
              left: Math.max(
                0,
                Math.min(largura - 192 - MARGEM.direita, conta.x(ativo) - 96),
              ),
            }}
          >
            <p className="text-[0.75rem] text-m-texto-2 first-letter:uppercase">
              {formatarCompetencia(mes.competencia)}
            </p>
            <p className="valor-sensivel mt-1 text-[1.0625rem] font-semibold tracking-[-0.01em] text-m-texto">
              {mes.valor > 0 ? formatarMoeda(mes.valor) : "Sem crédito"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** O `d` de uma barra com os cantos de cima arredondados e a base reta. */
function barraArredondada(x: number, y: number, largura: number, altura: number, raio: number) {
  const r = Math.min(raio, largura / 2, altura);
  return `M ${x} ${y + altura} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + largura - r} Q ${x + largura} ${y} ${x + largura} ${y + r} V ${y + altura} Z`;
}
