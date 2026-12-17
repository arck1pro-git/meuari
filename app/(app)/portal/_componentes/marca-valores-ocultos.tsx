"use client";

import { useLayoutEffect } from "react";
import {
  CHAVE_VALORES_OCULTOS,
  EVENTO_VALORES_OCULTOS,
} from "./valores-ocultos";

/**
 * Valores ocultos, antes da primeira pintura.
 *
 * O olho do cartao de saldo guarda a escolha no aparelho. Lida por React,
 * depois da hidratacao, ela chegaria tarde: o saldo apareceria nitido por um
 * instante a cada visita — justamente o que a pessoa pediu para nao mostrar.
 * O script daqui roda enquanto o HTML ainda esta sendo lido, antes de qualquer
 * numero existir na tela.
 *
 * **Por que um componente cliente, e nao o `<script>` solto no layout.** O
 * script so roda quando chega no HTML da carga inteira. Quando o layout do
 * portal é montado pelo proprio navegador — a entrada depois do login, a volta
 * da galeria —, o React cria o `<script>` pelo DOM, o navegador nao o executa
 * e o console acusa "Encountered a script tag". O desenho é o do guia do Next
 * (`preventing-flash-before-hydration.md`):
 *
 * - no servidor o tipo é `text/javascript`, e o script roda na leitura do HTML;
 * - no cliente o tipo é `text/plain` — bloco de dados, que o React cria sem
 *   aviso e o navegador ignora. A diferenca de atributo entre os dois lados é
 *   esperada, e o `suppressHydrationWarning` aceita o que esta no DOM;
 * - o `useLayoutEffect` cobre o que o script nao alcanca: a montagem pelo
 *   navegador e a remontagem do Strict Mode no desenvolvimento, que limpa os
 *   atributos do `<html>`. Ele roda antes da pintura, entao o saldo tambem nao
 *   pisca nesses casos.
 *
 * O `try` cobre navegador com armazenamento bloqueado: sem ele, o erro pararia
 * aqui e o resto da pagina seguiria normal, mas com um aviso no console a cada
 * visita.
 */
const SCRIPT = `try{if(localStorage.getItem("${CHAVE_VALORES_OCULTOS}")==="1")document.documentElement.dataset.valores="ocultos"}catch(e){}`;

export function MarcaDeValoresOcultos() {
  useLayoutEffect(() => {
    try {
      const raiz = document.documentElement;
      if (
        localStorage.getItem(CHAVE_VALORES_OCULTOS) === "1" &&
        raiz.dataset.valores !== "ocultos"
      ) {
        raiz.dataset.valores = "ocultos";
        // O olho da tela le a marca por `useSyncExternalStore`; o evento é o
        // que o faz trocar o icone junto.
        window.dispatchEvent(new Event(EVENTO_VALORES_OCULTOS));
      }
    } catch {
      // Armazenamento bloqueado: nao ha escolha guardada para aplicar.
    }
  }, []);

  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}
