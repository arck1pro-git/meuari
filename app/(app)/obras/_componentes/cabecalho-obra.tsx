import type { Obra } from "@/lib/portal/dados";
import { formatarDataCurta } from "@/lib/portal/formato";
import { IconeLocal } from "../../portal/_componentes/icones";

/**
 * O topo da tela da obra: o nome, a acao da tela a direita dele — o botao de
 * documentos —, e numa linha só o que situa: em que pé esta, onde é e quando
 * mexeu pela ultima vez.
 *
 * **Texto, e nao legenda sobre a foto.** O nome morava por cima da imagem, com
 * um veu escuro para dar leitura, e disputava com ela. Como titulo da pagina
 * ele é lido antes de tudo, sem depender da foto — e a foto volta a ser so
 * foto.
 *
 * Sem rotulo em caixa alta em cima do nome e sem cor no texto: o estado é um
 * selo neutro com um ponto colorido, e é o ponto que carrega a cor. Cada peca
 * só existe se o dado existir — obra sem cidade nao ganha um "a definir".
 */

/** A cor do ponto no selo de estado: cada estagio tem a sua, e so ela muda. */
const COR_DO_ESTADO: Record<string, string> = {
  Lançamento: "bg-azul",
  "Em obras": "bg-ouro",
  "Em construção": "bg-ouro",
  Entregue: "bg-verde",
};

export function CabecalhoDaObra({
  obra,
  nivel = "pagina",
  acao,
}: {
  obra: Obra;
  /**
   * `pagina` é o `<h1>` da tela de obras; `coluna` é o `<h2>` da coluna da
   * direita do /portal, um degrau menor.
   */
  nivel?: "pagina" | "coluna";
  /** O que fica a direita do nome — o botao de documentos. */
  acao?: React.ReactNode;
}) {
  const local = [obra.cidade, obra.uf].filter(Boolean).join(" · ");
  const Titulo = nivel === "pagina" ? "h1" : "h2";

  return (
    <header className="animate-surgir">
      <div className="flex items-start justify-between gap-4">
        {/* `break-words`: a 320px o botao de documentos deixa ~110px ao nome,
            e uma palavra mais larga que isso ("Residencial", em 28px) vazava
            por baixo do botao. Agora ela quebra — so quando nao cabe sozinha
            na linha, entao nas larguras de sempre nada muda. */}
        <Titulo
          className={`min-w-0 font-semibold tracking-[-0.02em] break-words text-balance text-tinta ${
            nivel === "pagina"
              ? "text-[1.75rem] leading-[1.1] sm:text-[2rem]"
              : "text-[1.375rem] leading-[1.15]"
          }`}
        >
          {obra.nome}
        </Titulo>
        {acao && <div className="shrink-0 pt-0.5">{acao}</div>}
      </div>

      {(local || obra.status || obra.atualizadoEm) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.8125rem] text-neutral-500">
          {obra.status && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-nevoa py-1 pr-2.5 pl-2 text-xs font-medium text-tinta">
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${
                  COR_DO_ESTADO[obra.status] ?? "bg-marinho"
                }`}
              />
              {obra.status}
            </span>
          )}
          {local && (
            <span className="inline-flex items-center gap-1">
              <IconeLocal className="h-3.5 w-3.5 text-neutral-400" />
              {local}
            </span>
          )}
          {obra.atualizadoEm && (
            <span>
              Atualizado{" "}
              <time dateTime={obra.atualizadoEm} className="tabular-nums">
                {formatarDataCurta(obra.atualizadoEm)}
              </time>
            </span>
          )}
        </div>
      )}
    </header>
  );
}
