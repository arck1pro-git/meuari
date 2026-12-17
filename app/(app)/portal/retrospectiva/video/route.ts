import { NextResponse } from "next/server";
import { sessaoValida } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { assinarLeitura, BUCKETS } from "@/lib/storage";
import { caminhoDoVideo } from "@/lib/portal/video-da-retrospectiva";

/**
 * O "Baixar vídeo" da retrospectiva (pedido de 17/12/2026): o video do ano da
 * pessoa, gravado antes por `db/videos-retrospectiva.mjs`.
 *
 * A mesma porta de `/arquivo/[escopo]/[id]`, que é a regra dos arquivos
 * privados: sessao conferida no banco, 404 para tudo que nao da certo, o
 * download registrado e um redirecionamento para uma URL assinada de 60
 * segundos, que so precisa durar o redirecionamento.
 *
 * **A posse esta no caminho.** O video de cada pessoa é
 * `retrospectiva/<ano>/<id do usuario>.mp4`, no bucket dos contratos, e o id
 * sai da sessao, nunca da URL. Da URL vem so o ano, conferido como quatro
 * digitos: nao ha como pedir o video de outra pessoa.
 */

/** So precisa durar o redirecionamento. */
const VALIDADE_SEGUNDOS = 60;

function naoEncontrado() {
  return new NextResponse("Nao encontrado", {
    status: 404,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET(requisicao: Request) {
  const sessao = await sessaoValida();
  if (!sessao || sessao.tipo !== "investidor") return naoEncontrado();

  const ano = new URL(requisicao.url).searchParams.get("ano") ?? "";
  if (!/^\d{4}$/.test(ano)) return naoEncontrado();

  const caminho = caminhoDoVideo(Number(ano), sessao.id);
  const url = await assinarLeitura(
    BUCKETS.retrospectivas,
    caminho,
    VALIDADE_SEGUNDOS,
    `retrospectiva-amaan-${ano}.mp4`,
  );
  // Sem video gravado para a pessoa, o mesmo 404.
  if (!url) return naoEncontrado();

  await registrar({
    acao: "download",
    alvoTabela: "retrospectivas",
    detalhe: { ano: Number(ano), bucket: BUCKETS.retrospectivas },
  });

  // 302 e `no-store` pelo mesmo motivo de `/arquivo`: a URL de destino expira
  // em um minuto, e um redirecionamento guardado apontaria para ela morta.
  return NextResponse.redirect(url, {
    status: 302,
    headers: { "cache-control": "no-store" },
  });
}
