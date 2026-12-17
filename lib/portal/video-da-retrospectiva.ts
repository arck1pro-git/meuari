import "server-only";
import { assinarLeitura, BUCKETS } from "@/lib/storage";

/**
 * Onde fica o video da retrospectiva de cada pessoa (pedido de 17/12/2026),
 * dentro da pasta `retrospectivas` (`BUCKETS.retrospectivas`), que é privada:
 * `<ano>/<id>.mp4`. O gravador (`db/videos-retrospectiva.mjs`) sobe para o
 * mesmo lugar.
 */
export function caminhoDoVideo(ano: number, usuarioId: string): string {
  return `${ano}/${usuarioId}.mp4`;
}

/**
 * A pessoa tem video gravado? Decide se a tela final mostra "Baixar vídeo".
 *
 * Pela mesma assinatura que a rota usa: no Neon ela confere com um `HEAD`, no
 * Supabase a assinatura de um objeto que nao existe falha. Nunca lanca: sem
 * resposta do Storage, a tela fica sem o botao, e nao sem a retrospectiva.
 */
export async function temVideoDaRetrospectiva(ano: number, usuarioId: string): Promise<boolean> {
  try {
    return (
      (await assinarLeitura(BUCKETS.retrospectivas, caminhoDoVideo(ano, usuarioId), 60)) !== null
    );
  } catch {
    return false;
  }
}
