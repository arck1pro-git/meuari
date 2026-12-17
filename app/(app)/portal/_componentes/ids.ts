/**
 * Ids que dois componentes precisam combinar.
 *
 * Modulo proprio, sem `"use client"`, porque quem os le esta dos dois lados da
 * fronteira: o cabecalho (cliente) procura a faixa do saldo pelo id a cada
 * rolagem, e o painel (servidor) é quem o escreve no DOM. Exportar o texto de
 * um modulo cliente nao serviria — do lado do servidor um modulo `"use client"`
 * so entrega referencias, e nao o valor.
 */

/** A faixa escura do saldo, no /portal — e o esqueleto dela, enquanto carrega. */
export const ID_DO_PAINEL = "painel-carteira";
