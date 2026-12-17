/*
 * O contorno da galeria enquanto as fotos vem: o fundo escuro de borda a
 * borda, a faixa do "Voltar" com o nome da obra por cima da primeira foto, e
 * as fotos em 4:3, a mesma proporcao que a pagina reserva para cada uma. Ver a
 * nota em `Esqueleto`.
 *
 * Escuro, e nao o cinza claro dos outros esqueletos: fora do /simulador, a
 * galeria é a unica tela toda `tinta`, e um esqueleto claro piscaria branco
 * antes de ela escurecer. Os blocos sao branco a 6% e a 12% — o papel do
 * `tinta/[0.05]` e do `tinta/[0.08]` sobre o claro.
 */
export default function Carregando() {
  return (
    <div aria-hidden className="min-h-dvh bg-tinta">
      <div className="animate-pulse">
        {/* `relative z-10` e o `-mt-14` abaixo repetem a pagina: a faixa do
            topo fica sobre a primeira foto, e nada salta quando ela chega. */}
        <div className="relative z-10 flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="h-5 w-16 rounded bg-white/[0.12]" />
          <div className="h-5 w-32 rounded bg-white/[0.12]" />
        </div>
        <div className="mx-auto -mt-14 max-w-4xl lg:space-y-6 lg:px-8">
          <div className="aspect-[4/3] bg-white/[0.06] lg:rounded-2xl" />
          <div className="aspect-[4/3] bg-white/[0.06] lg:rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
