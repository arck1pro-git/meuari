/**
 * O tema da mesa do desktop (desde 14/12/2026, por pedido): claro ou escuro,
 * escolhido no topo da tela.
 *
 * Guardado num cookie, e nao no `localStorage`, para o servidor ja mandar a
 * pagina no tema certo: com o `localStorage`, quem escolheu o claro veria o
 * escuro piscar a cada carga. Nao é dado sensivel, entao o cookie é legivel
 * pelo navegador (sem `httpOnly`) — é o proprio navegador que o escreve.
 *
 * Sem `server-only`: a tela tambem importa o nome do cookie.
 */
export type Tema = "claro" | "escuro";

export const COOKIE_DO_TEMA = "amaan-tema";

/** O escuro é o padrao: é a cara da mesa, a da LP do ARI. */
export function lerTema(valor: string | undefined): Tema {
  return valor === "claro" ? "claro" : "escuro";
}
