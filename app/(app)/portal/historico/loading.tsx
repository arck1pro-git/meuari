import { Esqueleto } from "../_componentes/esqueleto";

/*
 * A casca do extrato. A mesma coluna de 48rem da pagina (`max-w-3xl`): com a de
 * 64rem que estava aqui, os blocos encolhiam de lado no instante em que o
 * extrato chegava.
 */
export default function Carregando() {
  return (
    <main
      aria-hidden
      className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-12 sm:px-8 md:pt-10"
    >
      <div className="mb-6 h-5 w-20 animate-pulse rounded bg-tinta/[0.06]" />
      <Esqueleto blocos={4} />
    </main>
  );
}
