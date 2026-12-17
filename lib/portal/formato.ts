import type { DataISO } from "./dados";

/** Exportados para a retrospectiva do ano usar os mesmos nomes. */
export const MESES = [
  "janeiro",
  "fevereiro",
  // Com cedilha: este nome sai na tela, no balao do grafico ("março de 2026").
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export const MESES_CURTOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const moedaCurta = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatarMoeda(valor: number): string {
  return moeda.format(valor);
}

/** Sem centavos — para eixos de grafico e rotulos diretos. */
export function formatarMoedaCurta(valor: number): string {
  return moedaCurta.format(valor);
}

/** `0.0125` -> `1,25%`. */
export function formatarPercentual(decimal: number, casas = 2): string {
  return `${(decimal * 100).toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })}%`;
}

/** `2025-03-10` -> `10/03/2025`. Sem `Date`, entao sem surpresa de fuso. */
export function formatarData(iso: DataISO): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** `2025-03-10` -> `10 de março de 2025`. */
export function formatarDataExtensa(iso: DataISO): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}

/**
 * `2027-12-12` -> `12 dez 2027`.
 *
 * Para valor de destaque: a barra da data em `12/12/2027` puxa o olho para o
 * separador, e por extenso a linha nao cabe. Mes em minuscula porque é o certo
 * em portugues — "Dez" seria ingles com roupa nossa.
 */
export function formatarDataCurta(iso: DataISO): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return `${dia} ${MESES_CURTOS[mes - 1]} ${ano}`;
}

/** `2025-03` -> `março de 2025`. */
export function formatarCompetencia(competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number);
  return `${MESES[mes - 1]} de ${ano}`;
}

/** `2025-03` -> `mar/25`. Para eixos de grafico. */
export function formatarCompetenciaCurta(competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number);
  return `${MESES_CURTOS[mes - 1]}/${String(ano).slice(2)}`;
}

/**
 * "Bom dia", "Boa tarde" ou "Boa noite", pela hora de Brasilia.
 *
 * O relogio é o do servidor, que roda em UTC — por isso o fuso explicito, o
 * mesmo `America/Sao_Paulo` que conta "o dia" no resto do portal. Sem ele, as
 * 10h daqui seriam 13h la, e a manha inteira sairia "Boa tarde".
 *
 * Quem chama é o layout do grupo `(app)`, no servidor, e o texto desce pronto
 * ate o cabecalho. Calculada no navegador, a hidratacao poderia discordar do
 * HTML do servidor na virada da hora.
 */
export function saudacaoDoMomento(agora = new Date()): string {
  const hora = Number(
    new Intl.DateTimeFormat("pt-BR", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "America/Sao_Paulo",
    }).format(agora),
  );
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}
