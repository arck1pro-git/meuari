/*
 * O perfil enquanto os dados chegam, na forma da tela: o "Voltar", o nome e o
 * e-mail, os tres numeros e o cartao de seguranca.
 */
export default function Carregando() {
  return (
    <main
      aria-hidden
      className="mx-auto w-full max-w-2xl flex-1 animate-pulse px-5 pt-6 pb-12 sm:px-8 md:pt-10"
    >
      <div className="h-4 w-16 rounded bg-tinta/[0.06]" />
      <div className="mt-6 space-y-2.5">
        <div className="h-7 w-56 rounded-md bg-tinta/[0.08]" />
        <div className="h-4 w-64 rounded bg-tinta/[0.06]" />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="superficie h-16 rounded-2xl"
          />
        ))}
      </div>
      <div className="superficie mt-4 h-40 rounded-3xl md:rounded-[20px]" />
    </main>
  );
}
