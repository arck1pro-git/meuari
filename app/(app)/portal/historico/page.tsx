import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { getAportes, getEmpreendimentosBasicos } from "@/lib/portal/dados";
import { Extrato } from "../_componentes/extrato";
import { IconeSetaEsquerda } from "../_componentes/icones";
import { Rotulo } from "../_componentes/ui";

export const metadata: Metadata = {
  title: "Extrato · Amaan Invest",
};

// Tudo vem do banco a cada visita, e a sessao decide de quem sao os dados.
export const dynamic = "force-dynamic";

/**
 * O historico inteiro. O /portal mostra so os ultimos aportes; aqui nao ha
 * recorte — é para onde o "Ver tudo" leva.
 */
export default async function HistoricoPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const sessao = await exigirSessao("/portal/historico");

  const [{ e: escolhido }, todosOsAportes, empreendimentos] =
    await Promise.all([
      searchParams,
      getAportes(sessao.id),
      getEmpreendimentosBasicos(sessao.id),
    ]);

  // Mesmo filtro do /portal, validado do mesmo jeito: id alheio ou inventado
  // nao é encontrado e a tela volta ao consolidado.
  const selecionado =
    empreendimentos.find((emp) => emp.id === escolhido)?.id ?? null;
  const aportes = selecionado
    ? todosOsAportes.filter((a) => a.empreendimentoId === selecionado)
    : todosOsAportes;

  const filtrado = selecionado
    ? empreendimentos.find((emp) => emp.id === selecionado)
    : undefined;

  return (
    /*
     * O chao branco vem da `Moldura`, igual ao do /portal: o extrato é a tela
     * cheia daquele bloco, e nao outra secao.
     *
     * Coluna de 48rem, e nao 64: as linhas do extrato tem tres pecas — o que,
     * de onde, quanto —, e esticadas o valor ia parar longe do nome dele.
     */
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-12 sm:px-8 md:pt-10">
      {/* A volta leva ao /portal com o mesmo filtro, para a pessoa cair de
          novo na tela que deixou. Link de texto: so a cor responde, sem
          degrau; o `alvo-de-toque` estica os 20px de altura a 44px. */}
      <Link
        href={selecionado ? `/portal?e=${selecionado}` : "/portal"}
        className="alvo-de-toque relative inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-marinho transition-colors hover:text-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
      >
        <IconeSetaEsquerda className="h-4 w-4" />
        Voltar
      </Link>

      {/* "Extrato", o mesmo nome do atalho que traz ate aqui. O rotulo miudo
          é o `Rotulo` do kit, e nao a mesma lista de classes repetida. */}
      <div className="mt-6 animate-surgir">
        <Rotulo>Carteira</Rotulo>
        <h1 className="mt-2 text-[1.75rem] leading-none font-semibold tracking-[-0.02em] text-tinta">
          Extrato de aportes
        </h1>
      </div>

      {/* O total e os anos sao a mesma peca da aba Extrato do /portal. */}
      <Extrato aportes={aportes} filtrado={filtrado} titulos="pagina" />
    </main>
  );
}
