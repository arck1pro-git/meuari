import type { Arquivo } from "@/lib/portal/dados";
import { formatarData } from "@/lib/portal/formato";
import {
  IconeBaixar,
  IconeTransparencia,
} from "../../portal/_componentes/icones";

/**
 * A lista dos papeis do empreendimento — o miolo da folha que o botao
 * "Documentos" abre (ver `BotaoDocumentos`).
 *
 * Sem cartao proprio: a folha ja é a superficie branca, e cartao dentro de
 * cartao é caixa dentro de caixa. Cada linha é um link de download que passa
 * por `/arquivo/...`: a rota confere a posse de novo, registra quem abriu e
 * so entao assina a URL. O "Baixar" é neutro — `tinta`, sem cor —, e a linha
 * inteira é o alvo.
 */
export function ListaDeDocumentos({ documentos }: { documentos: Arquivo[] }) {
  if (documentos.length === 0) {
    return (
      <p className="px-6 py-8 text-center text-sm text-neutral-500">
        Nenhum documento publicado.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-zinc-100">
      {documentos.map((arquivo) => (
        <li key={arquivo.id}>
          {/* O foco ganha o anel azul por dentro da linha: so o fundo `nevoa`
              mudava, e ele mal se distingue do branco. A linha nao sobe no
              hover — é linha de lista, e nao cartao —; so o fundo responde,
              em 150ms na entrada e 120ms na saida. */}
          <a
            href={arquivo.url}
            download
            className="group flex items-center gap-3.5 px-5 py-3.5 transition-[background-color] duration-120 ease-ui hover:bg-nevoa hover:duration-150 focus:outline-none focus-visible:bg-nevoa focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-inset active:bg-zinc-100 active:duration-90 sm:px-6"
          >
            {/* A pastilha diz "arquivo" antes da leitura do nome, e da a
                linha uma ancora visual no comeco. */}
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-neutral-500"
            >
              <IconeTransparencia className="h-[1.125rem] w-[1.125rem]" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-tinta">
                {arquivo.nome}
              </span>
              <span className="mt-0.5 block text-[0.6875rem] text-neutral-500 tabular-nums">
                {formatarData(arquivo.data)}
              </span>
            </span>

            {/* A seta desce 3px no hover, a distancia de seta da casa; com
                movimento reduzido fica parada. */}
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-nevoa text-tinta transition-[background-color] duration-120 ease-ui group-hover:bg-white group-hover:duration-150">
              <IconeBaixar className="h-4 w-4 transition-[translate] duration-120 ease-ui group-hover:duration-150 motion-safe:group-hover:translate-y-[3px]" />
              <span className="sr-only">Baixar</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
