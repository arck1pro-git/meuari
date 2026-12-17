import { Barra, BlocoVazio } from "../_componentes/esqueleto";

/**
 * A tela de Retrospectiva enquanto as consultas correm, na forma da tela real:
 * cabecalho, faixa de indicadores, dois blocos e a tabela de investidores.
 */
export default function Carregando() {
  return (
    <>
      <div className="flex items-center justify-between border-b border-zinc-200 pb-5">
        <Barra className="h-6 w-48" />
      </div>

      <div className="mt-4 grid grid-cols-2 divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white sm:grid-cols-4 sm:divide-x">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="p-4 sm:p-5">
            <Barra className="h-3 w-20" />
            <Barra className="mt-2 h-6 w-24" />
            <Barra className="mt-2 h-3 w-28" />
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <BlocoVazio altura="h-72" titulo="w-36" />
        <BlocoVazio altura="h-72" titulo="w-24" />
      </div>

      <div className="mt-4">
        <BlocoVazio altura="h-72" titulo="w-28" />
      </div>
    </>
  );
}
