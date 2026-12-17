import type { ItemDoHistorico } from "@/lib/portal/calculo";
import {
  formatarDataCurta,
  formatarMoeda,
  formatarPercentual,
} from "@/lib/portal/formato";
import { IconeInvestimento, IconeTransparencia } from "./icones";
import { Cartao } from "./ui";

/*
 * Os aportes, em forma de extrato: um cartao só, uma linha por aporte.
 *
 * A mesma lista em dois lugares: o recorte no /portal, com os ultimos aportes,
 * e a tela cheia em /portal/historico. Sem "use client" — o modulo nao tem
 * estado nem evento, entao ele acompanha quem o importa: vira cliente dentro da
 * aba, e fica no servidor na pagina.
 *
 * Em linhas, cada aporte é lido numa passada — o que, de quando, de onde,
 * quanto —, que é como se le extrato de banco desde sempre. A pastilha da
 * esquerda é a mesma dos outros cartoes do app (fundo de 4%, traco em
 * marinho), e nao mais um disco verde: a cor do dinheiro que entrou mora no
 * valor, que é onde ela diz alguma coisa.
 */
export function ListaHistorico({ itens }: { itens: ItemDoHistorico[] }) {
  if (itens.length === 0) {
    return (
      <Cartao>
        <p className="text-sm text-neutral-500">Nenhum aporte registrado ainda.</p>
      </Cartao>
    );
  }

  return (
    /* Lista ordenada para quem le por audio: a ordem é a do tempo. */
    <ol className="superficie escalonar divide-y divide-tinta/[0.05] overflow-hidden rounded-3xl md:rounded-[20px]">
      {/* A linha nao muda no hover: ela nao é link, e um fundo que acende sob
          o ponteiro promete um clique que nao leva a lugar nenhum. Quem
          responde é o unico controle dela, o do contrato. */}
      {itens.map(({ aporte, taxaAnterior }) => (
        <li
          key={aporte.id}
          className="flex items-center gap-3.5 px-4 py-4 sm:gap-4 sm:px-6"
        >
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tinta/[0.04] text-marinho ring-1 ring-inset ring-tinta/[0.06]"
          >
            <IconeInvestimento className="h-[1.125rem] w-[1.125rem]" />
          </span>

          {/* A esquerda o que e quando; a direita quanto e a que taxa. A data
              sob o nome é a leitura de extrato de banco, e assim a linha de
              baixo da esquerda pode cortar o nome da obra sem levar junto um
              numero. */}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-tinta">
              {aporte.tipo}
            </p>
            <p className="mt-0.5 truncate text-xs text-neutral-500">
              {/* `dateTime` carrega o ISO; na tela, "28 mai 2026" — o mes por
                  extenso nao deixa `05/08` em duvida entre maio e agosto. */}
              <time dateTime={aporte.data} className="tabular-nums">
                {formatarDataCurta(aporte.data)}
              </time>{" "}
              · {aporte.empreendimentoNome}
            </p>

            {/* A troca de participacao que este aporte trouxe. Em ouro claro,
                porque é a unica noticia da linha — o resto se repete em toda
                a lista. */}
            {taxaAnterior !== undefined && (
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-ouro/15 px-2 py-0.5 text-[0.6875rem] text-tinta ring-1 ring-ouro/30">
                Participação
                <span className="tabular-nums">
                  {formatarPercentual(taxaAnterior)}
                </span>
                <span aria-hidden className="text-neutral-500">
                  →
                </span>
                <span className="sr-only">passou para</span>
                <span className="font-semibold tabular-nums">
                  {formatarPercentual(aporte.taxaMensal)}
                </span>
              </p>
            )}
          </div>

          <div className="shrink-0 text-right">
            {/* `emerald-700`, e nao o `verde` da marca: em 14px o verde da
                marca fica abaixo do contraste minimo de texto pequeno, e este
                passa com folga mantendo a mesma familia. */}
            <p className="valor-sensivel text-sm font-semibold tabular-nums text-emerald-700">
              +{formatarMoeda(aporte.valor)}
            </p>
            {/* A participacao deste aporte, curta: "a.m." cabe embaixo do valor
                sem disputar largura com ele. `neutral-500`, e nao 400: em 11px
                o 400 dá 2,5:1 sobre branco, e texto pequeno pede 4,5:1. */}
            <p className="mt-0.5 text-[0.6875rem] text-neutral-500 tabular-nums">
              {formatarPercentual(aporte.taxaMensal)}{" "}
              <abbr title="ao mês" className="no-underline">
                a.m.
              </abbr>
            </p>
          </div>

          {/* O contrato, quando ha. Com o nome no `sr-only`: sem texto
              visivel, o link precisa de algum nome para quem le por audio — o
              mesmo "Ver contrato" do `title`, verbo e objeto. Redondo e com o
              alvo esticado a 44px, como os outros botoes de icone; o icone em
              `neutral-500` passa dos 3:1 que o 400 nao alcanca. */}
          {aporte.documento && (
            <a
              href={aporte.documento}
              target="_blank"
              rel="noopener noreferrer"
              title="Ver contrato"
              className="toque alvo-de-toque relative -mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-tinta/5 hover:text-marinho focus:outline-none focus-visible:ring-2 focus-visible:ring-azul"
            >
              <IconeTransparencia className="h-4.5 w-4.5" />
              <span className="sr-only">Ver contrato</span>
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}
