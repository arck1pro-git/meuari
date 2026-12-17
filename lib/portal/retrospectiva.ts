import { apurarPosicao } from "./calculo";
import type { ContratoDaRetrospectiva, DataISO } from "./dados";
import { MESES_CURTOS } from "./formato";
import { fimDoPrazoDe, PRAZO_PADRAO } from "./prazo";
import {
  dataDoCredito,
  faixasDeParticipacao,
  primeiroCreditoDe,
  taxaEm,
} from "./recebimentos";

/**
 * A retrospectiva do ano: quanto o dinheiro da pessoa rendeu mes a mes, do
 * primeiro mes do ano (ou do mes em que ela entrou, se entrou no ano) ate
 * dezembro, com a media mensal e o acumulado.
 *
 * Aparece uma vez, na primeira visita entre 17/12 e 17/01 — o credito de
 * dezembro cai no dia 17, e é dali que o ano esta fechado. Ver `Retrospectiva`
 * em `app/(app)/portal/_componentes/`.
 *
 * **So o que aconteceu, nada estimado** — a mesma regra do resto do portal,
 * que mostra o que foi lancado e nao calcula credito:
 *
 * - **mensal**: os creditos lancados em cada mes, que é o dinheiro que de fato
 *   caiu na conta. Eles ja saem da conta do contrato, nas participacoes reais
 *   (o /admin lanca a partir de `estimarCiclo`), e incluem qualquer correcao
 *   feita a mao;
 * - **final**: o resultado retido no saldo, por mes fechado, como a carteira
 *   apura (`apurarPosicao`) — contrato a contrato, ate o fim do prazo de cada
 *   um (`fimDoPrazoDe`, a mesma regra do /admin).
 *
 * **Enquanto falta o credito de dezembro, ela espera** (`dezembroPendente`):
 * se algum contrato mensal ainda deve o 17/12 e o admin nao o lancou, a
 * retrospectiva nao abre — nem marca como vista. Abre na primeira visita
 * depois do lancamento. Mostrar uma estimativa, ou dezembro zerado, deixaria
 * para sempre um numero que o extrato desmente.
 *
 * O modulo é puro — nada de banco, nada de React. Quem consulta é a pagina
 * (`getContratosDaRetrospectiva`), quem anima é o componente.
 */

/** Um ponto do grafico: um mes do ano e o que o dinheiro rendeu nele. */
export type MesDaRetrospectiva = {
  /** `AAAA-MM`. */
  competencia: string;
  /** `jan`, `fev`… — o rotulo do eixo. */
  rotulo: string;
  valor: number;
};

export type Retrospectiva = {
  ano: number;
  meses: MesDaRetrospectiva[];
  /** Tudo que o dinheiro rendeu no ano, nos meses do grafico. */
  total: number;
  /**
   * A media por mes, contada do primeiro mes que rendeu ate dezembro. Os meses
   * do comeco que ainda nao renderam (a carencia do primeiro credito) ficam
   * fora da conta: dividir por eles diria que o dinheiro rende menos do que
   * rende.
   */
  mediaMensal: number;
  /**
   * A participacao do ano em % ao ano, em decimal (`0.3` = 30%): a media das
   * participacoes mensais de cada contrato, pesada pelo capital de cada mes,
   * vezes 12. Juros simples, como o resto do portal — 2,5% ao mes sao 30% ao
   * ano. Sai das taxas dos contratos, as mesmas do "% ao mes" da carteira, e
   * por isso nao depende de quando o credito caiu nem da carencia.
   */
  taxaAnual: number;
  /** `true` quando a pessoa entrou no proprio ano — o grafico comeca no mes dela. */
  entrouNoAno: boolean;
  /**
   * O primeiro dia do ano com dinheiro trabalhando, `AAAA-MM-DD`: 1º de
   * janeiro, ou o dia do primeiro aporte de quem entrou no ano.
   */
  inicio: DataISO;
  /**
   * Quantos dias do ano o dinheiro passou investido, de `inicio` a 31/12,
   * os dois contados. A tela "cada ponto é um dia" acende um ponto por dia.
   */
  dias: number;
};

