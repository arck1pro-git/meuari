"use client";

import { useSyncExternalStore } from "react";
import { DIA_DO_CREDITO } from "@/lib/portal/recebimentos";
import { IconeSino } from "./icones";
import { PastilhaDeIcone } from "./ui";
import { usePush } from "./usar-push";

/**
 * O convite para ligar as notificacoes, flutuando no topo do portal.
 *
 * Ele **nao ocupa lugar no fluxo**. Antes era o primeiro filho do `<main>`, e
 * por isso empurrava para baixo tudo o que vinha depois: quem abria o app via o
 * saldo — a razao de entrar — deslocado por um convite. Agora ele paira sobre o
 * conteudo, e a tela por baixo fica exatamente onde estaria sem ele.
 *
 * Aparece uma vez, para quem ainda nao decidiu. Quem ja ligou, quem recusou no
 * navegador e quem esta num aparelho sem suporte nunca veem — e quem dispensa
 * nao ve de novo.
 *
 * O pedido de permissao nasce do toque no botao, e nao da carga da pagina. O
 * navegador exige isso, e a pessoa merece: a caixa do sistema aparece depois de
 * alguem ler o que ela faz.
 */
/*
 * A chave guarda o nome antigo do app de proposito.
 *
 * Renomear para `amaan-invest:` faria o navegador de quem ja dispensou nao achar
 * mais a marca, e o cartao voltaria a aparecer para essas pessoas — um recado
 * que elas ja recusaram uma vez. O texto da chave nao aparece em lugar nenhum
 * da tela; trocar so por causa da marca custaria mais do que corrige.
 */
const DISPENSADO = "meu-ari:push-dispensado";

/*
 * O `localStorage` é um sistema externo ao React, e é assim que se le um:
 * `useSyncExternalStore`, com um retorno proprio para o servidor.
 *
 * O jeito obvio — `useState` mais um efeito que le no primeiro render — é o que
 * o lint do React barra, e com razao: ele custa um render a mais em toda visita,
 * so para descobrir algo que raramente muda.
 *
 * No servidor a resposta é sempre "dispensado", entao o HTML nunca traz o
 * cartao. Ele aparece depois, no cliente, se for o caso — o contrario faria o
 * cartao piscar e sumir em quem ja decidiu.
 */
const ouvintes = new Set<() => void>();

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => void ouvintes.delete(ouvinte);
}

function lerDispensado() {
  return localStorage.getItem(DISPENSADO) === "1";
}

export function CartaoDeNotificacoes() {
  const { estado, ativar } = usePush();
  const dispensado = useSyncExternalStore(assinar, lerDispensado, () => true);

  function dispensar() {
    localStorage.setItem(DISPENSADO, "1");
    for (const ouvinte of ouvintes) ouvinte();
  }

  // `verificando` tambem some: o cartao aparece quando ha certeza de que ha o
  // que oferecer, e nao pisca antes disso.
  if (dispensado || (estado !== "desligado" && estado !== "ligando"))
    return null;

  return (
    /*
     * `fixed` — logo abaixo do cabecalho, de borda a borda no celular e numa
     * caixa estreita a direita no desktop.
     *
     * O deslocamento do topo sai da altura do cabecalho, que o proprio
     * componente dele fixa em 64px (`h-16`), em todos os tamanhos. Mais 12px
     * de respiro. É literal, e nao uma variavel de CSS, porque ha um
     * consumidor so — uma variavel lida num lugar unico seria a mesma
     * manutencao com um salto de arquivo no meio.
     *
     * No desktop o cartao ficava em `top-6`, do tempo em que o cabecalho
     * sumia no `md`. Ele nao some mais, e o cartao passava por cima dele.
     *
     * `z-40` acompanha o rodape e a coluna, ficando acima do conteudo. Nao sobe
     * mais que isso porque o cabecalho é `z-50`, e é dele o painel que desce do
     * sino — um convite para ligar avisos nao pode cobrir a caixa de avisos.
     */
    /*
     * `role="region"`: o `aria-label` numa `div` sem papel nao é lido por
     * ninguem — o ARIA nao deixa dar nome a uma caixa generica. Como regiao,
     * o convite entra na lista de marcos do leitor de tela com esse nome.
     */
    <div
      role="region"
      aria-label="Ativar notificações"
      className="sombra-cartao fixed inset-x-4 top-[4.75rem] z-40 flex animate-surgir items-start gap-4 rounded-2xl border border-tinta/[0.08] bg-white p-4 sm:inset-x-8 sm:p-5 md:inset-x-auto md:right-8 md:w-[26rem]"
    >
      <PastilhaDeIcone>
        <IconeSino />
      </PastilhaDeIcone>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-tinta">Ative os avisos</p>
        {/* O dia sai da constante do credito, e nao de um 17 escrito aqui: se
            o contrato mudar o dia, o convite muda junto. */}
        <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">
          Avisamos quando o crédito do dia {DIA_DO_CREDITO} cair e quando houver
          novidade nas suas obras.
        </p>

        {/* O par de botoes do investidor, redondo e com o `toque`. Os dois tem
            28px de altura, e o `alvo-de-toque` estica o toque a 44px. */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={ativar}
            disabled={estado === "ligando"}
            className="toque alvo-de-toque relative rounded-full bg-marinho px-3 py-1.5 text-xs font-semibold text-white hover:bg-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {estado === "ligando" ? "Ativando…" : "Ativar notificações"}
          </button>

          <button
            type="button"
            onClick={dispensar}
            className="toque alvo-de-toque relative rounded-full px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-tinta/5 hover:text-tinta focus:outline-none focus-visible:ring-2 focus-visible:ring-azul"
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
