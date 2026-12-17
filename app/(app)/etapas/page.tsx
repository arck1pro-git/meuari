import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { getEmpreendimentosBasicos, getEtapasDaObra } from "@/lib/portal/dados";
import { TelaDeEtapas } from "./_componentes/tela-etapas";

export const metadata: Metadata = {
  title: "Etapas · Amaan Invest",
};

// Le a sessao e as etapas de quem entrou: nada de resposta guardada.
export const dynamic = "force-dynamic";

/**
 * `/etapas` abre nas etapas da primeira obra da pessoa, como `/obras` abre na
 * primeira obra — é o endereco de quem chega sem id. O caminho normal é o
 * "Ver etapas" da tela da obra, que leva a `/etapas/<id>`.
 *
 * Desenha a tela em vez de redirecionar para `/etapas/<id>`: o `redirect()`
 * so aconteceria depois de o cabecalho ter sido enviado, e o Next resolveria
 * isso com um `<meta refresh>` de um segundo. Ver `TelaDeEtapas`.
 */
export default async function EtapasPage() {
  const sessao = await exigirSessao("/etapas");

  /*
   * A consulta é a propria regra: ela só devolve empreendimento em que esta
   * pessoa tem contrato. As duas idas ao banco sao em sequencia porque a
   * segunda precisa do id que a primeira descobre.
   */
  const obras = await getEmpreendimentosBasicos(sessao.id);

  if (obras.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-12 sm:px-8 md:pt-10">
        <h1 className="mb-5 animate-surgir text-[1.75rem] leading-none font-semibold tracking-[-0.02em] text-tinta">
          Etapas
        </h1>
        <p className="superficie animate-surgir rounded-3xl px-6 py-10 text-center text-sm text-neutral-500 [animation-delay:60ms] md:rounded-[20px]">
          Você ainda não tem aporte em nenhum empreendimento.
        </p>
      </main>
    );
  }

  const obra = await getEtapasDaObra(sessao.id, obras[0].id);
  if (!obra) notFound();

  return <TelaDeEtapas obra={obra} obras={obras} />;
}
