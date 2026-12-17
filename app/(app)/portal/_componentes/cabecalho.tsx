"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Notificacao } from "@/lib/portal/notificacoes";
import {
  abrirAba,
  cliqueSimples,
  enderecoDaAba,
  ID_DO_CARTAO_DO_USUARIO,
  lerAba,
} from "./abas";
import { ID_DO_PAINEL } from "./ids";
import { Sino } from "./sino";

/** Sobre que chao o cabecalho esta. Decide a cor do texto, nunca o fundo. */
export type TomDoCabecalho = "escuro" | "claro";

/** O que ha atras da faixa neste instante da rolagem. */
type Chao = "transparente" | "escuro" | "claro";

/*
 * O cabecalho de todas as telas de dentro: quem entrou, numa linha só, e o
 * sino.
 *
 * **Retrato e saudacao juntos, a esquerda.** "Boa tarde," pequeno em cima e o
 * primeiro nome forte embaixo, colados num retrato cheio — o arranjo que todo
 * app de banco ensinou.
 *
 * **Sem fundo, no repouso.** No topo da tela a faixa é transparente: o que
 * aparece atras dela é a propria tela. No /portal é o painel escuro do saldo,
 * que sobe ate o topo e a engole — os dois viram uma peca só, sem emenda; no
 * /simulador é o fundo preto da tela inteira. Nas outras telas é o branco do
 * chao. Por isso ela recebe o `tom`: sobre o escuro o texto corre em branco,
 * sobre o claro corre em `tinta`. Quem decide é a `Moldura`, pela rota.
 *
 * **Sem fundo, tambem ao rolar.** `sticky`, a faixa segue fixa no topo
 * enquanto o conteudo passa por baixo, e nunca ganha fundo — por pedido: o
 * vidro desfocado que ela tinha ao rolar saiu. O que muda com a rolagem é o
 * conteudo da faixa: a saudacao e o nome somem, e ficam só o retrato e o sino,
 * dois botoes soltos sobre a tela. A cor deles acompanha o que esta atras —
 * branca sobre o painel do saldo e no simulador, `tinta` sobre o branco —, e
 * isso é lido da rolagem, nao de um sentinela no DOM: a faixa escura é achada
 * pelo id a cada rolagem, e por isso o truque sobrevive a troca de rota e ao
 * esqueleto de carregamento, que leva o mesmo id.
 *
 * Cliente por causa disso — a saudacao, mesmo assim, chega pronta do layout
 * (ver `saudacaoDoMomento`): a hora da chegada é a do servidor.
 *
 * **Só abaixo do `lg` (desde 14/12/2026, por pedido).** O desktop é outro
 * desenho, e o topo dele é o `TopoDoDesktop`, na `Moldura`.
 */