/**
 * Um investimento de mercado no ano, para a tela do comparativo (pedido de
 * 14/12/2026): a SCP da pessoa ao lado do CDB, do dolar, do Ibovespa e do
 * Bitcoin. Quem busca é `getComparativoDoAno` (`mercado.ts`, no servidor).
 */
export type IndiceDoAno = {
  chave: "cdb" | "dolar" | "ibovespa" | "bitcoin";
  nome: string;
  /** A variacao no ano, em decimal (`0.12` = 12%; `-0.4` = queda de 40%). */
  variacao: number;
  /** O ultimo dia que entrou na conta, `AAAA-MM-DD`. */
  ate: string;
};

export type ComparativoDoAno = {
  indices: IndiceDoAno[];
  /** O dia mais antigo entre os `ate` dos indices: ate onde todos chegam. */
  ate: string;
  /** O ano ja acabou: os numeros sao do ano inteiro. */
  fechado: boolean;
};

/** Qual retrospectiva mostrar, e como. */
export type PedidoDeRetrospectiva = {
  ano: number;
  /** Abre mesmo ja vista neste aparelho. */
  forcar: boolean;
  /** Abre mesmo com o credito de dezembro faltando (so a previa de dev). */
  previa: boolean;
};

/**
 * As telas, na ordem do roteiro, com o nome que o painel mostra.
 *
 * O roteiro é o do reel de referencia que o usuario mandou em 16/12/2026
 * ("redesenhe toda a retrospectiva com base no reel"): uma ideia por tela, o
 * numero contando, os dias em pontos, o globo com a rota da viagem, o carro
 * na garagem e, no fim, o video do ano para baixar. O roteiro de
 * 14/12 (sete frases sobre o chao escuro da LP do ARI) saiu inteiro.
 *
 * Uma lista só para tres lugares nao divergirem: o componente tira daqui a
 * ordem, o registro de quem assistiu (`lib/portal/retrospectivas.ts`) confere
 * contra ela a chave que chega do navegador, e o /admin conta quantas pessoas
 * chegaram a cada uma.
 *
 * Tres telas saem do roteiro quando nao tem o que mostrar: a viagem e a
 * garagem, quando o rendimento nao paga nem o destino nem o veiculo mais
 * barato (`lib/portal/equivalencias.ts`; o mais barato é uma moto), e o
 * comparativo, quando o mercado nao responde. A ultima é sempre a final, e
 * chegar nela é ter assistido a retrospectiva inteira.
 *
 * A chave da final continua `cartao`, do tempo em que ela baixava um cartao
 * em imagem: é a que ja esta gravada em `retrospectivas.vistas`. Desde
 * 17/12/2026 ela baixa o video.
 */
export const TELAS_DA_RETROSPECTIVA = [
  { chave: "abertura", nome: "Abertura" },
  { chave: "ola", nome: "Olá" },
  { chave: "dias", nome: "Dias rendendo" },
  { chave: "total", nome: "Quanto rendeu" },
  { chave: "meses", nome: "Mês a mês" },
  { chave: "viagem", nome: "A viagem" },
  { chave: "garagem", nome: "A garagem" },
  { chave: "comparativo", nome: "Comparativo" },
  { chave: "obrigado", nome: "Boas festas" },
  { chave: "cartao", nome: "Vídeo para baixar" },
] as const;

export type ChaveDaTela = (typeof TELAS_DA_RETROSPECTIVA)[number]["chave"];

/** A tela final: quem chega nela assistiu tudo. */
export const TELA_FINAL: ChaveDaTela = "cartao";

/** O primeiro e o ultimo dia da janela, em `MM-DD`. */
const ABRE = "12-17";
const FECHA = "01-17";

