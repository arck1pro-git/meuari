"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatarCompetencia,
  formatarMoeda,
  MESES_CURTOS,
} from "@/lib/portal/formato";

export type PontoDoPatrimonio = {
  /** `AAAA-MM`. */
  competencia: string;
  /** O saldo no fim do mes. */
  saldo: number;
  /** O que entrou de aporte no mes. */
  aportes: number;
};

export type Faixa = 6 | 12 | "tudo";

/** As margens do desenho, as mesmas nos graficos de linha e de barras da mesa. */
export const MARGEM = { topo: 16, direita: 64, base: 30, esquerda: 6 };

/**
 * Um controle segmentado da mesa: uma trilha com a opcao escolhida em relevo.
 * Serve as faixas de tempo (6M, 12M, Tudo) e a modalidade (Final, Mensal).
 * `aria-pressed`, e nao `radiogroup`: sao botoes que trocam o que o grafico
 * mostra.
 */
export function Segmentos<T extends string | number>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
}: {
  rotulo: string;
  opcoes: readonly { valor: T; texto: string }[];
  valor: T;
  aoEscolher: (valor: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      className="flex shrink-0 items-center gap-0.5 rounded-full bg-m-tinta/[0.04] p-0.5"
    >
      {opcoes.map((opcao) => (
        <button
          key={opcao.valor}
          type="button"
          aria-pressed={valor === opcao.valor}
          onClick={() => aoEscolher(opcao.valor)}
          className={`rounded-full px-3 py-1 text-[0.75rem] font-medium transition-colors duration-150 ${
            valor === opcao.valor
              ? "bg-m-painel-alto text-m-texto shadow-[0_1px_2px_rgb(0_0_0/0.12)]"
              : "text-m-texto-3 hover:text-m-texto"
          }`}
        >
          {opcao.texto}
        </button>
      ))}
    </div>
  );
}

/** As faixas que fazem sentido para uma serie: so as menores que ela inteira. */
export function faixasDaSerie(tamanho: number) {
  return [
    ...([6, 12] as const)
      .filter((f) => tamanho > f)
      .map((f) => ({ valor: f as Faixa, texto: `${f}M` })),
    { valor: "tudo" as Faixa, texto: "Tudo" },
  ];
}

/**
 * O grafico do patrimonio, a peca principal da Visao geral da mesa: o saldo
 * no fim de cada mes, do primeiro aporte ate hoje, numa linha de ouro com a
 * area acesa embaixo.
 *
 * - **Desenhado no tamanho real**, e nao num `viewBox` esticado: o
 *   `ResizeObserver` mede a largura e o SVG é feito em pixels, entao o texto
 *   dos eixos e os pontos nao deformam.
 * - **Curva monotona** (Fritsch–Carlson): entre dois meses ela nunca passa do
 *   maior nem desce do menor, e o grafico nao inventa um pico que o saldo nao
 *   teve.
 * - **Eixo a partir do zero**: a altura da area é o tamanho do patrimonio.
 * - **Cada aporte é um ponto na propria linha**, no mes em que entrou: a
 *   subida da linha vem com a explicacao em cima dela.
 * - **Leitura por ponteiro e por teclado**: a linha vertical acompanha o
 *   ponteiro; com o foco no grafico, as setas andam de mes em mes.
 * - **As cores sao as do tema** (`var(--m-*)`), entao ele troca junto com a
 *   mesa.
 *
 * `cabecalho` fica a esquerda da linha das faixas (6 meses, 12, tudo): é o
 * rendimento, que assim divide a linha com elas em vez de ocupar outra.
 *
 * `grafico-sensivel`: com os valores ocultos ele embaça como os outros.
 */