export function Cabecalho({
  nome,
  saudacao,
  notificacoes,
  tom,
}: {
  nome: string;
  /** "Bom dia", "Boa tarde" ou "Boa noite" — calculada no servidor. */
  saudacao: string;
  notificacoes: Notificacao[];
  tom: TomDoCabecalho;
}) {
  const [chao, setChao] = useState<Chao>("transparente");

  /*
   * O cartao do usuario abre o Perfil — a aba do /portal que nao tem atalho no
   * painel. No /portal ele abre no lugar, como os atalhos, mantendo o filtro;
   * nas outras telas é um link para o /portal ja com o Perfil aberto.
   */
  const rota = usePathname();
  const params = useSearchParams();
  const noPortal = rota === "/portal";
  const perfilAberto = noPortal && lerAba(params.get("aba")) === "perfil";
  const enderecoDoPerfil = noPortal
    ? enderecoDaAba(params, "perfil")
    : "/portal?aba=perfil";

  useEffect(() => {
    function medir() {
      if (window.scrollY <= 4) {
        setChao("transparente");
        return;
      }
      // Em tela clara o chao é claro. Em tela de tom escuro, depende do que
      // ha atras: no /portal é escuro enquanto o pé do painel do saldo ainda
      // nao passou da faixa (64px), e claro dali em diante; numa tela escura
      // inteira, sem painel — o simulador —, é escuro sempre.
      if (tom === "claro") {
        setChao("claro");
        return;
      }
      const painel = document.getElementById(ID_DO_PAINEL);
      setChao(
        !painel || painel.getBoundingClientRect().bottom > 64
          ? "escuro"
          : "claro",
      );
    }

    medir();
    window.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      window.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
    };
  }, [tom]);

  // O texto é branco só enquanto ha escuro atras — no repouso do /portal, e no
  // simulador inteiro. Passado o painel do saldo, e nas telas claras, é `tinta`.
  const escuro = tom === "escuro" && chao !== "claro";

  const primeiroNome = nome.split(" ")[0];
  // `Array.from` e nao `[0]`: acento e emoji podem ocupar duas unidades, e o
  // corte no meio de um par sairia como caractere quebrado.
  const inicial = (Array.from(primeiroNome)[0] ?? "?").toUpperCase();

  return (
    // `sticky` e nao `fixed`: assim o header continua ocupando altura no fluxo
    // e o conteudo abaixo nao precisa de padding de compensacao — so o painel
    // do /portal sobe por baixo dele, de proposito (ver `PainelDaCarteira`).
    //
    // `lg:hidden`: no desktop o topo é o `TopoDoDesktop`, na `Moldura`.
    <header
      className={`sticky top-0 z-50 animate-surgir bg-transparent transition-colors duration-300 lg:hidden ${
        escuro ? "text-white" : "text-tinta"
      }`}
    >
      {/*
       * Altura fixa de 64px, e nao `py`: o cartao de notificacoes aparece logo
       * abaixo desta faixa e conta com este numero, e o painel do saldo tambem
       * — é o `pt` que ele devolve ao subir por baixo. Ver
       * `CartaoDeNotificacoes` e `PainelDaCarteira`.
       *
       * O mesmo `px` do conteudo: o retrato e o sino se alinham com as bordas
       * dos cartoes logo abaixo.
       */}
      <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-8">
        {/*
         * Retrato e nome sao um alvo só — o cartao do usuario —, que abre o
         * Perfil, onde mora a saida. O nome acessivel é o que esta escrito; o
         * retrato é `aria-hidden` porque a letra seria repeticao para quem
         * ouve.
         *
         * Sobe ao topo ao abrir: o Perfil aparece abaixo do painel do saldo, e
         * o cabecalho, fixo, pode estar sendo tocado do meio da pagina.
         *
         * `toque`, o gesto de todo botao: sobe 1px no hover, afunda no press.
         */}
        <Link
          id={ID_DO_CARTAO_DO_USUARIO}
          href={enderecoDoPerfil}
          aria-current={perfilAberto ? "true" : undefined}
          onClick={(evento) => {
            if (!noPortal || !cliqueSimples(evento)) return;
            evento.preventDefault();
            abrirAba("perfil", { topo: true });
          }}
          className={`toque group -my-1 -ml-1 flex min-w-0 items-center gap-3 rounded-full py-1 pr-3 pl-1 focus:outline-none focus-visible:ring-2 ${
            escuro
              ? "hover:bg-white/[0.06] focus-visible:ring-white/70"
              : "hover:bg-tinta/[0.04] focus-visible:ring-azul"
          }`}
        >
          {/* O retrato: um disco cheio com um anel fino em volta. Sobre o
              escuro é branco — a peca de maior contraste da linha —, sobre o
              claro é `tinta`. */}
          <span
            aria-hidden
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[0.9375rem] font-semibold ring-1 transition-colors duration-300 ${
              escuro
                ? "bg-white text-tinta ring-white/30"
                : "bg-tinta text-white ring-tinta/10"
            }`}
          >
            {inicial}
          </span>
          {/* A saudacao some assim que a pagina rola: sem fundo na faixa,
              texto solto por cima do conteudo seria texto sobre texto. O
              retrato fica, e é ele o botao do perfil. */}
          <span
            className={`min-w-0 leading-tight transition-opacity duration-300 ${
              chao === "transparente" ? "opacity-100" : "opacity-0"
            }`}
          >
            <span
              className={`block text-[0.6875rem] font-medium tracking-wide transition-colors duration-300 ${
                escuro ? "text-white/55" : "text-neutral-500"
              }`}
            >
              {saudacao},
            </span>
            <span className="block truncate text-[0.9375rem] font-semibold tracking-tight">
              {primeiroNome}
            </span>
          </span>
        </Link>

        <Sino notificacoes={notificacoes} tom={escuro ? "escuro" : "claro"} />
      </div>
    </header>
  );
}