/**
 * De que ano é a retrospectiva nesta data — ou `null` fora da janela.
 *
 * De 17/12 a 31/12 é a do proprio ano; de 01/01 a 17/01, a do ano que acabou.
 */
export function anoDaRetrospectiva(referencia: DataISO): number | null {
  const ano = Number(referencia.slice(0, 4));
  const mesDia = referencia.slice(5);
  if (mesDia >= ABRE) return ano;
  if (mesDia <= FECHA) return ano - 1;
  return null;
}

/**
 * Decide o que a pagina mostra, pela data e pelo `?retrospectiva` do endereco.
 *
 * - **Na janela**: a do ano, uma vez por aparelho; com `?retrospectiva`, de
 *   novo (rever).
 * - **Fora da janela, com `?retrospectiva`**: a do ultimo ano fechado — rever
 *   em marco a de dezembro passado. Nunca o ano em curso, que ainda nao tem
 *   dezembro.
 * - **`?retrospectiva=previa`, so em desenvolvimento**: a do ano em curso, com
 *   o que ja estiver lancado, para ver a animacao antes do dia 17. Em producao
 *   o valor é ignorado e vale a regra de cima.
 */
export function pedidoDeRetrospectiva(
  referencia: DataISO,
  parametro: string | undefined,
  desenvolvimento: boolean,
): PedidoDeRetrospectiva | null {
  const anoCorrente = Number(referencia.slice(0, 4));
  if (parametro === "previa" && desenvolvimento) {
    return { ano: anoCorrente, forcar: true, previa: true };
  }
  const naJanela = anoDaRetrospectiva(referencia);
  if (naJanela !== null) {
    return { ano: naJanela, forcar: parametro !== undefined, previa: false };
  }
  if (parametro !== undefined) {
    return { ano: anoCorrente - 1, forcar: true, previa: false };
  }
  return null;
}

const centavos = (valor: number) => Math.round(valor * 100) / 100;

/** Dias de `de` ate `ate`, datas `AAAA-MM-DD`; em UTC, sem fuso no meio. */
const diasEntre = (de: DataISO, ate: DataISO) => {
  const utc = (data: DataISO) =>
    Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10)));
  return Math.round((utc(ate) - utc(de)) / 86_400_000);
};

/** A entrada do contrato: o aporte mais antigo dele. */
const entradaDe = (contrato: ContratoDaRetrospectiva) =>
  contrato.aportes.reduce(
    (min, a) => (a.data < min ? a.data : min),
    contrato.aportes[0].data,
  );

/** O ultimo mes do prazo do contrato, pela regra do /admin. */
const fimDoContrato = (contrato: ContratoDaRetrospectiva) =>
  fimDoPrazoDe(entradaDe(contrato), contrato.prazoMeses ?? PRAZO_PADRAO);

/**
 * Algum contrato mensal deve o credito de dezembro do ano e ainda nao o
 * recebeu? Deve quando o primeiro credito dele ja chegou ate 17/12 e o prazo
 * ainda cobre dezembro.
 */
export function dezembroPendente(
  contratos: ContratoDaRetrospectiva[],
  ano: number,
): boolean {
  const dezembro = `${ano}-12`;
  return contratos.some((contrato) => {
    if (contrato.modalidade !== "mensal" || contrato.aportes.length === 0) return false;
    const devido =
      primeiroCreditoDe(entradaDe(contrato)) <= dataDoCredito(dezembro) &&
      fimDoContrato(contrato) >= dezembro;
    return devido && !contrato.creditos.some((c) => c.data.startsWith(dezembro));
  });
}

