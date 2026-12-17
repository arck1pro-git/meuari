/*
 * A casca do /portal enquanto os dados chegam. O cabecalho e a navegacao nao
 * entram aqui: eles vivem na `Moldura`, que é a mesma nas duas rotas e por isso
 * nem sai da tela na troca.
 *
 * A forma é a da tela de verdade. No celular, o painel escuro do saldo subindo
 * por baixo do cabecalho, com a fileira de atalhos, e os cartoes subindo sobre
 * a borda dele. No desktop (`lg`), a mesa escura: o painel do patrimonio com
 * o grafico e a linha de extrato, e embaixo os dois paineis lado a lado (ver
 * `painel-do-desktop.tsx`). Esqueleto com outra forma troca a espera por um
 * salto quando o conteudo chega.
 */
export default function Carregando() {
  return (
    <main aria-hidden className="w-full flex-1 pb-12">
      {/* O mesmo id da faixa de verdade: o cabecalho a procura ao rolar, e
          o esqueleto nunca convive com ela — um substitui o outro. */}
      <div
        id="painel-carteira"
        className="relative -mt-16 overflow-hidden rounded-b-[2rem] bg-tinta px-5 pt-[4.75rem] pb-16 sm:px-8 md:rounded-b-[2.5rem] md:pt-24 md:pb-20 lg:hidden"
      >
        <div className="pointer-events-none absolute inset-0 luz-azul" />
        <div className="relative animate-pulse">
          <div className="h-2.5 w-20 rounded bg-white/10" />
          <div className="mt-3 h-11 w-60 rounded-lg bg-white/15" />
          <div className="mt-5 h-7 w-52 rounded-full bg-white/10" />
          <div className="mt-9 grid grid-cols-4 gap-2 md:hidden">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="h-[3.25rem] w-[3.25rem] rounded-[1.125rem] bg-white/10" />
                <div className="h-2.5 w-10 rounded bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative -mt-8 animate-pulse space-y-6 px-5 sm:px-8 lg:hidden">
        <div className="superficie h-72 rounded-3xl md:rounded-[20px]" />
        <div className="h-44 rounded-3xl bg-tinta/[0.05] md:rounded-[20px]" />
      </div>

      {/* A mesa do desktop, no tema dela (as cores `m-*` vem da Moldura). */}
      <div className="mesa mx-auto hidden max-w-[1360px] animate-pulse grid-cols-12 gap-5 px-8 pt-6 lg:grid">
        <div className="painel-mesa col-span-8 h-[31rem] px-7 pt-6">
          <div className="h-3 w-24 rounded bg-m-tinta/[0.07]" />
          <div className="mt-3 h-12 w-80 rounded-xl bg-m-tinta/[0.09]" />
          <div className="mt-4 h-4 w-64 rounded bg-m-tinta/[0.06]" />
          <div className="mt-8 h-[232px] rounded-xl bg-m-tinta/[0.03]" />
        </div>
        <div className="painel-mesa col-span-4 h-[31rem]" />
        <div className="painel-mesa col-span-8 h-64" />
        <div className="painel-mesa col-span-4 h-64" />
      </div>
    </main>
  );
}
