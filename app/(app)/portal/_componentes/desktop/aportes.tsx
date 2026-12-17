import type { ItemDoHistorico } from "@/lib/portal/calculo";
import {
  formatarCompetencia,
  formatarDataCurta,
  formatarMoeda,
  formatarPercentual,
} from "@/lib/portal/formato";
import type { Recebimento } from "@/lib/portal/recebimentos";
import { IconeTransparencia } from "../icones";
import { ExtratoDaMesa } from "./extrato-da-mesa";
import { FiltroDaMesa } from "./filtro";
import { LinkDaSecao } from "./abas-do-desktop";
import { Painel, Seta } from "./ui";

/**
 * A secao Aportes da mesa (desde 14/12/2026, por pedido): o extrato inteiro
 * numa tabela, a esquerda; a direita, os aportes somados por ano e o caminho
 * para a secao Simular — o simulador tem secao propria desde o mesmo dia.
 *
 * O extrato tem duas vistas — os aportes, agrupados por ano com o subtotal de
 * cada um, e os creditos mensais. Tabela de verdade (`<table>`), porque é o
 * que o dado é: linhas e colunas que se comparam de cima a baixo.
 */
export function AportesDaMesa({
  historico,
  pagamentos,
  podeSimular,
  empreendimentos,
  selecionado,
}: {
  historico: ItemDoHistorico[];
  pagamentos: Recebimento[];
  /** Ha contrato para simular em cima. */
  podeSimular: boolean;
  empreendimentos: { id: string; nome: string }[];
  selecionado: string | null;
}) {
  const porAno = aportesPorAno(historico);
  const maiorAno = Math.max(...porAno.map((a) => a.total), 1);

  return (
    <div className="grid grid-cols-12 items-start gap-5">
      <div className="col-span-8 min-w-0">
        <ExtratoDaMesa
          contagem={{ aportes: historico.length, creditos: pagamentos.length }}
          filtro={
            <FiltroDaMesa
              empreendimentos={empreendimentos}
              selecionado={selecionado}
            />
          }
          aportes={<TabelaDeAportes historico={historico} />}
          creditos={<TabelaDeCreditos pagamentos={pagamentos} />}
        />
      </div>

      <div className="col-span-4 space-y-5">
        {porAno.length > 0 && (
          <Painel titulo="Aportes por ano">
            <ul className="grafico-sensivel space-y-4">
              {porAno.map(({ ano, total, quantidade }) => (
                <li key={ano}>
                  <div className="flex items-baseline justify-between gap-4 text-[0.8125rem]">
                    <span className="font-medium text-m-texto">{ano}</span>
                    <span className="valor-sensivel text-m-texto">{formatarMoeda(total)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-m-tinta/[0.06]">
                    <div
                      className="h-full rounded-full bg-m-ouro/70"
                      style={{ width: `${(total / maiorAno) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[0.75rem] text-m-texto-3">
                    {quantidade === 1 ? "1 aporte" : `${quantidade} aportes`}
                  </p>
                </li>
              ))}
            </ul>
          </Painel>
        )}

        {podeSimular && (
          <section className="painel-mesa p-6">
            <h2 className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto">
              Simular novo aporte
            </h2>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-m-texto-2">
              Veja quanto um aporte novo rende no seu contrato e se a participação sobe de
              faixa.
            </p>
            <LinkDaSecao
              aba="simular"
              className="group mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-m-acao px-5 text-sm font-semibold text-m-sobre-acao transition-opacity duration-150 hover:opacity-90 active:opacity-80"
            >
              Abrir o simulador
              <Seta />
            </LinkDaSecao>
          </section>
        )}
      </div>
    </div>
  );
}

/** Os aportes somados por ano, do mais recente ao mais antigo, em centavos. */
function aportesPorAno(
  historico: ItemDoHistorico[],
): { ano: string; total: number; quantidade: number }[] {
  const anos = new Map<string, { centavos: number; quantidade: number }>();
  for (const { aporte } of historico) {
    const ano = aporte.data.slice(0, 4);
    const atual = anos.get(ano) ?? { centavos: 0, quantidade: 0 };
    atual.centavos += Math.round(aporte.valor * 100);
    atual.quantidade += 1;
    anos.set(ano, atual);
  }
  return [...anos.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([ano, { centavos, quantidade }]) => ({ ano, total: centavos / 100, quantidade }));
}

const CABECA = "px-4 pb-3 text-left text-[0.75rem] font-medium text-m-texto-3";

function TabelaDeAportes({ historico }: { historico: ItemDoHistorico[] }) {
  if (historico.length === 0) {
    return <Vazio>Nenhum aporte ainda.</Vazio>;
  }

  // Por ano, do mais recente para o primeiro — a ordem que o historico ja tem.
  const anos = new Map<string, ItemDoHistorico[]>();
  for (const item of historico) {
    const ano = item.aporte.data.slice(0, 4);
    anos.set(ano, [...(anos.get(ano) ?? []), item]);
  }
  const total = centavos(historico.map((h) => h.aporte.valor));

  return (
    <table className="w-full table-fixed border-collapse">
      <colgroup>
        <col className="w-[8rem]" />
        <col />
        <col className="w-[10.5rem]" />
        <col className="w-[9.5rem]" />
        <col className="w-[10rem]" />
        <col className="w-14" />
      </colgroup>
      <thead>
        <tr className="border-b border-m-tinta/[0.06]">
          <th scope="col" className={`${CABECA} pl-7`}>Data</th>
          <th scope="col" className={CABECA}>Movimento</th>
          <th scope="col" className={CABECA}>Empreendimento</th>
          <th scope="col" className={CABECA}>Participação</th>
          <th scope="col" className={`${CABECA} text-right`}>Valor</th>
          <th scope="col" className={`${CABECA} pr-7`}>
            <span className="sr-only">Contrato</span>
          </th>
        </tr>
      </thead>

      {[...anos].map(([ano, itens]) => (
        <tbody key={ano}>
          <tr>
            <th
              scope="rowgroup"
              colSpan={6}
              className="px-7 pt-6 pb-2 text-left"
            >
              <span className="flex items-baseline justify-between">
                <span className="text-[0.9375rem] font-semibold text-m-texto">{ano}</span>
                <span className="text-[0.8125rem] font-normal text-m-texto-3">
                  <span className="valor-sensivel text-m-texto-2">
                    {formatarMoeda(centavos(itens.map((i) => i.aporte.valor)))}
                  </span>{" "}
                  em {itens.length} {itens.length === 1 ? "aporte" : "aportes"}
                </span>
              </span>
            </th>
          </tr>
          {itens.map(({ aporte, taxaAnterior }) => (
            <tr
              key={aporte.id}
              className="border-t border-m-tinta/[0.04] transition-colors duration-150 hover:bg-m-tinta/[0.025]"
            >
              <td className="py-4 pr-4 pl-7 text-sm text-m-texto-2">
                <time dateTime={aporte.data}>{formatarDataCurta(aporte.data)}</time>
              </td>
              <td className="px-4 py-4 text-sm font-medium text-m-texto">
                {/* Duas linhas, e nao uma cortada: o nome de um aditivo
                    costuma dizer o que mudou, e é isso que se procura aqui. */}
                <span title={aporte.tipo} className="line-clamp-2">
                  {aporte.tipo}
                </span>
              </td>
              <td className="truncate px-4 py-4 text-sm text-m-texto-2">
                {aporte.empreendimentoNome}
              </td>
              <td className="px-4 py-4 text-sm text-m-texto">
                {taxaAnterior !== undefined && (
                  <span className="text-m-texto-3">
                    {formatarPercentual(taxaAnterior)} →{" "}
                  </span>
                )}
                {formatarPercentual(aporte.taxaMensal)}
              </td>
              <td className="valor-sensivel px-4 py-4 text-right text-sm font-medium text-m-texto">
                +{formatarMoeda(aporte.valor)}
              </td>
              <td className="py-4 pr-7 pl-2 text-right">
                {aporte.documento && (
                  <a
                    href={aporte.documento}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Ver contrato"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-m-texto-2 transition-colors duration-150 hover:bg-m-tinta/[0.07] hover:text-m-texto"
                  >
                    <IconeTransparencia className="h-4 w-4" />
                    <span className="sr-only">Ver contrato de {aporte.tipo}</span>
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      ))}

      <tfoot>
        <tr className="border-t border-m-tinta/[0.08]">
          <th
            scope="row"
            colSpan={4}
            className="px-7 py-5 text-left text-[0.8125rem] font-medium text-m-texto-2"
          >
            Total aportado
          </th>
          <td className="valor-sensivel px-4 py-5 text-right text-[0.9375rem] font-semibold text-m-texto">
            {formatarMoeda(total)}
          </td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

function TabelaDeCreditos({ pagamentos }: { pagamentos: Recebimento[] }) {
  if (pagamentos.length === 0) {
    return (
      <Vazio>
        Nenhum crédito lançado ainda. Os créditos dos contratos mensais
        aparecem aqui quando são lançados, todo dia 17.
      </Vazio>
    );
  }

  const ordenados = [...pagamentos].sort((a, b) => b.data.localeCompare(a.data));
  const total = centavos(pagamentos.map((p) => p.valor));

  return (
    <table className="w-full table-fixed border-collapse">
      <colgroup>
        <col className="w-[13rem]" />
        <col className="w-[10rem]" />
        <col />
        <col className="w-[11rem]" />
      </colgroup>
      <thead>
        <tr className="border-b border-m-tinta/[0.06]">
          <th scope="col" className={`${CABECA} pl-7`}>Competência</th>
          <th scope="col" className={CABECA}>Creditado em</th>
          <th scope="col" className={CABECA}>Observação</th>
          <th scope="col" className={`${CABECA} pr-7 text-right`}>Valor</th>
        </tr>
      </thead>
      <tbody>
        {ordenados.map((pagamento, i) => (
          <tr
            key={`${pagamento.data}-${i}`}
            className="border-t border-m-tinta/[0.04] transition-colors duration-150 first:border-0 hover:bg-m-tinta/[0.025]"
          >
            <td className="py-4 pr-4 pl-7 text-sm font-medium text-m-texto first-letter:uppercase">
              {formatarCompetencia(pagamento.competencia)}
            </td>
            <td className="px-4 py-4 text-sm text-m-texto-2">
              <time dateTime={pagamento.data}>{formatarDataCurta(pagamento.data)}</time>
            </td>
            <td className="truncate px-4 py-4 text-sm text-m-texto-3">
              {pagamento.observacao || "—"}
            </td>
            <td className="valor-sensivel py-4 pr-7 pl-4 text-right text-sm font-medium text-m-ganho">
              +{formatarMoeda(pagamento.valor)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-m-tinta/[0.08]">
          <th
            scope="row"
            colSpan={3}
            className="px-7 py-5 text-left text-[0.8125rem] font-medium text-m-texto-2"
          >
            Total recebido
          </th>
          <td className="valor-sensivel py-5 pr-7 pl-4 text-right text-[0.9375rem] font-semibold text-m-ganho">
            {formatarMoeda(total)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-md px-7 pt-2 pb-8 text-sm leading-relaxed text-m-texto-2">
      {children}
    </p>
  );
}

/** Soma em centavos: em reais, o ponto flutuante deixa resto no ultimo digito. */
function centavos(valores: number[]): number {
  return valores.reduce((soma, v) => soma + Math.round(v * 100), 0) / 100;
}
