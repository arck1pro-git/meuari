import type { Obra } from "@/lib/portal/dados";
import { formatarDataCurta } from "@/lib/portal/formato";
import { etapasConcluidas, mediaDasEtapas } from "@/app/(app)/obras/_componentes/andamento";
import { IconeBaixar, IconeConfere, IconeLocal, IconeTransparencia } from "../icones";
import { FiltroDaMesa } from "./filtro";
import { GaleriaDaMesa } from "./galeria-da-mesa";
import { Painel } from "./ui";

/**
 * A secao Obra da mesa (desde 14/12/2026, por pedido): a obra inteira numa
 * tela, sem nada da do celular.
 *
 * - No alto, o nome da obra, onde fica e em que pé esta, com o seletor.
 * - Depois, as fotos grandes a esquerda e o andamento da incorporacao a
 *   direita. **Sem fotos, nao ha caixa vazia**: o lugar delas vai para a
 *   descricao. Com fotos, a descricao desce para um painel proprio.
 * - **Sem datas de inicio e de entrega, e sem cronograma** (pedido de
 *   14/12/2026): o investidor nao ve previsao de prazo.
 * - Embaixo, as etapas uma por uma e os documentos.
 *
 * A obra é a do recorte (`?e=`) ou a primeira; o seletor no alto troca o
 * recorte da carteira inteira, como o filtro da Visao geral.
 */
