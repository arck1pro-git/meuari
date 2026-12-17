/**
 * A chave do aparelho que guarda "valores ocultos".
 *
 * Modulo comum, e **nao** `"use client"`: sao constantes, lidas pelo script
 * que roda antes da primeira pintura (`MarcaDeValoresOcultos`) e pelo olho
 * (`BotaoValores`). Fica sem a marca para continuar servindo tambem a um
 * Server Component: valor exportado de modulo cliente nao atravessa a
 * fronteira — o servidor receberia uma referencia, e o script procuraria por
 * `[object Object]`.
 */
export const CHAVE_VALORES_OCULTOS = "amaan:valores-ocultos";

/** O evento que avisa os olhos abertos na tela de que a escolha mudou. */
export const EVENTO_VALORES_OCULTOS = "amaan:valores-ocultos";
