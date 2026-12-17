import "server-only";
import type { ComparativoDoAno, IndiceDoAno } from "./retrospectiva";

/**
 * Quanto o CDB, o dolar, o Ibovespa e o Bitcoin variaram no ano, para a tela
 * do comparativo da retrospectiva (pedido de 14/12/2026): a SCP da pessoa ao
 * lado deles, na posicao dela.
 *
 * **De onde vem cada numero**, sempre de fonte publica, sem chave e sem nada
 * da pessoa na chamada:
 * - **CDB**: 100% do CDI, a referencia de CDB do mercado. O CDI diario do
 *   Banco Central (SGS 12), composto dia a dia de 1º de janeiro em diante;
 * - **dolar**: o dolar comercial de venda do Banco Central (SGS 1), do ultimo
 *   dia do ano anterior ate o ultimo do ano;
 * - **Ibovespa**: o fechamento diario do indice, pelo Yahoo Finance. O SGS do
 *   Banco Central parou de publicar o Ibovespa em 2019;
 * - **Bitcoin**: o preço em reais do CoinGecko.
 *
 * O dolar, o Ibovespa e o Bitcoin vao do ultimo preço do ano anterior ao
 * ultimo preço do ano — enquanto o ano nao fecha, ao mais recente.
 *
 * **Nada disso derruba a retrospectiva.** Cada fonte tem 4 s para responder;
 * a que falha, ou devolve um numero fora do razoavel, fica de fora, e com
 * menos de dois indices a tela do comparativo nem aparece.
 *
 * **Guardado na memoria do servidor**, e nao no cache de `fetch` do Next: o
 * /portal é `force-dynamic`, e la toda chamada a `fetch` vai a fonte, mesmo
 * com `force-cache` (ver o guia `caching-without-cache-components.md`). O
 * numero é o mesmo para todo investidor e muda uma vez por dia; sem guardar,
 * cada visita ao /portal na epoca da retrospectiva faria quatro chamadas. Fica
 * 6 h; com alguma fonte faltando, 10 min, para ela voltar logo. Vale por
 * instancia, como o freio de login (`lib/limite.ts`).
 */

const ESPERA = 4000;
const VALIDADE = 6 * 60 * 60 * 1000;
const VALIDADE_INCOMPLETA = 10 * 60 * 1000;

type Guardado = { vence: number; valor: Promise<ComparativoDoAno | null> };

const memoria = globalThis as typeof globalThis & {
  __comparativosDoAno?: Map<number, Guardado>;
};

/** O comparativo do ano, ou `null` quando nao ha dois indices para mostrar. Nunca lança. */
export function getComparativoDoAno(ano: number): Promise<ComparativoDoAno | null> {
  const guardados = (memoria.__comparativosDoAno ??= new Map());
  const agora = Date.now();
  const atual = guardados.get(ano);
  if (atual && atual.vence > agora) return atual.valor;

  // A promessa fica guardada desde ja: duas visitas ao mesmo tempo dividem a
  // mesma busca, em vez de cada uma chamar as quatro fontes.
  const valor = montar(ano).catch((erro) => {
    console.error("Comparativo: nao montou", erro instanceof Error ? erro.message : erro);
    return null;
  });
  guardados.set(ano, { vence: agora + VALIDADE, valor });
  void valor.then((comparativo) => {
    if (!comparativo || comparativo.indices.length < 4) {
      guardados.set(ano, { vence: Date.now() + VALIDADE_INCOMPLETA, valor });
    }
  });
  return valor;
}

async function montar(ano: number): Promise<ComparativoDoAno | null> {
  const resultados = await Promise.allSettled([
    cdbDoAno(ano),
    dolarDoAno(ano),
    ibovespaDoAno(ano),
    bitcoinDoAno(ano),
  ]);

  const indices: IndiceDoAno[] = [];
  for (const resultado of resultados) {
    if (resultado.status === "fulfilled" && resultado.value) indices.push(resultado.value);
    else if (resultado.status === "rejected") {
      const erro = resultado.reason;
      console.error("Comparativo: fonte falhou", erro instanceof Error ? erro.message : erro);
    }
  }
  if (indices.length < 2) return null;

  return {
    indices,
    ate: indices.map((indice) => indice.ate).sort()[0],
    fechado: diaEmSaoPaulo(Date.now()) > `${ano}-12-31`,
  };
}

/* --------------------------------------------------------------- fontes -- */

/** Um preço num dia, `AAAA-MM-DD`. */
type Ponto = { data: string; valor: number };

async function pedir(url: string): Promise<unknown> {
  const resposta = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(ESPERA),
    headers: {
      accept: "application/json",
      // O Yahoo recusa pedido sem agente. Um nome generico, sem nada nosso.
      "user-agent": "Mozilla/5.0 (compatible; portal/1.0)",
    },
  });
  if (!resposta.ok) throw new Error(`${new URL(url).host} respondeu ${resposta.status}`);
  return resposta.json();
}

/** A data de um instante no fuso de Sao Paulo, `AAAA-MM-DD`. */
function diaEmSaoPaulo(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ms);
}

/** `31/12/2025` -> `2025-12-31`. */
const isoDoSgs = (data: string) => `${data.slice(6, 10)}-${data.slice(3, 5)}-${data.slice(0, 2)}`;

