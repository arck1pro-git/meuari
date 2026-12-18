import type { ItemDoHistorico, MesDaPosicao, Posicao } from "@/lib/portal/calculo";
import type { Aporte, Obra } from "@/lib/portal/dados";
import type { Recebimentos } from "@/lib/portal/recebimentos";
import type { ContratoParaSimular } from "@/lib/portal/simulacao";
import { AbasDoDesktop } from "./desktop/abas-do-desktop";
import { AportesDaMesa } from "./desktop/aportes";
import { SimuladorDaMesa } from "./desktop/simulador-da-mesa";
import { ObraDaMesa } from "./desktop/obra-da-mesa";
import { VisaoGeral, type FatiaDaCarteira } from "./desktop/visao-geral";

/**
 * **A mesa do desktop** (`lg` em diante, desde 14/12/2026, por pedido): o
 * portal num desenho proprio, escuro, na lingua da LP do ARI — noite quase
 * preta, texto creme, ouro só onde a tela aponta, numeros em Inter leve.
 *
 * O pedido foi "nao quero que utilize nada, realmente nada do mobile": nenhuma
 * peca do celular entra aqui. Ficam só os dados e as contas, que sao os
 * mesmos (`lib/portal/`). As pecas moram em `desktop/`.
 *
 * Tres secoes, trocadas no lugar pela barra lateral (`AbasDoDesktop`):
 * - **Visao geral** — o patrimonio, os creditos, onde esta o capital, a obra
 *   e as ultimas movimentacoes;
 * - **Aportes** — o extrato em tabela e o simulador;
 * - **Obra** — as fotos, a ficha, o cronograma, as etapas e os documentos.
 *
 * Usa os enderecos das abas do celular (`?aba=extrato`, `?aba=obras`), para
 * um link valer nas duas formas. Ver `desktop/secoes.ts`.
 *
 * Esta peca só prepara os numeros de cada secao a partir do que a pagina ja
 * buscou; nao vai ao banco.
 */
export function MesaDoDesktop({
  posicao,
  serieDoFinal,
  rendimento,
  rentabilidade,
  aportes,
  historico,
  recebimentos,
  referencia,
  contratos,
  obra,
  empreendimentos,
  selecionado,
}: {
  posicao: Posicao | null;
  /** A posicao só dos contratos `final`, mes a mes; `null` sem nenhum. */
  serieDoFinal: MesDaPosicao[] | null;
  rendimento: number;
  rentabilidade: number;
  aportes: Aporte[];
  historico: ItemDoHistorico[];
  recebimentos: Recebimentos;
  referencia: string;
  contratos: ContratoParaSimular[];
  obra: Obra | null;
  empreendimentos: { id: string; nome: string }[];
  selecionado: string | null;
}) {
  const atual = referencia.slice(0, 7);

  // Os doze meses ate o corrente, com o credito somado de cada um (em
  // centavos, para o ponto flutuante nao deixar resto).
  const porMes = new Map<string, number>();
  for (const pagamento of recebimentos.pagamentos) {
    porMes.set(
      pagamento.competencia,
      (porMes.get(pagamento.competencia) ?? 0) + Math.round(pagamento.valor * 100),
    );
  }
  const meses = ultimosDozeMeses(atual).map((competencia) => ({
    competencia,
    valor: (porMes.get(competencia) ?? 0) / 100,
  }));
  const ultimo =
    [...recebimentos.pagamentos].sort((a, b) => b.data.localeCompare(a.data))[0] ?? null;
  const temMensal = aportes.some((a) => a.modalidade === "mensal");

  return (
    <div className="mesa mx-auto hidden max-w-[1360px] px-8 pt-6 pb-10 lg:block">
      <AbasDoDesktop
        visao={
          <VisaoGeral
            saldo={posicao?.saldoAtual ?? 0}
            aportado={posicao?.totalAportado ?? 0}
            quantidadeDeAportes={aportes.length}
            rendimento={rendimento}
            rentabilidade={rentabilidade}
            participacao={posicao?.participacaoMensal ?? 0}
            meses={posicao?.serie.length ?? 0}
            pontos={posicao?.serie.map(paraPonto) ?? []}
            porModalidade={
              serieDoFinal && temMensal
                ? {
                    final: serieDoFinal.map(paraPonto),
                    mensal: mesesDoMensal(aportes, porMes, atual),
                  }
                : null
            }
            creditos={{
              meses,
              atual,
              total: recebimentos.totalPago,
              ultimo: ultimo && { data: ultimo.data, valor: ultimo.valor },
              temMensal,
            }}
            fatias={fatiasDaCarteira(contratos)}
            obra={obra}
            recentes={historico.slice(0, 5)}
            empreendimentos={empreendimentos}
            selecionado={selecionado}
          />
        }
        aportes={
          <AportesDaMesa
            historico={historico}
            pagamentos={recebimentos.pagamentos}
            podeSimular={contratos.length > 0}
            empreendimentos={empreendimentos}
            selecionado={selecionado}
          />
        }
        simular={
          contratos.length > 0 ? (
            <SimuladorDaMesa contratos={contratos} />
          ) : (
            <section className="painel-mesa max-w-xl p-7">
              <h2 className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto">
                Simular novo aporte
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-m-texto-2">
                A simulação parte do seu contrato: capital e participação. Assim que o seu
                primeiro aporte entrar, ela aparece aqui.
              </p>
            </section>
          )
        }
        obra={
          <ObraDaMesa obra={obra} empreendimentos={empreendimentos} />
        }
      />
    </div>
  );
}

