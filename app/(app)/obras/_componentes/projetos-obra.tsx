"use client";

import { useState } from "react";
import type { Etapa } from "@/lib/portal/dados";
import { formatarDataCurta } from "@/lib/portal/formato";
import {
  IconeBaixar,
  IconeChevronBaixo,
  IconeConfere,
} from "../../portal/_componentes/icones";

/**
 * Os projetos da obra, numa lista só com um filtro em cima: todos, os que
 * estao em analise e os que ja foram aprovados.
 *
 * **Uma lista, e nao dois quadros.** Os quadros lado a lado obrigavam a
 * escolher o que ver primeiro, e no celular o segundo ficava la embaixo. Com
 * o filtro a lista é uma só, e a pessoa recorta o que quer num toque — o
 * padrao é "todos", com os em analise primeiro, porque sao a noticia.
 *
 * **Cada linha abre.** O nome, o percentual e a barra ficam a vista; o que é
 * detalhe — a observacao de quem acompanha, a data da aprovacao, o papel que
 * comprova — vive dentro da linha, num `<details>` nativo: abre com um toque,
 * fecha com outro, funciona sem JavaScript e o leitor de tela entende.
 * Linha sem detalhe nenhum nao abre, e nao finge que abre.
 *
 * **A barra é segmentada.** Doze gomos, e nao um traco continuo: o andamento
 * de um projeto é lido em degraus — "mais da metade", "quase la" —, e os gomos
 * acendem um a um quando a lista entra. É o desenho de instrumento que o
 * resto do app usa.
 *
 * **Um sinal por linha.** Nao ha disco, ponto ou icone ao lado do nome: o que
 * diz o estado é o percentual com a barra (no que corre) ou o confere (no que
 * fechou). Sem rotulo em caixa alta e sem cor no texto: a cor esta nos gomos
 * e no confere; numero e nome correm em `tinta`.
 */

/** Um projeto so sai de "em aprovacao" quando fecha os 100%. */
const CONCLUIDO = 100;

/** Quantos gomos tem a barra de cada projeto. */
const GOMOS = 12;

type Filtro = "todos" | "analise" | "aprovados";

const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "todos", rotulo: "Todos" },
  { id: "analise", rotulo: "Em aprovação" },
  { id: "aprovados", rotulo: "Aprovados" },
];

