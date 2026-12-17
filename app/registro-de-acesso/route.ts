import { NextResponse, after, type NextRequest } from "next/server";
import {
  encerrarAcesso,
  EVENTOS_POR_ENVIO,
  registrarAcesso,
  registrarEventos,
} from "@/lib/acessos";
import { lerSessao } from "@/lib/sessao";

/**
 * Para onde o portal avisa que uma tela foi aberta — e, depois, por quanto
 * tempo ela ficou.
 *
 * **Fora de `/api/`, e isso importa.** Aquele prefixo esta na lista `DE_MAQUINA`
 * do `proxy.ts`, que existe para o n8n chegar sem sessao; uma rota de telemetria
 * ali nasceria aberta para qualquer um. Aqui ela fica dentro do `matcher`
 * normal, entao a guarda do proxy ja barra quem nao tem cookie, e a sessao é
 * conferida de novo abaixo.
 *
 * **Rota, e nao Server Action**, que é o padrao do resto do app. Duas razoes: a
 * saida da pagina é avisada por `navigator.sendBeacon`, que só sabe fazer um
 * POST simples e nao tem como invocar uma acao; e uma Server Action revalida o
 * cache do roteador na volta, o que faria cada navegacao recarregar dados a toa.
 *
 * Os tres envios entram pela mesma porta, distinguidos pelo corpo: com `rota` é
 * uma tela aberta, com `id` é o tempo (e a rolagem) dela, com `eventos` sao os
 * toques e o video de dentro das telas. Tres rotas para tres gravacoes curtas
 * seria arquivo a mais sem nada em troca.
 */
export const dynamic = "force-dynamic";

/**
 * O maior corpo aceito. Um lote cheio de eventos fica perto de 8 KB; o dobro
 * cobre folga de rotulo comprido sem deixar a porta aberta para um corpo de
 * megabytes, que o `request.json()` leria inteiro.
 */
const CORPO_MAX = 16 * 1024;

/**
 * O corpo, lido contando bytes, ou `null` se passa de `CORPO_MAX`. O
 * `content-length` sozinho nao basta: um POST em partes (`chunked`) chega sem
 * ele, e o `request.json()` leria tudo.
 */
async function lerCorpo(request: NextRequest): Promise<string | null> {
  const leitor = request.body?.getReader();
  if (!leitor) return "";
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > CORPO_MAX) {
      await leitor.cancel();
      return null;
    }
    partes.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(partes));
}

export async function POST(request: NextRequest) {
  /*
   * `lerSessao` e nao `sessaoValida`: esta é a chamada mais frequente do app —
   * uma por tela aberta — e a segunda faria uma consulta ao banco a cada uma
   * para conferir se a sessao foi revogada.
   *
   * O que se perde com isso é pequeno e vale medir contra o custo: quem clicou
   * em "sair de todos os aparelhos" continuaria conseguindo *registrar visita*
   * ate o cookie vencer. Ver as telas, nao — cada pagina passa por
   * `exigirSessao()`, que confere no banco, e o registro parte de dentro da
   * pagina ja renderizada. Na pratica nao ha o que gravar.
   */
  const sessao = await lerSessao();
  if (!sessao) {
    // Sem corpo: quem chegou sem sessao nao tem nada a saber daqui.
    return new NextResponse(null, { status: 401 });
  }

  /*
   * Só do proprio portal. Com `sameSite=lax`, uma pagina de outro subdominio
   * do mesmo site conseguiria mandar o cookie num `fetch` sem CORS e gravar
   * evento no nome de quem a abriu. O navegador moderno diz de onde veio o
   * pedido; quando ele nao diz (Safari antigo), segue, porque o resto das
   * conferencias continua valendo.
   */
  const origem = request.headers.get("sec-fetch-site");
  if (origem && origem !== "same-origin") {
    return new NextResponse(null, { status: 403 });
  }
  // Sem o cabecalho, o `Origin` faz o papel: o host dele tem de ser este.
  if (!origem) {
    const deOnde = request.headers.get("origin");
    if (deOnde && hostDe(deOnde) !== request.headers.get("host")) {
      return new NextResponse(null, { status: 403 });
    }
  }

  const tamanho = Number(request.headers.get("content-length") ?? 0);
  if (tamanho > CORPO_MAX) {
    return new NextResponse(null, { status: 413 });
  }

  let corpo: Record<string, unknown>;
  try {
    const texto = await lerCorpo(request);
    if (texto === null) return new NextResponse(null, { status: 413 });
    const lido: unknown = JSON.parse(texto);
    // Corpo que nao é objeto (`null`, numero, lista) nao é nenhum dos tres
    // envios. Sem esta conferencia, `corpo.id` abaixo derrubaria a rota.
    if (!lido || typeof lido !== "object" || Array.isArray(lido)) {
      return new NextResponse(null, { status: 400 });
    }
    corpo = lido as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  /*
   * Toques e video, em lote. Por `sendBeacon` tambem, entao a gravacao vai
   * para depois da resposta. Lote acima do tamanho combinado nao é cortado: é
   * recusado inteiro, porque o cliente do portal nunca manda isso.
   */
  if (Array.isArray(corpo.eventos)) {
    const eventos = corpo.eventos;
    if (eventos.length > EVENTOS_POR_ENVIO) {
      return new NextResponse(null, { status: 413 });
    }
    after(() => registrarEventos(sessao, eventos));
    return new NextResponse(null, { status: 204 });
  }

  /*
   * O tempo de uma tela: chega por `sendBeacon`, com a aba ja saindo.
   *
   * `after()` para o `update` nao segurar a resposta. O navegador esta se
   * desfazendo da pagina neste instante; devolver o 204 na hora e escrever
   * depois é exatamente o caso que aquela funcao existe para atender.
   */
  if (typeof corpo.id === "string") {
    after(() =>
      encerrarAcesso(sessao, {
        id: corpo.id,
        ms: corpo.ms,
        rolagem: corpo.rolagem,
      }),
    );
    return new NextResponse(null, { status: 204 });
  }

  /*
   * Uma tela aberta. Aqui a gravacao é aguardada, e nao adiada: o id que ela
   * devolve é o que o navegador guarda para, na saida, dizer quanto tempo
   * ficou. Sem ele nao ha o que reportar depois.
   */
  const id = await registrarAcesso(sessao, {
    rota: corpo.rota,
    largura: corpo.largura,
    standalone: corpo.standalone,
  });

  // `id: null` é resposta normal, e nao falha: cookie antigo sem `sid` ou rota
  // recusada. O cliente simplesmente nao tem o que reportar depois. Visita
  // repetida em poucos segundos devolve o id da linha que ja existe — o tempo
  // continua sendo anotado no lugar certo.
  return NextResponse.json({ id });
}

/** O host de um `Origin`, ou `null` se ele nao é um endereco (`"null"`). */
function hostDe(origem: string): string | null {
  try {
    return new URL(origem).host;
  } catch {
    return null;
  }
}