/** Uma serie do SGS do Banco Central, entre duas datas `AAAA-MM-DD`. */
async function serieDoSgs(codigo: number, de: string, ate: string): Promise<Ponto[]> {
  const sgs = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const dados = await pedir(
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados?formato=json&dataInicial=${sgs(de)}&dataFinal=${sgs(ate)}`,
  );
  if (!Array.isArray(dados)) throw new Error(`SGS ${codigo}: resposta inesperada`);
  return dados
    .map((linha: { data?: unknown; valor?: unknown }) => ({
      data: typeof linha.data === "string" ? isoDoSgs(linha.data) : "",
      valor: Number(linha.valor),
    }))
    .filter((ponto) => /^\d{4}-\d{2}-\d{2}$/.test(ponto.data) && Number.isFinite(ponto.valor));
}

/**
 * A variacao de uma serie de preços no ano: do ultimo preço do ano anterior
 * ao ultimo do ano. `null` se faltar um dos dois, ou se o numero sair fora do
 * razoavel — uma fonte com defeito nao vira barra na tela.
 */
function variacaoNoAno(
  pontos: Ponto[],
  ano: number,
  chave: IndiceDoAno["chave"],
  nome: string,
): IndiceDoAno | null {
  const ordem = [...pontos].filter((ponto) => ponto.valor > 0).sort((a, b) => (a.data < b.data ? -1 : 1));
  const inicio = ordem.findLast((ponto) => ponto.data <= `${ano - 1}-12-31`);
  const fim = ordem.findLast((ponto) => ponto.data <= `${ano}-12-31`);
  if (!inicio || !fim || fim.data <= `${ano}-01-01`) return null;
  const variacao = fim.valor / inicio.valor - 1;
  if (!Number.isFinite(variacao) || variacao <= -1 || variacao > 20) return null;
  return { chave, nome, variacao, ate: fim.data };
}

/** CDB a 100% do CDI: o CDI de cada dia util do ano, composto. */
async function cdbDoAno(ano: number): Promise<IndiceDoAno | null> {
  const dias = (await serieDoSgs(12, `${ano}-01-01`, `${ano}-12-31`)).filter((ponto) =>
    ponto.data.startsWith(`${ano}-`),
  );
  if (dias.length < 5) return null;
  // O SGS 12 é o CDI do dia em % (0,05 = 0,05% ao dia).
  const fator = dias.reduce((acumulado, dia) => acumulado * (1 + dia.valor / 100), 1);
  const variacao = fator - 1;
  if (!Number.isFinite(variacao) || variacao <= 0 || variacao > 1) return null;
  return { chave: "cdb", nome: "CDB", variacao, ate: dias[dias.length - 1].data };
}

/** Dolar comercial, venda (SGS 1). */
async function dolarDoAno(ano: number): Promise<IndiceDoAno | null> {
  const pontos = await serieDoSgs(1, `${ano - 1}-12-15`, `${ano}-12-31`);
  return variacaoNoAno(pontos, ano, "dolar", "Dólar");
}

/** O fechamento do Ibovespa, dia a dia, pelo Yahoo Finance. */
async function ibovespaDoAno(ano: number): Promise<IndiceDoAno | null> {
  const de = Math.floor(Date.UTC(ano - 1, 11, 15) / 1000);
  const ate = Math.floor(Math.min(Date.now(), Date.UTC(ano + 1, 0, 2)) / 1000);
  const dados = (await pedir(
    `https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?period1=${de}&period2=${ate}&interval=1d`,
  )) as {
    chart?: {
      result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[];
    };
  };
  const serie = dados.chart?.result?.[0];
  const instantes = serie?.timestamp ?? [];
  const fechamentos = serie?.indicators?.quote?.[0]?.close ?? [];
  const pontos = instantes.flatMap((instante, i) => {
    const valor = fechamentos[i];
    return typeof valor === "number" ? [{ data: diaEmSaoPaulo(instante * 1000), valor }] : [];
  });
  return variacaoNoAno(pontos, ano, "ibovespa", "Ibovespa");
}

/**
 * O Bitcoin em reais, pelo CoinGecko. Os preços diarios sao da meia-noite em
 * UTC, que em Sao Paulo ainda é o dia anterior: o de 1º/jan 00h UTC entra
 * como o ultimo de 31/dez — o preço com que o ano fechou.
 */
async function bitcoinDoAno(ano: number): Promise<IndiceDoAno | null> {
  const de = Math.floor(Date.UTC(ano - 1, 11, 20) / 1000);
  const ate = Math.floor(Math.min(Date.now(), Date.UTC(ano + 1, 0, 2)) / 1000);
  const dados = (await pedir(
    `https://api.coingecko.com/api/v3/coins/bitcoin/market_chart/range?vs_currency=brl&from=${de}&to=${ate}`,
  )) as { prices?: [number, number][] };
  const pontos = (dados.prices ?? []).flatMap(([instante, valor]) =>
    Number.isFinite(instante) && Number.isFinite(valor)
      ? [{ data: diaEmSaoPaulo(instante), valor }]
      : [],
  );
  return variacaoNoAno(pontos, ano, "bitcoin", "Bitcoin");
}