export function ProjetosDaObra({
  etapas,
  duasColunas = false,
  semTitulo = false,
  className = "",
}: {
  etapas: Etapa[];
  /**
   * `true` quando o cartao ocupa a largura inteira do desktop: as linhas se
   * distribuem em duas colunas a partir do `lg`, em vez de uma lista comprida
   * e estreita de um lado so.
   */
  duasColunas?: boolean;
  /**
   * `true` na aba Etapas, onde o titulo da pagina ja diz o que é a lista: o
   * cartao abre direto no filtro, e o `<h2>` fica so para o leitor de tela.
   */
  semTitulo?: boolean;
  className?: string;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const emAnalise = etapas.filter((e) => e.percentual < CONCLUIDO);
  const aprovados = etapas.filter((e) => e.percentual >= CONCLUIDO);

  const contagem: Record<Filtro, number> = {
    todos: etapas.length,
    analise: emAnalise.length,
    aprovados: aprovados.length,
  };

  // Em "todos", os em analise vem primeiro: sao os que mudam.
  const visiveis =
    filtro === "analise"
      ? emAnalise
      : filtro === "aprovados"
        ? aprovados
        : [...emAnalise, ...aprovados];

  return (
    <section
      id="projetos"
      aria-labelledby="projetos-da-obra"
      // `scroll-mt`: o bloco do andamento aponta para ca (`#projetos`), e a
      // rolagem nativa para o cartao logo abaixo do cabecalho.
      className={`superficie scroll-mt-24 overflow-hidden rounded-3xl md:rounded-[20px] ${className}`}
    >
      <header className="flex flex-col gap-4 px-5 pt-5 pb-4 sm:px-6">
        {/* So o titulo: o que ha para ver é o proprio filtro logo abaixo, com
            a contagem de cada recorte. Uma frase explicando "o que esta em
            analise e o que ja foi aprovado" repetiria os tres botoes. */}
        <h2
          id="projetos-da-obra"
          className={
            semTitulo
              ? "sr-only"
              : "text-[0.9375rem] font-semibold tracking-tight text-tinta"
          }
        >
          Projetos
        </h2>

        {/* O filtro é um controle segmentado: uma trilha só, com o escolhido
            em `tinta`. Sempre abaixo do titulo — ao lado dele, numa coluna
            estreita, a trilha era cortada — e rolando na horizontal quando
            nao cabe.

            Cada botao desenha 32px e estende o alvo 6px para cima e para
            baixo com o `alvo-de-toque`, ate 44px. A faixa que rola recorta
            o que passa dela, entao ela ganha `py-1` para caber o alvo
            inteiro, e `-my-1` para a tela nao descer nada. */}
        {etapas.length > 0 && (
          <div
            role="group"
            aria-label="Filtrar projetos"
            // Deslize de lado é do navegador, e nao do Lenis (ver o carrossel).
            data-lenis-prevent-horizontal
            className="-mx-5 -my-1 flex overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
          >
            {/* Trilha branca sobre o cartao nevoa, sem borda: o tom separa. */}
            <div className="flex shrink-0 gap-1 rounded-full bg-white p-1">
              {FILTROS.map((opcao) => {
                const ligado = opcao.id === filtro;
                return (
                  <button
                    key={opcao.id}
                    type="button"
                    aria-pressed={ligado}
                    onClick={() => setFiltro(opcao.id)}
                    className={`toque alvo-de-toque relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2 ${
                      ligado
                        ? "bg-tinta text-white"
                        : "text-neutral-600 hover:bg-zinc-100 hover:text-tinta"
                    }`}
                  >
                    {opcao.rotulo}
                    {/* `neutral-600` sobre o `zinc-100`: o `500` ficava em
                        4,3:1, abaixo do minimo para texto deste tamanho. */}
                    <span
                      className={`rounded-full px-1.5 text-[0.6875rem] tabular-nums ${
                        ligado
                          ? "bg-white/15"
                          : "bg-zinc-100 text-neutral-600"
                      }`}
                    >
                      {contagem[opcao.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {etapas.length === 0 ? (
        <p className="border-t border-zinc-100 px-5 py-8 text-sm text-neutral-500 sm:px-6">
          O andamento dos projetos ainda não foi publicado.
        </p>
      ) : visiveis.length === 0 ? (
        <p className="border-t border-zinc-100 px-5 py-8 text-sm text-neutral-500 sm:px-6">
          {filtro === "analise"
            ? "Nada em análise agora."
            : "Nenhum projeto aprovado ainda."}
        </p>
      ) : (
        /* Em duas colunas, cada linha carrega a propria borda de baixo, e as
           da esquerda ganham uma a direita: o `divide-y` so sabe empilhar. */
        <ul
          className={`border-t border-zinc-100 ${
            duasColunas
              ? "grid lg:grid-cols-2 lg:[&>li:nth-child(odd)]:border-r"
              : ""
          }`}
        >
          {visiveis.map((etapa) => (
            <Linha key={etapa.id} etapa={etapa} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** A barra em gomos. Acende da esquerda para a direita quando entra. */
function BarraSegmentada({
  percentual,
  fechou,
}: {
  percentual: number;
  fechou: boolean;
}) {
  const cheios = Math.round((percentual / 100) * GOMOS);
  return (
    <div aria-hidden className="flex gap-[3px]">
      {Array.from({ length: GOMOS }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full ${
            i < cheios
              ? `animate-aparecer ${fechou ? "bg-verde" : "bg-azul"}`
              : "bg-zinc-200"
          }`}
          style={i < cheios ? { animationDelay: `${i * 45}ms` } : undefined}
        />
      ))}
    </div>
  );
}

function Linha({ etapa }: { etapa: Etapa }) {
  const fechou = etapa.percentual >= CONCLUIDO;
  const temDetalhe = Boolean(
    etapa.observacao || etapa.documento || (fechou && etapa.concluidaEm),
  );

  const resumo = (
    <div className="flex items-center gap-3.5">
      {/* Um sinal so por linha. No que corre, o percentual e a barra em
          gomos dizem a mesma coisa de dois jeitos — numero e desenho — e é
          so isso. No que fechou, o numero da lugar ao confere: "100%" e a
          barra cheia ja diziam o mesmo, e o confere diz "aprovado". */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-sm font-medium text-tinta">
            {etapa.nome}
          </p>
          {fechou ? (
            /* `role="img"`: `aria-label` num `span` sem papel nao é lido por
               leitor nenhum, e o confere ficava mudo — o "aprovado" so
               existia para quem ve o verde. */
            <span
              role="img"
              aria-label="Aprovado"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
            >
              <IconeConfere className="h-3.5 w-3.5" />
            </span>
          ) : (
            <p className="shrink-0 text-sm font-semibold tabular-nums text-tinta">
              {etapa.percentual.toFixed(0)}%
            </p>
          )}
        </div>
        <div className="mt-2.5">
          <BarraSegmentada percentual={etapa.percentual} fechou={fechou} />
        </div>
      </div>

      {/* O chevron é o unico sinal de que a linha abre, entao precisa de 3:1
          como peca grafica: `neutral-500`, e nao o `400` de 2,5:1. Gira em
          150ms, na curva do toque. */}
      {temDetalhe && (
        <IconeChevronBaixo className="h-4 w-4 shrink-0 text-neutral-500 transition-[rotate] duration-150 ease-ui group-open:rotate-180" />
      )}
    </div>
  );

  if (!temDetalhe) {
    return (
      <li className="border-b border-zinc-100 px-5 py-4 sm:px-6">{resumo}</li>
    );
  }

  return (
    <li className="border-b border-zinc-100">
      <details className="group">
        {/* O foco ganha o anel azul por dentro da linha. So o fundo `nevoa`
            mudava, e a diferenca dele para o branco nao se ve: quem andava
            pela tecla Tab perdia de vista em que linha estava. */}
        <summary className="cursor-pointer list-none px-5 py-4 transition-[background-color] duration-120 ease-ui hover:bg-nevoa-funda hover:duration-150 focus:outline-none focus-visible:bg-nevoa-funda focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-inset active:bg-zinc-200 active:duration-90 sm:px-6 [&::-webkit-details-marker]:hidden">
          {resumo}
        </summary>

        {/* O detalhe entra alinhado com o nome, no `abrir` (200ms) — o
            tempo de um painel que abre. Os 600ms do `aparecer` de bloco
            pareciam demora numa linha que se abre com o dedo. */}
        <div className="animate-abrir px-5 pb-4 sm:px-6">
          {fechou && etapa.concluidaEm && (
            <p className="text-[0.8125rem] text-neutral-500">
              Aprovado em{" "}
              <time dateTime={etapa.concluidaEm} className="tabular-nums">
                {formatarDataCurta(etapa.concluidaEm)}
              </time>
            </p>
          )}
          {etapa.observacao && (
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-neutral-600">
              {etapa.observacao}
            </p>
          )}
          {/*
           * O papel que comprova a etapa — laudo, ART, medicao. `<a>`, e nao
           * `<button>`: o destino é um endereco. Ele leva a
           * `/arquivo/etapa/{id}`, que confere a posse de novo no servidor,
           * registra quem abriu e so entao assina.
           *
           * A pastilha desenha 28px; o `alvo-de-toque` estende o alvo 8px
           * para cima e para baixo, ate 44px, dentro do respiro que ja ha em
           * volta.
           */}
          {etapa.documento && (
            <a
              href={etapa.documento}
              download
              className="toque alvo-de-toque relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-tinta hover:bg-nevoa-funda focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
            >
              <IconeBaixar className="h-3.5 w-3.5" />
              Baixar documento
            </a>
          )}
        </div>
      </details>
    </li>
  );
}