export function montarRetrospectiva(
  contratos: ContratoDaRetrospectiva[],
  ano: number,
): Retrospectiva | null {
  const comAporte = contratos.filter((c) => c.aportes.length > 0);
  if (comAporte.length === 0) return null;

  const primeiro = comAporte
    .map(entradaDe)
    .reduce((min, data) => (data < min ? data : min));
  // Quem so entrou depois do ano nao tem ano para lembrar.
  if (primeiro > `${ano}-12-31`) return null;

  const entrouNoAno = primeiro.startsWith(`${ano}-`);
  const mesInicial = entrouNoAno ? Number(primeiro.slice(5, 7)) : 1;
  const competencias = Array.from(
    { length: 13 - mesInicial },
    (_, i) => `${ano}-${String(mesInicial + i).padStart(2, "0")}`,
  );
  const valores = new Map(competencias.map((c) => [c, 0]));
  const somar = (competencia: string, valor: number) => {
    const atual = valores.get(competencia);
    if (atual !== undefined) valores.set(competencia, atual + valor);
  };

  for (const contrato of comAporte) {
    if (contrato.modalidade === "mensal") {
      // O que caiu na conta, mes a mes.
      for (const credito of contrato.creditos) {
        somar(credito.data.slice(0, 7), credito.valor);
      }
      continue;
    }

    /*
     * `final`: o resultado retido, por mes fechado, contrato a contrato, ate o
     * fim do prazo ou o fim do ano — o que vier antes. A data de referencia é
     * o ultimo dia daquele mes, para ele contar inteiro, como na carteira.
     */
    const fim = fimDoContrato(contrato);
    const ultimoMes = fim < `${ano}-12` ? fim : `${ano}-12`;
    for (const mes of apurarPosicao(contrato.aportes, `${ultimoMes}-31`)?.serie ?? []) {
      somar(mes.competencia, mes.rendimento);
    }
  }

  const meses = competencias.map((competencia) => ({
    competencia,
    rotulo: MESES_CURTOS[Number(competencia.slice(5, 7)) - 1],
    valor: centavos(valores.get(competencia) ?? 0),
  }));

  const total = centavos(meses.reduce((s, m) => s + m.valor, 0));
  if (total <= 0) return null;

  const primeiroQueRendeu = meses.findIndex((m) => m.valor > 0);
  const mesesQueContam = meses.length - primeiroQueRendeu;
  const inicio = entrouNoAno ? primeiro : `${ano}-01-01`;

  return {
    ano,
    meses,
    total,
    mediaMensal: centavos(total / mesesQueContam),
    taxaAnual: taxaAnualDe(comAporte, competencias),
    entrouNoAno,
    inicio,
    dias: diasEntre(inicio, `${ano}-12-31`) + 1,
  };
}

/**
 * A participacao media do ano, em % ao ano (ver `Retrospectiva.taxaAnual`).
 *
 * Mes a mes e contrato a contrato: o capital aportado ate o fim do mes, na
 * participacao vigente naquele dia — a taxa nova vale para o capital inteiro
 * do contrato dali em diante, a mesma regra do credito. Contrato fora do
 * prazo naquele mes nao entra. `-31` no fim do mes, como o `apurarPosicao`
 * acima: a data so é comparada, nunca calculada.
 */
function taxaAnualDe(contratos: ContratoDaRetrospectiva[], competencias: string[]): number {
  let ponderada = 0;
  let capitalTotal = 0;
  for (const contrato of contratos) {
    const faixas = faixasDeParticipacao(contrato.aportes);
    const fim = fimDoContrato(contrato);
    for (const competencia of competencias) {
      if (competencia > fim) continue;
      const fimDoMes = `${competencia}-31`;
      const capital = contrato.aportes
        .filter((aporte) => aporte.data <= fimDoMes)
        .reduce((soma, aporte) => soma + aporte.valor, 0);
      if (capital <= 0) continue;
      ponderada += capital * taxaEm(faixas, fimDoMes);
      capitalTotal += capital;
    }
  }
  return capitalTotal > 0 ? (ponderada / capitalTotal) * 12 : 0;
}
