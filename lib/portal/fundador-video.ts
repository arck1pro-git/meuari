import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { assinarVarias, BUCKETS } from "@/lib/storage";
import {
  caminhoDoVideoDoFundador,
  type EstadoDoFundador,
  type JanelaDoFundador,
} from "./fundador";

/**
 * O endereco do video do fundador no Storage. Ver `lib/portal/fundador.ts`.
 *
 * Fica fora de `fundador.ts` porque fala com o Storage, que é `server-only`, e
 * a tela importa aquele modulo.
 */

/**
 * Doze horas, a vida da sessao: a pessoa pode deixar o portal aberto e tocar
 * "Ver mensagem do fundador" horas depois, e o video ainda precisa abrir. O
 * cache de `assinarVarias` devolve a mesma URL por quase dez horas, entao o
 * navegador reaproveita o que ja baixou de uma visita para a outra.
 */
const VALIDADE = 12 * 60 * 60;

/**
 * Só no `npm run dev`: a copia em `public/`, enquanto o video do ano ainda
 * nao subiu ao Storage, para a peça poder ser vista e testada. Em producao
 * esse caminho nao existe, e o arquivo nao deve ir para o git: ele sai de
 * `public/` quando o do Storage estiver no lugar.
 */
const VIDEO_LOCAL = "/retrospectiva/mensagem-do-fundador.mp4";

/** O Storage tem o arquivo? Um byte só, pelo mesmo endereco que a tela usa. */
async function existe(endereco: string): Promise<boolean> {
  try {
    const resposta = await fetch(endereco, {
      headers: { Range: "bytes=0-0" },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    await resposta.body?.cancel();
    return resposta.ok;
  } catch {
    return false;
  }
}

/** Em desenvolvimento, sem o arquivo no Storage: a copia local, se houver. */
async function reservaDoDesenvolvimento(video: string | null | undefined) {
  if (process.env.NODE_ENV !== "development") return null;
  if (video && (await existe(video))) return null;
  return existsSync(path.join(process.cwd(), "public", VIDEO_LOCAL)) ? VIDEO_LOCAL : null;
}

/**
 * A mensagem com o video, ou `null` se nao ha o que mostrar: fora da epoca, ou
 * o arquivo do ano nao esta no Storage.
 *
 * No Neon a assinatura confere antes se o objeto existe, e um ano sem arquivo
 * volta `null` aqui. No Supabase a pasta é publica e o endereco sai sem ir a
 * rede; se o arquivo faltar, quem percebe é o `<video>`, e o botao do canto
 * some (ver `MensagemDoFundador`).
 *
 * Nunca derruba a carteira: Storage fora do ar é só a tela sem o video.
 */
export async function comVideoDoFundador(
  janela: JanelaDoFundador | null,
): Promise<EstadoDoFundador | null> {
  if (janela === null) return null;
  const caminho = caminhoDoVideoDoFundador(janela.ano);
  try {
    const enderecos = await assinarVarias(BUCKETS.videos, [caminho], {
      segundos: VALIDADE,
    });
    const video = enderecos.get(caminho);
    const local = await reservaDoDesenvolvimento(video);
    if (local) return { ...janela, video: local };
    return video ? { ...janela, video } : null;
  } catch (erro) {
    console.error("Mensagem do fundador: o Storage falhou", (erro as Error).message);
    return null;
  }
}
