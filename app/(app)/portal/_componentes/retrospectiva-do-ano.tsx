import { cache } from "react";
import { getContratosDaRetrospectiva } from "@/lib/portal/dados";
import { getComparativoDoAno } from "@/lib/portal/mercado";
import { temVideoDaRetrospectiva } from "@/lib/portal/video-da-retrospectiva";
import {
  dezembroPendente,
  montarRetrospectiva,
  type ComparativoDoAno,
  type PedidoDeRetrospectiva,
} from "@/lib/portal/retrospectiva";
import { BotaoRetrospectiva } from "./botao-retrospectiva";
import { Retrospectiva } from "./retrospectiva";

/**
 * Busca os contratos e monta a retrospectiva do ano — no servidor, e só quando
 * a pagina ja decidiu que é a epoca (`pedidoDeRetrospectiva`), para o resto do
 * ano nao pagar a consulta.
 *
 * Duas pecas leem daqui: a animacao (`RetrospectivaDoAno`) e o botao que a
 * reabre (`AtalhoDaRetrospectiva`). O `cache` do React guarda o resultado
 * durante a requisicao, entao as duas fazem uma consulta só. Os argumentos sao
 * primitivos porque o `cache` compara por identidade.
 *
 * Devolve `null` quando:
 * - falta o credito de dezembro de algum contrato mensal (`dezembroPendente`)
 *   — ela espera o lancamento, e so a previa de dev passa por cima;
 * - nao ha o que lembrar (carteira vazia, ou nada rendeu no ano);
 * - a consulta falha. A retrospectiva é um enfeite da epoca: um erro nela nao
 *   pode tirar a carteira do ar, e o error boundary da rota faria isso.
 *
 * O comparativo com o mercado (`getComparativoDoAno`) vem junto, em paralelo
 * com os contratos. Ele nunca lança e espera no maximo 4 s por fonte; sem
 * ele, a retrospectiva abre sem a tela do comparativo.
 *
 * Tambem em paralelo, se a pessoa tem o video do ano gravado
 * (`temVideoDaRetrospectiva`): com ele, a tela final mostra "Baixar vídeo".
 */
const carregarRetrospectiva = cache(
  async (
    usuarioId: string,
    ano: number,
    previa: boolean,
  ): Promise<{
    dados: NonNullable<ReturnType<typeof montarRetrospectiva>>;
    comparativo: ComparativoDoAno | null;
    temVideo: boolean;
  } | null> => {
    try {
      const [contratos, comparativo, temVideo] = await Promise.all([
        getContratosDaRetrospectiva(usuarioId),
        getComparativoDoAno(ano),
        temVideoDaRetrospectiva(ano, usuarioId),
      ]);
      if (!previa && dezembroPendente(contratos, ano)) return null;
      const dados = montarRetrospectiva(contratos, ano);
      return dados ? { dados, comparativo, temVideo } : null;
    } catch (erro) {
      console.error("Retrospectiva: nao montou", erro instanceof Error ? erro.message : erro);
      return null;
    }
  },
);

/**
 * A animacao. Fica dentro de `<Suspense>` no /portal: o saldo e o grafico
 * saem na hora, e a retrospectiva chega logo depois, por streaming, sem
 * segurar a tela.
 */
export async function RetrospectivaDoAno({
  usuarioId,
  nome,
  pedido,
}: {
  usuarioId: string;
  nome: string;
  pedido: PedidoDeRetrospectiva;
}) {
  const carregada = await carregarRetrospectiva(usuarioId, pedido.ano, pedido.previa);
  if (!carregada) return null;

  return (
    <Retrospectiva
      dados={carregada.dados}
      comparativo={carregada.comparativo}
      temVideo={carregada.temVideo}
      primeiroNome={nome.split(" ")[0]}
      usuarioId={usuarioId}
      forcar={pedido.forcar}
    />
  );
}

/**
 * O "Ver retrospectiva" do Inicio. Só existe quando a animacao existe — o
 * mesmo `carregarRetrospectiva` —, para o botao nunca abrir o nada.
 */
export async function AtalhoDaRetrospectiva({
  usuarioId,
  pedido,
}: {
  usuarioId: string;
  pedido: PedidoDeRetrospectiva;
}) {
  const carregada = await carregarRetrospectiva(usuarioId, pedido.ano, pedido.previa);
  if (!carregada) return null;
  return <BotaoRetrospectiva ano={carregada.dados.ano} />;
}
