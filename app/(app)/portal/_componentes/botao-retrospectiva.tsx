"use client";

import { cliqueSimples } from "./abas";
import { prepararSom } from "./retrospectiva-som";

/**
 * O aviso que reabre a retrospectiva sem ir ao servidor. Quem ouve é a propria
 * `Retrospectiva`, que ja esta montada na pagina quando este botao existe, e
 * cancela o evento para dizer que atendeu.
 */
export const EVENTO_ABRIR_RETROSPECTIVA = "amaan:abrir-retrospectiva";

/**
 * "Ver retrospectiva", no Inicio do celular, entre o grafico e os ultimos
 * aportes (pedido de 16/12/2026).
 *
 * So aparece quando ha retrospectiva para ver: o servidor decide
 * (`AtalhoDaRetrospectiva`), e entao a animacao ja esta montada, fechada, logo
 * acima. O toque dispara `EVENTO_ABRIR_RETROSPECTIVA` e ela abre na hora, do
 * comeco. Se ninguem atender — o botao chegou antes de a animacao hidratar —,
 * o link segue para `/portal?retrospectiva`, que abre a mesma do lado do
 * servidor. Ctrl+clique e sem JavaScript tambem caem nele.
 *
 * Vidro azul, com o texto no meio (pedido de 17/12/2026: "texto
 * centralizado, apenas em azul em um estilo liquid glass bem moderno como
 * usamos na lp"): a pele é `.vidro-azul`, no `globals.css`, com o reflexo que
 * atravessa o botao como o da LP. Sem ouro e sem seta. O anel de foco é o da
 * base (contorno azul afastado 2px): um `ring` é sombra, e apagaria a sombra
 * do vidro enquanto o foco estivesse nele.
 */
export function BotaoRetrospectiva({ ano }: { ano: number }) {
  return (
    <a
      href="/portal?retrospectiva"
      onClick={(evento) => {
        if (!cliqueSimples(evento)) return;
        // Dentro do toque: o iOS so deixa o som tocar se ele nascer aqui.
        prepararSom();
        const pedido = new Event(EVENTO_ABRIR_RETROSPECTIVA, { cancelable: true });
        // `dispatchEvent` devolve `false` quando alguem cancelou: atendido.
        if (!window.dispatchEvent(pedido)) evento.preventDefault();
      }}
      className="vidro-azul toque flex min-h-14 w-full flex-col items-center justify-center rounded-full px-6 py-2.5 text-center"
    >
      <span className="text-[0.9375rem] leading-tight font-semibold tracking-[-0.01em]">
        Ver retrospectiva {ano}
      </span>
      <span className="mt-0.5 text-[0.6875rem] leading-tight font-medium text-white/75">
        Seu ano na Amaan
      </span>
    </a>
  );
}
