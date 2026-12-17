import "server-only";
import { cookies, headers } from "next/headers";
import { userAgent } from "next/server";
import { COOKIE_DO_TEMA, lerTema, type Tema } from "./tema";

/** O tema da mesa que a pessoa escolheu, ou o padrao. Ver `tema.ts`. */
export async function temaDaMesa(): Promise<Tema> {
  return lerTema((await cookies()).get(COOKIE_DO_TEMA)?.value);
}

/**
 * Se o pedido veio de um celular, pelo `User-Agent`.
 *
 * Serve para **nao montar a mesa do desktop num celular**: a pagina monta as
 * duas formas e o CSS mostra uma (`lg:hidden` / `hidden lg:block`), porque o
 * servidor nao sabe a largura da tela. No celular a mesa nunca aparece — tela
 * de celular nao chega a 1024px —, e monta-la custava HTML, o JavaScript das
 * pecas dela e uma consulta com fotos assinadas.
 *
 * Só `mobile` conta. Tablet (`tablet`) e iPad, que se apresenta como Mac,
 * ficam com as duas formas: deitados, eles passam de 1024px.
 */
export async function ehCelular(): Promise<boolean> {
  const agente = (await headers()).get("user-agent") ?? "";
  const { device } = userAgent({ headers: new Headers({ "user-agent": agente }) });
  return device.type === "mobile";
}