export function ObraDaMesa({
  obra,
  empreendimentos,
}: {
  obra: Obra | null;
  empreendimentos: { id: string; nome: string }[];
}) {
  if (!obra) {
    return (
      <Painel>
        <p className="py-6 text-sm text-m-texto-2">
          Você ainda não tem aporte em nenhum empreendimento.
        </p>
      </Painel>
    );
  }

  const media = mediaDasEtapas(obra.etapas);
  const concluidas = etapasConcluidas(obra.etapas);
  const local = [obra.cidade, obra.uf].filter(Boolean).join(" · ");
  const temFotos = obra.imagens.length > 0;

  return (
    <div className="space-y-5">
      {/* O nome da obra, onde fica e em que pé esta; o seletor a direita. */}
      <header className="flex items-end justify-between gap-6 pt-1">
        <div className="min-w-0">
          <h2 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.025em] text-balance text-m-texto">
            {obra.nome}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8125rem] text-m-texto-2">
            {obra.status && (
              <span className="inline-flex items-center gap-2 rounded-full bg-m-tinta/[0.06] px-2.5 py-1">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-m-ouro" />
                {obra.status}
              </span>
            )}
            {local && (
              <span className="inline-flex items-center gap-1.5">
                <IconeLocal className="h-3.5 w-3.5 text-m-texto-3" />
                {local}
              </span>
            )}
            {obra.atualizadoEm && (
              <span className="text-m-texto-3">
                Atualizada em {formatarDataCurta(obra.atualizadoEm)}
              </span>
            )}
          </div>
        </div>
        {empreendimentos.length > 1 && (
          <FiltroDaMesa empreendimentos={empreendimentos} selecionado={obra.id} semTodos />
        )}
      </header>

      <div className="grid grid-cols-12 gap-5">
        {/* Com fotos, a galeria é a peca grande. Sem fotos, nao ha caixa vazia
            no lugar dela: o espaco vai para a descricao da obra. */}
        <div className="col-span-8">
          {temFotos ? (
            <GaleriaDaMesa obraId={obra.id} nome={obra.nome} fotos={obra.imagens} />
          ) : (
            <Painel titulo="Sobre a obra" className="h-full">
              {obra.descricao ? (
                <p className="max-w-[62ch] text-sm leading-relaxed whitespace-pre-line text-m-texto-2">
                  {obra.descricao}
                </p>
              ) : (
                <p className="py-4 text-sm text-m-texto-2">
                  A descrição e as fotos desta obra aparecem aqui quando forem publicadas.
                </p>
              )}
            </Painel>
          )}
        </div>

        <section aria-labelledby="mesa-obra-andamento" className="painel-mesa col-span-4 p-6">
          <h3
            id="mesa-obra-andamento"
            className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto"
          >
            Andamento da incorporação
          </h3>
          {media === null ? (
            <p className="mt-3 text-sm text-m-texto-3">Ainda não publicado.</p>
          ) : (
            <>
              <p className="mt-4 text-[3.25rem] leading-none font-extralight tracking-[-0.04em] text-m-texto">
                {Math.round(media)}%
              </p>
              <p className="mt-2 text-[0.8125rem] text-m-texto-3">
                {concluidas} de {obra.etapas.length}{" "}
                {obra.etapas.length === 1 ? "etapa aprovada" : "etapas aprovadas"}
              </p>
              <div aria-hidden className="mt-4 flex gap-1">
                {obra.etapas.map((etapa) => (
                  <span
                    key={etapa.id}
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-m-tinta/[0.08]"
                  >
                    <span
                      className="block h-full rounded-full bg-m-ouro"
                      style={{ width: `${etapa.percentual}%` }}
                    />
                  </span>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Com fotos, a descricao vem embaixo da galeria. */}
      {temFotos && obra.descricao && (
        <Painel titulo="Sobre a obra">
          <p className="max-w-[72ch] text-sm leading-relaxed whitespace-pre-line text-m-texto-2">
            {obra.descricao}
          </p>
        </Painel>
      )}

      <div className="grid grid-cols-12 items-start gap-5">
        <Painel
          titulo="Etapas"
          className="col-span-7"
          acao={
            obra.etapas.length > 0 ? (
              <p className="text-[0.8125rem] text-m-texto-2">
                {concluidas} de {obra.etapas.length} aprovadas
              </p>
            ) : null
          }
        >
          {obra.etapas.length === 0 ? (
            <p className="py-4 text-sm text-m-texto-2">
              O andamento dos projetos ainda não foi publicado.
            </p>
          ) : (
            <ol className="-my-4">
              {obra.etapas.map((etapa) => {
                const aprovada = etapa.percentual >= 100;
                return (
                  <li
                    key={etapa.id}
                    className="border-b border-m-tinta/[0.05] py-4 last:border-0"
                  >
                    <div className="flex items-center gap-4">
                      <span
                        aria-hidden
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          aprovada
                            ? "bg-m-ganho/[0.12] text-m-ganho"
                            : "bg-m-tinta/[0.05] text-m-texto-3"
                        }`}
                      >
                        {aprovada ? (
                          <IconeConfere className="h-3.5 w-3.5" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-m-ouro" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-4">
                          <p className="truncate text-sm font-medium text-m-texto">
                            {etapa.nome}
                          </p>
                          <p className="shrink-0 text-sm text-m-texto">
                            {Math.round(etapa.percentual)}%
                          </p>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-m-tinta/[0.07]">
                          <div
                            className={`h-full rounded-full ${aprovada ? "bg-m-ganho/80" : "bg-m-ouro"}`}
                            style={{ width: `${etapa.percentual}%` }}
                          />
                        </div>
                        <p className="mt-2 text-[0.75rem] text-m-texto-3">
                          {aprovada
                            ? etapa.concluidaEm
                              ? `Aprovada em ${formatarDataCurta(etapa.concluidaEm)}`
                              : "Aprovada"
                            : "Em andamento"}
                          {etapa.observacao && (
                            <span className="text-m-texto-2"> · {etapa.observacao}</span>
                          )}
                        </p>
                      </div>
                      {etapa.documento && (
                        <a
                          href={etapa.documento}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Ver documento da etapa"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-m-texto-2 transition-colors duration-150 hover:bg-m-tinta/[0.07] hover:text-m-texto"
                        >
                          <IconeTransparencia className="h-4 w-4" />
                          <span className="sr-only">Documento de {etapa.nome}</span>
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Painel>

        <Painel
          titulo="Documentos"
          className="col-span-5"
          acao={
            obra.documentos.length > 0 ? (
              <p className="text-[0.8125rem] text-m-texto-2">{obra.documentos.length}</p>
            ) : null
          }
        >
          {obra.documentos.length === 0 ? (
            <p className="py-4 text-sm text-m-texto-2">Nenhum documento publicado.</p>
          ) : (
            <ul className="-mx-3 -my-2">
              {obra.documentos.map((arquivo) => (
                <li key={arquivo.id}>
                  <a
                    href={arquivo.url}
                    download
                    className="group flex items-center gap-3.5 rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-m-tinta/[0.04] active:bg-m-tinta/[0.06]"
                  >
                    <span
                      aria-hidden
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-m-tinta/[0.05] text-m-texto-2"
                    >
                      <IconeTransparencia className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-m-texto">
                        {arquivo.nome}
                      </span>
                      {arquivo.data && (
                        <span className="mt-0.5 block text-[0.75rem] text-m-texto-3">
                          {formatarDataCurta(arquivo.data)}
                        </span>
                      )}
                    </span>
                    <IconeBaixar className="h-4 w-4 shrink-0 text-m-texto-3 transition-colors duration-150 group-hover:text-m-texto" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>
    </div>
  );
}

