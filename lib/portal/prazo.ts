import type { DataISO } from "./dados";

/**
 * Onde um contrato termina — a unica definicao do projeto.
 *
 * Mora aqui, num modulo puro (sem banco e sem `server-only`), e nao em
 * `lib/admin/investidor.ts`, onde nasceu: a retrospectiva do portal precisa da
 * mesma regra, e `lib/admin/investidor.ts` abre com `server-only`. O admin
 * continua importando de la, que reexporta daqui — duas definicoes de onde um
 * contrato termina foi exatamente o numero que ja saiu errado tres vezes.
 */

/**
 * O prazo de quem nao tem prazo registrado: 36 meses, o padrao do produto e o
 * mais comum na carteira.
 */
export const PRAZO_PADRAO = 36;

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/**
 * O ultimo mes do prazo, a partir da data do aporte de entrada.
 *
 * **Competencia, e nao data.** Desde que o rendimento passou a ser por mes
 * fechado (ver `apurarPosicao`), o dia nao decide mais nada: o mes em que o
 * dinheiro entra ja conta inteiro. Um contrato de 6 meses com aporte em qualquer
 * dia de julho rende julho, agosto, setembro, outubro, novembro e dezembro — seis
 * parcelas iguais, terminando em **dezembro**, e nao em janeiro.
 *
 * Por isso soma `meses - 1`: o mes do aporte é a primeira parcela, e nao a
 * parcela zero. Somar `meses` cheios dava sete competencias para um prazo de
 * seis.
 *
 * As duas versoes anteriores desta funcao mediam dias — o dia 28 fixo, depois a
 * vespera do aniversario — e ambas existiam so para acertar o rateio das pontas.
 * Sem rateio, o problema todo desaparece.
 */
export function fimDoPrazoDe(aporte: DataISO, meses: number): string {
  const [ano, mes] = aporte.split("-").map(Number);
  const total = ano * 12 + (mes - 1) + Math.max(0, meses - 1);
  return `${Math.floor(total / 12)}-${doisDigitos((total % 12) + 1)}`;
}
