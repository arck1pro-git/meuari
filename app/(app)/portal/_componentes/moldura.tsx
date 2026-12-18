"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { flushSync } from "react-dom";
import { COOKIE_DO_TEMA, type Tema } from "@/lib/portal/tema";
import type { Notificacao } from "@/lib/portal/notificacoes";
import { BarraLateral } from "./barra-lateral";
import { Cabecalho } from "./cabecalho";
import { TopoDoDesktop } from "./desktop/topo";
import { Telemetria } from "./telemetria";

/**
 * A moldura das telas de quem entrou: o cabecalho no topo, o conteudo abaixo
 * e, no desktop, a barra lateral a esquerda.
 *
 * **Sem barra no rodape (desde 25/11/2026, por pedido).** A pilula de vidro com
 * Aportes, Simular e Obras saiu: as secoes viraram as abas do /portal, nos
 * atalhos do painel do saldo (ver `AtalhosDaCarteira`), e o Perfil abre pelo
 * cartao do usuario no cabecalho. O componente `Navegacao` ficou no
 * repositorio, sem uso.
 *
 * **No desktop, a mesa (desde 14/12/2026, por pedido).** Do `lg` em diante a
 * moldura é outra, escura, na lingua da LP do ARI: a barra lateral com as tres
 * secoes (`BarraLateral`) e o topo com o titulo (`TopoDoDesktop`) no lugar
 * do cabecalho do celular. No /portal o miolo é a mesa inteira (ver
 * `painel-do-desktop.tsx`); nas outras rotas, que sao telas claras do
 * celular, o miolo vira uma folha branca de canto redondo dentro da mesa, em
 * vez de um branco que encostaria seco na barra escura.
 *
 * Ela tambem abre com o "Pular para o conteúdo", o primeiro Tab de toda tela
 * de dentro, que leva ao `#conteudo` — o miolo, logo depois do cabecalho.
 *
 * Ela mora no layout do grupo `(app)`, entao **nao remonta** ao trocar de rota:
 * só o miolo é substituido. Por isso é cliente e le a rota com `usePathname` —
 * receber a rota como prop obrigaria o layout a ser refeito a cada navegacao,
 * que é o que se quer evitar.
 */
export function Moldura({
  nome,
  saudacao,
  notificacoes,
  tema: temaInicial,
  comDesktop,
  children,
}: {
  nome: string;
  /** Vem pronta do layout, no servidor — ver `saudacaoDoMomento`. */
  saudacao: string;
  notificacoes: Notificacao[];
  /** O tema da mesa do desktop, lido do cookie pelo layout. */
  tema: Tema;
  /** `false` num celular: a barra lateral e o topo do desktop nem montam. */
  comDesktop: boolean;
  children: React.ReactNode;
}) {
  const rota = usePathname();
  const [tema, setTema] = useState(temaInicial);

  /*
   * A troca de tema: grava o cookie (o servidor manda a proxima carga ja no
   * tema certo) e troca as cores na hora, sem ir ao servidor. A troca passa
   * por uma View Transition, que funde uma tela na outra em vez de piscar;
   * sem suporte, ou com movimento reduzido, ela é seca.
   */
  function trocarTema(novo: Tema) {
    const seguro = location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${COOKIE_DO_TEMA}=${novo}; path=/; max-age=31536000; samesite=lax${seguro}`;
    const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduzido && typeof document.startViewTransition === "function") {
      document.startViewTransition(() => flushSync(() => setTema(novo)));
    } else {
      setTema(novo);
    }
  }

  return (
    // O chao mora aqui, no involucro todo, e nao so no miolo: é a cor que
    // aparece atras do cabecalho transparente nas telas claras. Branco, por
    // pedido: os cartoes se separam dele pelo cinza bem claro, sem borda.
    //
    // `lg:pl-[6.25rem]`: o lugar da barra lateral, que é `fixed` e nao ocupa
    // fluxo — os 5,5rem dela mais a folga de 0,75rem da borda.
    //
    // `mesa-moldura` pinta o `html` de `noite` no desktop (ver o pé do
    // `globals.css`), para o escuro ir ate o pé da tela.
    <div
      data-tema={tema}
      className="mesa-moldura flex flex-1 flex-col bg-white lg:bg-m-chao lg:pl-[6.25rem]"
    >
      {/* Aqui, e nao numa pagina, pelo mesmo motivo que faz esta moldura
          existir: ela nao remonta na troca de rota, entao o efeito de dentro
          dispara uma vez por navegacao — nem duas, nem nenhuma. Nao desenha
          nada. */}
      <Telemetria />

      {/* O primeiro Tab de qualquer tela: pula o retrato e o sino e cai no
          conteudo. Escondido ate receber foco; ai aparece no canto, acima do
          cabecalho (`z-[60]` contra o `z-50` dele), com o anel de foco de
          todo controle. Nada muda para quem usa o dedo ou o mouse. */}
      <a
        href="#conteudo"
        className="sr-only rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-tinta shadow-[0_8px_24px_-8px_rgba(0,20,73,0.35)] ring-1 ring-zinc-200 focus:not-sr-only focus:fixed focus:px-4 focus:py-2.5 focus:top-3 focus:left-3 focus:z-[60] focus:outline-none focus-visible:ring-2 focus-visible:ring-azul"
      >
        Pular para o conteúdo
      </a>

      {/* Depois do "Pular", para ele continuar sendo o primeiro Tab; antes do
          cabecalho, que é a ordem em que se le a tela. */}
      {comDesktop && (
        <>
          <BarraLateral nome={nome} />
          <TopoDoDesktop
            nome={nome}
            saudacao={saudacao}
            notificacoes={notificacoes}
            tema={tema}
            aoTrocarTema={trocarTema}
          />
        </>
      )}

      {/* O cabecalho vale para todas as telas de dentro, inclusive o simulador
          — que ja foi tela cheia sem ele. Trocar de secao nao deve trocar a
          moldura. */}
      {/* Transparente em todas as telas; o que muda é a cor do texto, pela
          rota. O /portal abre com o painel escuro do saldo subindo ate o
          topo, e o /simulador é escuro inteiro: nos dois o cabecalho corre em
          branco. Nas outras — inclusive `/portal/historico` e
          `/portal/sugestoes`, que sao claras — ele corre em `tinta` sobre o
          branco. */}
      <Cabecalho
        nome={nome}
        saudacao={saudacao}
        notificacoes={notificacoes}
        tom={rota === "/portal" || rota === "/simulador" ? "escuro" : "claro"}
      />

      {/* O recuo da barra lateral fica no involucro, acima: o cabecalho e o
          conteudo andam juntos para a direita.

          O chao mora aqui, e nao em cada pagina: pintado pelo `<main>`, ele
          tinha a largura do conteudo, e as telas de coluna centrada viravam
          uma faixa no meio da pagina. Aqui ele vai de borda a borda, igual em
          todas.

          **Branco** — pintado no involucro acima. Quem separa cada cartao
          dele é o cinza bem claro da `superficie`, sem borda (ver
          `globals.css`).

          `id="conteudo"` é o alvo do "Pular para o conteúdo"; o
          `tabIndex={-1}` deixa o foco pousar aqui ao pular, sem fazer desta
          caixa uma parada do Tab — e por nao ser controle, ela nao desenha
          anel. */}
      <div
        id="conteudo"
        tabIndex={-1}
        className={`flex flex-1 flex-col focus:outline-none ${
          rota === "/portal"
            ? ""
            : "lg:mx-8 lg:mb-8 lg:overflow-clip lg:rounded-[20px] lg:border lg:border-m-tinta/[0.08] lg:bg-white"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
