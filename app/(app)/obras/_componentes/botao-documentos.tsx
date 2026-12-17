"use client";

import { useRef } from "react";
import type { Arquivo } from "@/lib/portal/dados";
import {
  IconeFechar,
  IconeTransparencia,
} from "../../portal/_componentes/icones";
import { ListaDeDocumentos } from "./documentos";

/**
 * O botao "Documentos" no topo da obra, ao lado do nome, e a folha que ele
 * abre com a lista dos papeis.
 *
 * No topo, e nao num cartao no pé da tela: papel de obra é consulta pontual
 * — "cade o contrato?" —, e quem procura isso quer achar na primeira vista,
 * nao no fim da rolagem. O botao diz o que é e quantos sao; a lista so ocupa
 * a tela quando alguem a pede.
 *
 * `<dialog>` nativo com `showModal()`, e nao uma `div` por cima: Esc para
 * fechar, foco preso dentro e o resto da pagina inerte, sem escrever nada
 * disso. E ele sobe para a *top layer*, entao ignora `z-index` e `overflow`
 * de quem estiver por perto.
 *
 * O conteudo chega pronto do servidor, como lista: as URLs ja vem assinadas,
 * e o botao nao busca nada ao abrir. Sem papel nenhum o botao fica, apagado,
 * com o zero — dizer "nao ha documentos" é informacao; sumir com o botao
 * faria parecer que a obra nao tem esse lugar.
 */
export function BotaoDocumentos({ documentos }: { documentos: Arquivo[] }) {
  const folha = useRef<HTMLDialogElement>(null);
  const quantos = documentos.length;

  return (
    <>
      {/* O botao desenha 42px; o `alvo-de-toque` completa o alvo ate 44px. */}
      <button
        type="button"
        onClick={() => folha.current?.showModal()}
        disabled={quantos === 0}
        aria-label={`Documentos da obra (${quantos})`}
        title={quantos === 0 ? "Nenhum documento publicado" : "Documentos"}
        className="toque alvo-de-toque relative inline-flex items-center gap-2 rounded-full bg-nevoa py-2 pr-2 pl-3.5 text-sm font-medium text-tinta hover:bg-nevoa-funda focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-nevoa"
      >
        <IconeTransparencia className="h-4 w-4 text-neutral-500" />
        Documentos
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-zinc-100 px-1.5 text-[0.6875rem] font-semibold tabular-nums text-neutral-600">
          {quantos}
        </span>
      </button>

      <dialog
        ref={folha}
        aria-label="Documentos da obra"
        // Clique no fundo fecha; dentro da folha, nao.
        onClick={(evento) => {
          if (evento.target === folha.current) folha.current?.close();
        }}
        /*
         * Folha que sobe pela base no celular (`mt-auto`, cantos so em cima) e
         * caixa centrada no desktop — o mesmo dialogo, duas formas, porque o
         * polegar alcanca a base e o mouse nao precisa disso.
         *
         * `data-lenis-prevent`: a roda do mouse dentro da folha é do
         * navegador. O Lenis cancelava todo giro vertical e rolava a pagina
         * atras do dialogo, entao uma lista mais alta que a folha nao descia
         * com a roda — so com a barra. `overscroll-contain` na folha e na
         * lista segura o ricochete nas pontas.
         */
        data-lenis-prevent
        className="folha-documentos mt-auto mb-0 max-h-[85dvh] w-full max-w-lg overscroll-contain border-0 bg-white p-0 text-tinta shadow-[0_-12px_40px_-12px_rgba(0,20,73,0.45)] backdrop:bg-tinta/60 backdrop:backdrop-blur-sm open:animate-subir-folha sm:m-auto sm:rounded-[20px] max-sm:rounded-t-[28px]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-100 px-5 py-4 sm:px-6">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-tinta">
            Documentos
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-zinc-100 px-1.5 text-[0.6875rem] font-semibold tabular-nums text-neutral-600">
              {quantos}
            </span>
          </h2>
          {/* Desenha 36px; o `alvo-de-toque` leva o alvo a 44px. */}
          <button
            type="button"
            onClick={() => folha.current?.close()}
            aria-label="Fechar"
            className="toque alvo-de-toque relative -mr-2 flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 hover:bg-zinc-100 hover:text-tinta focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
          >
            <IconeFechar className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* A lista rola dentro da folha, e nao a folha inteira: o cabecalho
            acima fica parado, entao o "fechar" nunca sai da vista.

            O pé da lista reserva a faixa do indicador de inicio do iPhone
            (`safe-area-inset-bottom`, a mesma conta da barra de navegacao):
            no celular a folha encosta na base da tela, e sem isto o ultimo
            papel pode ficar por baixo do indicador. Onde o aparelho nao
            informa faixa nenhuma, sobra o recuo de sempre. No desktop a
            folha é centrada e o recuo volta ao `pb-1`. */}
        <div className="max-h-[calc(85dvh-5rem)] overflow-y-auto overscroll-contain pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:pb-1">
          <ListaDeDocumentos documentos={documentos} />
        </div>
      </dialog>
    </>
  );
}
