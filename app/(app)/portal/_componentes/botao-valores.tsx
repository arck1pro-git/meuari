"use client";

import { useSyncExternalStore } from "react";
import { IconeOlho, IconeOlhoFechado } from "./icones";
import {
  CHAVE_VALORES_OCULTOS,
  EVENTO_VALORES_OCULTOS,
} from "./valores-ocultos";

/*
 * A escolha vive no `<html>` (`data-valores`), e nao num estado de React: quem
 * embaça os numeros é o CSS (`.valor-sensivel`, em `globals.css`), entao nenhum
 * componente que mostra dinheiro precisa saber que esta escolha existe. Este
 * botao so le e escreve a marca.
 *
 * `useSyncExternalStore` porque a marca é estado de fora do React — escrita
 * antes da hidratacao pelo script do layout. No servidor a resposta é sempre
 * "visivel"; o React usa isso para hidratar e troca o icone logo em seguida,
 * sem acusar diferenca entre o HTML e o cliente.
 */
function assinar(avisar: () => void) {
  window.addEventListener(EVENTO_VALORES_OCULTOS, avisar);
  return () => window.removeEventListener(EVENTO_VALORES_OCULTOS, avisar);
}

function ocultosAgora() {
  return document.documentElement.dataset.valores === "ocultos";
}

/**
 * O olho ao lado do saldo: esconde e mostra os valores da tela.
 *
 * A escolha fica no aparelho, e nao na conta: esconder é sobre onde a pessoa
 * esta agora — no metro, numa reuniao —, e o celular de casa nao precisa
 * herdar isso do notebook do escritorio.
 */
export function BotaoValores({
  className = "",
  tom = "claro",
}: {
  className?: string;
  /**
   * `escuro` para o painel navy do saldo; `claro` para cartao branco;
   * `mesa` para o topo do desktop, nas cores do tema dele (`m-*`).
   */
  tom?: "claro" | "escuro" | "mesa";
}) {
  const ocultos = useSyncExternalStore(assinar, ocultosAgora, () => false);

  function alternar() {
    const proximo = !ocultos;
    if (proximo) document.documentElement.dataset.valores = "ocultos";
    else delete document.documentElement.dataset.valores;

    try {
      if (proximo) localStorage.setItem(CHAVE_VALORES_OCULTOS, "1");
      else localStorage.removeItem(CHAVE_VALORES_OCULTOS);
    } catch {
      // Armazenamento bloqueado: a escolha vale para esta visita, e so.
    }
    window.dispatchEvent(new Event(EVENTO_VALORES_OCULTOS));
  }

  return (
    /*
     * Redondo, como todo botao do investidor, e com o alvo esticado a 44px
     * (`alvo-de-toque`): o desenho continua do tamanho do rotulo ao lado, o dedo
     * acerta mesmo assim. No claro o icone é `neutral-500`, e nao 400: o 400 dá
     * 2,5:1 sobre branco, abaixo dos 3:1 de icone que carrega sentido.
     */
    <button
      type="button"
      onClick={alternar}
      aria-pressed={ocultos}
      aria-label={ocultos ? "Mostrar valores" : "Esconder valores"}
      title={ocultos ? "Mostrar valores" : "Esconder valores"}
      className={`toque alvo-de-toque relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 ${
        tom === "escuro"
          ? "text-white/55 hover:bg-white/10 hover:text-white focus-visible:ring-white"
          : tom === "mesa"
            ? "border border-m-tinta/[0.08] bg-m-painel text-m-texto-2 hover:text-m-texto"
            : "text-neutral-500 hover:bg-tinta/5 hover:text-marinho focus-visible:ring-azul"
      } ${className}`}
    >
      {ocultos ? (
        <IconeOlhoFechado className="h-5 w-5" />
      ) : (
        <IconeOlho className="h-5 w-5" />
      )}
    </button>
  );
}
