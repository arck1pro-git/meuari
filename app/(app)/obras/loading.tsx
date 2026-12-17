/*
 * O contorno da tela da obra enquanto os dados vem: a capa, o nome e o
 * bloco do andamento, para o conteudo entrar no lugar sem salto. Ver a nota
 * em `Esqueleto`.
 */
export default function Carregando() {
  return (
    <main
      aria-hidden
      className="mx-auto w-full max-w-6xl flex-1 px-5 pt-4 pb-12 sm:px-8 md:pt-6"
    >
      <div className="animate-pulse">
        <div className="superficie aspect-[4/3] rounded-3xl sm:aspect-[16/10] md:rounded-[20px] lg:aspect-[21/8]" />

        <div className="mt-6 flex items-start justify-between gap-4">
          <div className="h-8 w-64 rounded-lg bg-tinta/[0.08]" />
          <div className="h-9 w-32 rounded-full bg-tinta/[0.05]" />
        </div>
        <div className="mt-3 h-4 w-48 rounded bg-tinta/[0.05]" />

        <div className="superficie mt-6 h-40 rounded-3xl md:rounded-[20px]" />
      </div>
    </main>
  );
}
