"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * O recorte por empreendimento, na mesa: um controle segmentado, "Todos" e
 * um segmento por obra. Troca a carteira inteira — saldo, graficos, extrato —,
 * e por isso é link com `?e=`, que o servidor le e valida (ver a pagina). A
 * secao aberta (`?aba=`) vai junto.
 *
 * Só aparece com duas obras ou mais: com uma, "Todos" e a obra sao a mesma
 * carteira.
 *
 * `semTodos` é a forma da secao Obra, que mostra uma obra de cada vez: o
 * segmento aceso é a obra aberta, e "Todos" nao teria o que mostrar.
 */
export function FiltroDaMesa({
  empreendimentos,
  selecionado,
  semTodos = false,
}: {
  empreendimentos: { id: string; nome: string }[];
  selecionado: string | null;
  semTodos?: boolean;
}) {
  const params = useSearchParams();
  if (empreendimentos.length < 2) return null;

  function endereco(id: string | null) {
    const novos = new URLSearchParams(params.toString());
    if (id) novos.set("e", id);
    else novos.delete("e");
    const query = novos.toString();
    return query ? `/portal?${query}` : "/portal";
  }

  const opcoes: { id: string | null; nome: string }[] = semTodos
    ? empreendimentos
    : [{ id: null, nome: "Todos" }, ...empreendimentos];

  return (
    <nav aria-label="Empreendimento">
      <ul className="flex items-center gap-1 rounded-full bg-m-tinta/[0.04] p-1 ring-1 ring-m-tinta/[0.07]">
        {opcoes.map((opcao) => {
          const ativa = opcao.id === selecionado;
          return (
            <li key={opcao.id ?? "todos"}>
              <Link
                href={endereco(opcao.id)}
                scroll={false}
                aria-current={ativa ? "page" : undefined}
                className={`block rounded-full px-3.5 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150 ${
                  ativa
                    ? "bg-m-texto text-m-chao"
                    : "text-m-texto-2 hover:bg-m-tinta/[0.06] hover:text-m-texto"
                }`}
              >
                {opcao.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
