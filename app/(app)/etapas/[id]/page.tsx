import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { getEmpreendimentosBasicos, getEtapasDaObra } from "@/lib/portal/dados";
import { TelaDeEtapas } from "../_componentes/tela-etapas";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const sessao = await exigirSessao(`/etapas/${id}`);
  const obra = await getEtapasDaObra(sessao.id, id);
  return {
    title: obra ? `Etapas · ${obra.nome} · Amaan Invest` : "Etapas · Amaan Invest",
  };
}

/**
 * As etapas de uma obra escolhida no seletor — ou aberta pelo bloco de
 * andamento da tela da obra.
 *
 * A tela em si é a mesma de `/etapas`, que abre na primeira: quem desenha é
 * `TelaDeEtapas`. Aqui fica só o que muda entre as duas, que é de onde sai o
 * id.
 */
export default async function EtapasDaObraPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sessao = await exigirSessao(`/etapas/${id}`);

  /*
   * A checagem de acesso é a propria consulta — ela só devolve a obra se esta
   * pessoa tiver contrato nela. Id alheio e id inventado dao no mesmo: 404, sem
   * revelar que o empreendimento existe.
   */
  const [obra, obras] = await Promise.all([
    getEtapasDaObra(sessao.id, id),
    getEmpreendimentosBasicos(sessao.id),
  ]);
  if (!obra) notFound();

  return <TelaDeEtapas obra={obra} obras={obras} />;
}
