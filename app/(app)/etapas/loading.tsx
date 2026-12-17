/*
 * O contorno da tela de etapas enquanto os dados vem: o "Voltar", o titulo e
 * o cartao da lista, para o conteudo entrar no lugar sem salto. Ver a nota em
 * `Esqueleto`.
 */
export default function Carregando() {
  return (
    <main
      aria-hidden
      className="mx-auto w-full max-w-3xl flex-1 px-5 pt-4 pb-12 sm:px-8 md:pt-6"
    >
      <div className="animate-pulse">
        <div className="h-4 w-16 rounded bg-tinta/[0.05]" />
        <div className="mt-5 h-8 w-32 rounded-lg bg-tinta/[0.08]" />
        <div className="mt-3 h-4 w-48 rounded bg-tinta/[0.05]" />
        <div className="superficie mt-6 h-96 rounded-3xl md:rounded-[20px]" />
      </div>
    </main>
  );
}
