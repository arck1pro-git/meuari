/*
 * A casca do artigo enquanto a Airticles responde.
 *
 * Sem este arquivo valia o `loading.tsx` do /portal, o mais proximo acima — e
 * ele desenha o painel escuro do saldo subindo por baixo do cabecalho. Num
 * artigo o cabecalho corre em `tinta` (a tela é clara), e a espera mostrava
 * texto escuro sobre o painel escuro, com a forma de outra tela.
 *
 * A forma é a do artigo: o "Voltar", o cartao com titulo, data, capa e o comeco
 * do texto, na mesma coluna de 48rem.
 */
export default function Carregando() {
  return (
    <main
      aria-hidden
      className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-12 sm:px-8 md:pt-10"
    >
      <div className="h-5 w-20 animate-pulse rounded bg-tinta/[0.06]" />

      <div className="superficie mt-6 animate-pulse rounded-3xl px-5 py-7 sm:px-10 sm:py-10 md:rounded-[20px]">
        <div className="h-7 w-4/5 rounded-lg bg-tinta/[0.06]" />
        <div className="mt-3 h-3 w-24 rounded bg-tinta/[0.06]" />
        <div className="mt-6 aspect-16/9 w-full rounded-2xl bg-tinta/[0.06]" />
        <div className="mt-8 space-y-3">
          <div className="h-3 w-full rounded bg-tinta/[0.06]" />
          <div className="h-3 w-11/12 rounded bg-tinta/[0.06]" />
          <div className="h-3 w-4/5 rounded bg-tinta/[0.06]" />
        </div>
      </div>
    </main>
  );
}