export function GraficoDoPatrimonio({
  pontos,
  altura = 240,
  cabecalho,
  acessorio,
}: {
  pontos: PontoDoPatrimonio[];
  altura?: number;
  cabecalho?: React.ReactNode;
  /** No canto direito da linha das faixas: o seletor de modalidade. */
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

  // As faixas que fazem sentido: so as menores que a serie inteira.
  const faixas = ([6, 12] as const).filter((f) => pontos.length > f);

  const visiveis = useMemo(
    () => (faixa === "tudo" ? pontos : pontos.slice(-faixa)),
    [pontos, faixa],
  );

  const conta = useMemo(() => {
    if (largura === 0 || visiveis.length < 2) return null;
    const area = {
      largura: largura - MARGEM.esquerda - MARGEM.direita,
      altura: altura - MARGEM.topo - MARGEM.base,
    };
    const maximo = escalaRedonda(Math.max(...visiveis.map((p) => p.saldo)));
    const x = (i: number) =>
      MARGEM.esquerda + (i / (visiveis.length - 1)) * area.largura;
    const y = (valor: number) =>
      MARGEM.topo + (1 - valor / maximo.topo) * area.altura;
    const xy = visiveis.map((p, i) => [x(i), y(p.saldo)] as const);
    const linha = curvaMonotona(xy);
    const base = MARGEM.topo + area.altura;
    const preenchida = `${linha} L ${xy[xy.length - 1][0]} ${base} L ${xy[0][0]} ${base} Z`;
    return { x, y, xy, linha, preenchida, base, maximo, area };
  }, [largura, altura, visiveis]);

  function apontar(evento: React.PointerEvent<SVGSVGElement>) {
    if (!conta) return;
    const caixaDoSvg = evento.currentTarget.getBoundingClientRect();
    const px = evento.clientX - caixaDoSvg.left - MARGEM.esquerda;
    const i = Math.round((px / conta.area.largura) * (visiveis.length - 1));
    setAtivo(Math.max(0, Math.min(visiveis.length - 1, i)));
  }

  function teclar(evento: React.KeyboardEvent) {
    const ultimo = visiveis.length - 1;
    if (evento.key === "ArrowLeft" || evento.key === "ArrowRight") {
      evento.preventDefault();
      const passo = evento.key === "ArrowLeft" ? -1 : 1;
      setAtivo((atual) =>
        Math.max(0, Math.min(ultimo, (atual ?? ultimo) + passo)),
      );
    } else if (evento.key === "Escape") {
      setAtivo(null);
    }
  }

  // Um rotulo de mes a cada N, para caberem uns oito; o ultimo sempre. O ano
  // vai no primeiro e em cada rotulo que cai num ano novo.
  const passoDoEixo = Math.max(1, Math.ceil(visiveis.length / 8));
  const rotulosDoEixo: { i: number; ano: number; mes: number; comAno: boolean }[] = [];
  visiveis.forEach((p, i) => {
    const ultimoDoEixo = i === visiveis.length - 1;
    if (i % passoDoEixo !== 0 && !ultimoDoEixo) return;
    if (!ultimoDoEixo && visiveis.length - 1 - i < passoDoEixo / 2) return;
    const [ano, mes] = p.competencia.split("-").map(Number);
    const anterior = rotulosDoEixo[rotulosDoEixo.length - 1];
    rotulosDoEixo.push({ i, ano, mes, comAno: !anterior || anterior.ano !== ano });
  });

  const primeiro = visiveis[0];
  const ultimo = visiveis[visiveis.length - 1];
  const ponto = ativo !== null ? visiveis[ativo] : null;
  const agora = conta ? conta.xy[conta.xy.length - 1] : null;

  return (
    <div>
      <div className="mb-3 flex min-h-8 items-center justify-between gap-4">
        <div className="min-w-0 flex-1">{cabecalho}</div>
        <div className="flex shrink-0 items-center gap-2">
          {faixas.length > 0 && (
            <Segmentos
              rotulo="Período do gráfico"
              opcoes={faixasDaSerie(pontos.length)}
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
        {conta && primeiro && ultimo && agora && (
          <svg
            width={largura}
            height={altura}
            role="img"
            aria-label={`Patrimônio de ${formatarCompetencia(primeiro.competencia)} a ${formatarCompetencia(ultimo.competencia)}: de ${formatarMoeda(primeiro.saldo)} para ${formatarMoeda(ultimo.saldo)}. Use as setas para ler mês a mês.`}
            tabIndex={0}
            onPointerMove={apontar}
            onPointerLeave={() => setAtivo(null)}
            onKeyDown={teclar}
            onBlur={() => setAtivo(null)}
            className="block touch-pan-y rounded-lg"
          >
            <defs>
              <linearGradient id="mesa-patrimonio" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--m-ouro)", stopOpacity: 0.3 }} />
                <stop offset="75%" style={{ stopColor: "var(--m-ouro)", stopOpacity: 0.04 }} />
                <stop offset="100%" style={{ stopColor: "var(--m-ouro)", stopOpacity: 0 }} />
              </linearGradient>
            </defs>

            {/* As linhas de grade, pontilhadas, com o valor a direita. */}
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

            <path
              key={`area-${faixa}`}
              d={conta.preenchida}
              fill="url(#mesa-patrimonio)"
              className="mesa-area"
            />
            <path
              key={`linha-${faixa}`}
              d={conta.linha}
              fill="none"
              stroke="var(--m-ouro)"
              strokeWidth={2.25}
              strokeLinejoin="round"
              strokeLinecap="round"
              pathLength={1}
              className="mesa-traco"
            />

            {/* Os aportes, na linha: um anel no mes em que cada um entrou. */}
            {visiveis.map((p, i) =>
              p.aportes > 0 && i !== visiveis.length - 1 ? (
                <circle
                  key={p.competencia}
                  cx={conta.xy[i][0]}
                  cy={conta.xy[i][1]}
                  r={3.5}
                  fill="var(--m-painel)"
                  stroke="var(--m-ouro)"
                  strokeWidth={1.75}
                />
              ) : null,
            )}

            {rotulosDoEixo.map(({ i, ano, mes, comAno }) => (
              <text
                key={i}
                x={conta.x(i)}
                y={altura - 6}
                textAnchor={i === 0 ? "start" : i === visiveis.length - 1 ? "end" : "middle"}
                className="fill-m-texto-3 text-[11px]"
              >
                {MESES_CURTOS[mes - 1]}
                {comAno ? ` ${ano}` : ""}
              </text>
            ))}

            {/* O agora: o ultimo mes, um ponto de ouro com halo. */}
            <circle cx={agora[0]} cy={agora[1]} r={11} fill="var(--m-ouro)" fillOpacity={0.16} />
            <circle
              cx={agora[0]}
              cy={agora[1]}
              r={4.5}
              fill="var(--m-ouro)"
              stroke="var(--m-painel)"
              strokeWidth={2}
            />

            {ativo !== null && (
              <g pointerEvents="none">
                <line
                  x1={conta.xy[ativo][0]}
                  x2={conta.xy[ativo][0]}
                  y1={MARGEM.topo - 6}
                  y2={conta.base}
                  stroke="var(--m-texto)"
                  strokeOpacity={0.3}
                  strokeDasharray="3 4"
                />
                <circle
                  cx={conta.xy[ativo][0]}
                  cy={conta.xy[ativo][1]}
                  r={5}
                  fill="var(--m-painel)"
                  stroke="var(--m-texto)"
                  strokeWidth={2}
                />
              </g>
            )}
          </svg>
        )}

        {conta && ponto && ativo !== null && (
          <div
            aria-live="polite"
            className="flutuante-mesa pointer-events-none absolute top-0 z-10 w-48 rounded-xl px-3.5 py-3"
            style={{
              left: Math.max(
                0,
                Math.min(largura - 192 - MARGEM.direita, conta.xy[ativo][0] - 96),
              ),
            }}
          >
            <p className="text-[0.75rem] text-m-texto-2 first-letter:uppercase">
              {formatarCompetencia(ponto.competencia)}
            </p>
            <p className="valor-sensivel mt-1 text-[1.0625rem] font-semibold tracking-[-0.01em] text-m-texto">
              {formatarMoeda(ponto.saldo)}
            </p>
            {ponto.aportes > 0 && (
              <p className="valor-sensivel mt-1.5 flex items-center gap-1.5 text-[0.75rem] font-medium text-m-ouro-texto">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-m-ouro" />
                {formatarMoeda(ponto.aportes)} aportados
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** `600000` -> `600 mil`; `1250000` -> `1,3 mi`. Para o eixo. */
export function compacto(valor: number): string {
  if (valor === 0) return "0";
  if (valor >= 1_000_000) {
    return `${(valor / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  }
  if (valor >= 1_000) return `${Math.round(valor / 1_000)} mil`;
  return String(Math.round(valor));
}

/**
 * O topo do eixo e as marcas, em passos redondos (1, 2, 2,5 ou 5 vezes uma
 * potencia de dez): quatro faixas iguais do zero ate um pouco acima do maior.
 */
export function escalaRedonda(maior: number): { topo: number; marcas: number[] } {
  if (maior <= 0) return { topo: 1, marcas: [0] };
  const bruto = maior / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo =
    [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) ??
    10 * potencia;
  const topo = Math.ceil(maior / passo) * passo;
  const marcas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo);
  return { topo, marcas };
}

/**
 * Curva monotona de Fritsch–Carlson: cubicas de Hermite com as tangentes
 * limitadas para a curva nunca passar do ponto seguinte nem voltar abaixo do
 * anterior. Devolve o `d` de um `<path>`.
 */
function curvaMonotona(pontos: readonly (readonly [number, number])[]): string {
  const n = pontos.length;
  if (n < 2) return "";
  const dx: number[] = [];
  const inclinacao: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pontos[i + 1][0] - pontos[i][0]);
    inclinacao.push((pontos[i + 1][1] - pontos[i][1]) / dx[i]);
  }
  const tangente: number[] = [inclinacao[0]];
  for (let i = 1; i < n - 1; i++) {
    const a = inclinacao[i - 1];
    const b = inclinacao[i];
    tangente.push(
      a * b <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) /
            ((2 * dx[i] + dx[i - 1]) / a + (dx[i] + 2 * dx[i - 1]) / b),
    );
  }
  tangente.push(inclinacao[n - 2]);

  let d = `M ${pontos[0][0]} ${pontos[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pontos[i];
    const [x1, y1] = pontos[i + 1];
    const terco = dx[i] / 3;
    d += ` C ${x0 + terco} ${y0 + tangente[i] * terco}, ${x1 - terco} ${y1 - tangente[i + 1] * terco}, ${x1} ${y1}`;
  }
  return d;
}