/** Um mes da posicao como ponto do grafico de linha da mesa. */
function paraPonto(mes: MesDaPosicao) {
  return { competencia: mes.competencia, saldo: mes.saldoFinal, aportes: mes.aportes };
}

/**
 * O credito de cada mes dos contratos `mensal`, do mes em que o primeiro
 * entrou (ou do primeiro credito, se veio antes) ate o corrente, com zero nos
 * meses sem lancamento. `porMes` está em centavos.
 */
function mesesDoMensal(
  aportes: Aporte[],
  porMes: Map<string, number>,
  atual: string,
): { competencia: string; valor: number }[] {
  const inicio = [
    ...aportes.filter((a) => a.modalidade === "mensal").map((a) => a.data.slice(0, 7)),
    ...porMes.keys(),
  ].sort()[0];
  if (!inicio || inicio > atual) return [];
  const meses: { competencia: string; valor: number }[] = [];
  let [ano, mes] = inicio.split("-").map(Number);
  for (;;) {
    const competencia = `${ano}-${String(mes).padStart(2, "0")}`;
    if (competencia > atual) break;
    meses.push({ competencia, valor: (porMes.get(competencia) ?? 0) / 100 });
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
  return meses;
}

/** `AAAA-MM` dos doze meses que terminam em `atual`, do mais antigo ao atual. */
function ultimosDozeMeses(atual: string): string[] {
  const [ano, mes] = atual.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const data = new Date(Date.UTC(ano, mes - 1 - (11 - i), 1));
    return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/**
 * O capital por empreendimento, do maior para o menor, com a participacao
 * media de cada um pesada pelo capital de cada contrato.
 */
function fatiasDaCarteira(contratos: ContratoParaSimular[]): FatiaDaCarteira[] {
  const grupos = new Map<string, { nome: string; centavos: number; pesado: number }>();
  for (const contrato of contratos) {
    const grupo = grupos.get(contrato.empreendimentoId) ?? {
      nome: contrato.empreendimento,
      centavos: 0,
      pesado: 0,
    };
    grupo.centavos += Math.round(contrato.capital * 100);
    grupo.pesado += contrato.capital * contrato.taxa;
    grupos.set(contrato.empreendimentoId, grupo);
  }
  return [...grupos]
    .map(([id, g]) => {
      const capital = g.centavos / 100;
      return { id, nome: g.nome, capital, taxa: capital > 0 ? g.pesado / capital : 0 };
    })
    .filter((f) => f.capital > 0)
    .sort((a, b) => b.capital - a.capital);
}
