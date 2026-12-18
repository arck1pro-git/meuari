"use client";

import type { RefObject } from "react";
import { IconeConversa } from "./icones";
import { PastilhaDeIcone } from "./ui";

/**
 * O WhatsApp da Fernanda, do comercial (pedido de 18/12/2026: "deve levar
 * para o contato da fernanda do comercial, aquele com final 4926"). É o
 * mesmo numero comercial do site da Amaan. Vale para o "Fazer aporte" do
 * celular e para o "Quero fazer este aporte" da mesa.
 */
export const WHATSAPP = "https://wa.me/5547992864926";

/**
 * O aviso que "Fazer aporte" abre.
 *
 * Usa `<dialog>` nativo com `showModal()`, e nao uma `div` sobreposta: assim
 * ganhamos foco preso, fechar no Esc e fundo inerte sem escrever nada disso. E
 * o dialogo sobe para a *top layer* do navegador, entao ele ignora o `z-index`
 * e o `overflow` do cabecalho onde o menu mora.
 *
 * Quem abre é o menu, entao a `ref` vem de fora.
 */
export function DialogoDeAporte({
  dialogo,
  aoAceitar,
}: {
  dialogo: RefObject<HTMLDialogElement | null>;
  /**
   * Chamado quando a pessoa aceita e segue para o comercial. É assim que o
   * simulador marca a simulacao que virou intencao; o menu do /portal nao
   * passa nada.
   */
  aoAceitar?: () => void;
}) {
  return (
    <dialog
      ref={dialogo}
      aria-label="Fazer aporte"
      // Clique no fundo fecha. O alvo so é o proprio `dialog` quando o clique
      // cai fora do conteudo — dentro dele, o alvo é algum filho.
      onClick={(evento) => {
        if (evento.target === dialogo.current) dialogo.current.close();
      }}
      // `animate-abrir` (200ms), e nao o `aparecer` de 600ms: é um aviso que a
      // pessoa mandou abrir, e o tempo de bloco entrando lia como demora.
      className="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-3xl border-0 bg-white p-0 text-tinta shadow-[0_24px_60px_-12px_rgba(0,20,73,0.45)] backdrop:bg-tinta/60 backdrop:backdrop-blur-sm open:animate-abrir"
    >
      <div className="flex flex-col items-center px-6 pt-9 pb-6 text-center">
        {/* Verde, e so aqui: é a cor que a pessoa ja liga ao WhatsApp, e ela
            avisa para onde o botao abaixo vai levar antes de ler o texto. */}
        <PastilhaDeIcone tamanho="grande" tom="verde">
          <IconeConversa />
        </PastilhaDeIcone>

        <p className="mt-5 text-sm leading-relaxed text-neutral-600">
          No app{" "}
          {/* Marca nao se traduz: `translate="no"` impede o tradutor do
              navegador de verter o nome junto com a frase. */}
          <span translate="no" className="font-semibold text-tinta">
            Amaan Invest
          </span>{" "}
          não é
          permitido ou possível realizar transações bancárias. Para realizar um
          novo aporte, iremos te redirecionar para nosso comercial via WhatsApp.
          Você aceita?
        </p>

        {/* Empilhados, com a acao principal em cima: no polegar, o que fica
            mais perto da base é o que se alcanca primeiro, e ali deve estar a
            saida, nao a confirmacao.

            O par de botoes do investidor: redondos (`rounded-full`), com o
            `toque` — sobe 1px no hover, afunda no press. O "Cancelar" ganha o
            `alvo-de-toque` porque tem 40px de altura. */}
        <div className="mt-7 flex w-full flex-col gap-2.5">
          {/* Link de verdade, e nao um botao com `window.open`: preserva abrir
              em nova aba, copiar endereco e o aviso de saida do app. */}
          <a
            href={WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              aoAceitar?.();
              dialogo.current?.close();
            }}
            className="toque rounded-full bg-marinho px-4 py-3 text-center text-sm font-semibold text-white hover:bg-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
          >
            Falar com comercial
          </a>

          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            className="toque alvo-de-toque relative rounded-full px-4 py-2.5 text-sm font-semibold text-neutral-500 hover:bg-tinta/5 hover:text-tinta focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
          >
            Cancelar
          </button>
        </div>
      </div>
    </dialog>
  );
}
