/*
 * O contorno do simulador enquanto os contratos vem: o fundo preto com a luz,
 * o titulo, os pontos de progresso e a pergunta do valor no meio da tela, com
 * o botao embaixo — a forma da primeira etapa, para o conteudo entrar no lugar
 * sem salto. Sem ele a tela branca anterior ficava parada ate o servidor
 * responder, e o preto entrava de uma vez. As classes do `<main>` e da coluna
 * sao as da pagina, de proposito.
 */
export default function Carregando() {
  return (
    <main className="fundo-simulador relative isolate -mt-16 flex min-h-dvh flex-1 flex-col text-white lg:mt-0">
      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[5.5rem] pb-16 sm:px-8 md:pt-28 lg:pt-14">
        {/* O titulo é fixo, entao ja vem de verdade: é o esqueleto abaixo que
            some, e nao ele que muda. */}
        <h1 className="text-center text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[2rem]">
          Simulador
        </h1>

        <div aria-hidden className="mt-5 flex flex-1 animate-pulse flex-col">
          {/* Os pontos de progresso. */}
          <div className="flex items-center justify-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-white/20" />
            <span className="h-1.5 w-2.5 rounded-full bg-white/10" />
          </div>

          {/* A pergunta, o numero, o fio e os atalhos, centrados. */}
          <div className="flex flex-1 flex-col items-center justify-center py-8">
            <span className="h-7 w-64 rounded-lg bg-white/10 sm:h-8 sm:w-80" />
            <span className="mt-3 h-4 w-44 rounded bg-white/10" />
            <span className="mt-10 h-12 w-32 rounded-lg bg-white/10 sm:h-14" />
            <span className="mt-4 h-px w-40 bg-white/15" />
            {/* A mesma grade de quatro casas dos atalhos de verdade. Era uma
                fila de quatro `w-20`: 344px, que vazava da tela de 320. */}
            <div className="mt-8 grid w-full max-w-sm grid-cols-4 gap-2">
              <span className="h-9 rounded-full border border-white/15" />
              <span className="h-9 rounded-full border border-white/15" />
              <span className="h-9 rounded-full border border-white/15" />
              <span className="h-9 rounded-full border border-white/15" />
            </div>
          </div>

          {/* O botao do pé. */}
          <div className="mt-auto pt-4">
            <span className="block h-[3.25rem] w-full rounded-full bg-white/10" />
          </div>
        </div>
      </div>
    </main>
  );
}
