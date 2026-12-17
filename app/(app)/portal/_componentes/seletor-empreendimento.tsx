"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { lerAba } from "./abas";

/**
 * Escolhe de qual empreendimento sao os numeros do portal.
 *
 * O estado vive na URL (`?e=<id>`), e nao em `useState`: assim o servidor
 * refaz a conta ja filtrada e todo componente abaixo continua recebendo uma
 * posicao só, sem aprender a trocar de contexto. De quebra, a escolha sobrevive
 * ao recarregar e pode ser compartilhada.
 *
 * Quem decide se ele aparece é a pagina — com um empreendimento só nao ha
 * escolha a fazer.
 *
 * Mora num lugar só, o painel marinho do saldo, logo abaixo do cabecalho —
 * por isso tem um tom só, o escuro.
 *
 * Componente de cliente so para ler a aba aberta (`?aba=`): ela muda pelo
 * `history.pushState`, sem o servidor saber, e o filtro precisa leva-la junto
 * — quem esta no Extrato e troca de empreendimento continua no Extrato.
 */
export function SeletorDeEmpreendimento({
  empreendimentos,
  selecionado,
}: {
  empreendimentos: { id: string; nome: string }[];
  /** `null` = consolidado. */
  selecionado: string | null;
}) {
  const opcoes = [{ id: null, nome: "Todos" }, ...empreendimentos];
  const aba = lerAba(useSearchParams().get("aba"));

  function endereco(id: string | null) {
    const params = new URLSearchParams();
    if (id) params.set("e", id);
    if (aba) params.set("aba", aba);
    const query = params.toString();
    return query ? `/portal?${query}` : "/portal";
  }

  return (
    <nav aria-label="Empreendimento" className="w-full animate-surgir">
      {/* Rola na horizontal quando os nomes nao cabem, em vez de quebrar em duas
          linhas e empurrar o saldo para baixo. A fila sangra ate a borda da
          tela: o `-mx` deixa os nomes rolarem por baixo da margem, e o `px`
          devolve o alinhamento. Sem isso o ultimo nome era cortado seco no
          recuo, como se a tela acabasse antes da beira.

          O mesmo truque na vertical: `overflow-x-auto` corta tambem em cima e
          embaixo, e cortava o anel de foco e o fio de cada pilula. O `py-1.5`
          abre espaco para eles, para o degrau de 1px do hover e para o alvo de
          toque de 44px; o `-mt-1.5`/`-mb-0.5` devolve a altura que a fila
          ocupava (o `pb-1` de antes), entao nada em volta se mexe. */}
      {/* `data-lenis-prevent-horizontal`: o Lenis cancela toda roda que tenha
          algum deltaY, e o deslize de lado no trackpad morria aqui — o mesmo
          defeito do seletor de obra. */}
      <ul
        data-lenis-prevent-horizontal
        className="-mx-5 -mt-1.5 -mb-0.5 flex gap-2 overflow-x-auto px-5 py-1.5 [scrollbar-width:none] sm:-mx-8 sm:px-8 [&::-webkit-scrollbar]:hidden">
        {opcoes.map((opcao) => {
          const ativa = opcao.id === selecionado;
          return (
            <li key={opcao.id ?? "todos"}>
              <Link
                href={endereco(opcao.id)}
                // `page` e nao `true`: a opcao ativa é a secao em que se esta,
                // e é assim que o leitor de tela anuncia isso.
                aria-current={ativa ? "page" : undefined}
                // `scroll={false}`: trocar de empreendimento nao deve jogar a
                // pessoa para o topo se ela estava lendo o historico.
                scroll={false}
                // A ativa em branco cheio, a mesma peca do retrato no
                // cabecalho; as outras em vidro sobre o marinho.
                className={`toque alvo-de-toque relative block rounded-full px-4 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap ring-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  ativa
                    ? "bg-white text-tinta ring-white"
                    : "bg-white/[0.07] text-white/70 ring-white/10 hover:bg-white/[0.14] hover:text-white"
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
