import Link from "next/link";
import type { Etapa } from "@/lib/portal/dados";
import { IconeSetaEsquerda } from "@/app/(app)/portal/_componentes/icones";
import { ProjetosDaObra } from "@/app/(app)/obras/_componentes/projetos-obra";
import { SeletorDeObra } from "@/app/(app)/obras/_componentes/seletor-obra";

/**
 * As etapas de uma obra: o filtro e a lista, numa tela só delas.
 *
 * Tela propria, e nao um cartao na tela da obra: a lista é longa e tem vida
 * propria — é o que muda de um mes para o outro —, e na tela da obra ela
 * empurrava a capa e o andamento para baixo. Chega-se aqui pelo "Ver etapas"
 * do bloco de andamento, e por isso o "Voltar" no topo leva de volta a obra.
 *
 * Vive fora das duas rotas que a desenham — `/etapas`, que abre na primeira
 * obra, e `/etapas/<id>`, que abre na escolhida —, pelo mesmo motivo da tela
 * da obra: redirecionar uma para a outra custaria um `<meta refresh>`.
 *
 * Com mais de uma obra o seletor diz de qual sao as etapas; com uma só, o
 * nome dela fica sob o titulo.
 */
export function TelaDeEtapas({
  obra,
  obras,
}: {
  obra: { id: string; nome: string; etapas: Etapa[] };
  /** Todas as obras da pessoa, para o seletor. */
  obras: { id: string; nome: string }[];
}) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-4 pb-12 sm:px-8 md:pt-6">
      {/* A volta leva a propria obra, de onde se veio.

          A palavra desenha 20px de altura; o `alvo-de-toque` estende o toque
          a 44px (12px acima e abaixo) sem mexer no desenho nem no anel de
          foco, que continua em volta da palavra. A cor responde em 150ms na
          entrada e 120ms na saida, como o resto. */}
      <Link
        href={`/obras/${obra.id}`}
        className="alvo-de-toque relative inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-neutral-600 transition-colors duration-120 ease-ui hover:text-tinta hover:duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
      >
        <IconeSetaEsquerda className="h-4 w-4" />
        Voltar
      </Link>

      {obras.length > 1 && (
        <div className="mt-5">
          <SeletorDeObra obras={obras} atual={obra.id} base="/etapas" />
        </div>
      )}

      <header className={`animate-surgir ${obras.length > 1 ? "" : "mt-5"}`}>
        <h1 className="text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.02em] text-tinta sm:text-[2rem]">
          Etapas
        </h1>
        {obras.length <= 1 && (
          <p className="mt-2 text-[0.8125rem] text-neutral-500">{obra.nome}</p>
        )}
      </header>

      <ProjetosDaObra
        etapas={obra.etapas}
        semTitulo
        className="mt-6 animate-surgir [animation-delay:90ms]"
      />
    </main>
  );
}
