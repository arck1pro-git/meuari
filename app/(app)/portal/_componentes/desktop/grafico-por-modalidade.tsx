"use client";

import { useState } from "react";
import { GraficoDoMensal, type MesDoMensal } from "./grafico-mensal";
import { GraficoDoPatrimonio, Segmentos, type PontoDoPatrimonio } from "./grafico-patrimonio";

type Modalidade = "final" | "mensal";

const MODALIDADES = [
  { valor: "final", texto: "Final" },
  { valor: "mensal", texto: "Mensal" },
] as const;

/**
 * O grafico da Visao geral de quem tem contratos das duas modalidades
 * (pedido de 18/12/2026): um seletor Final | Mensal no canto direito de cima,
 * e um grafico para cada uma, porque sao contratos diferentes:
 *
 * - **Final**: a linha do saldo dos contratos `final` — capital mais o
 *   rendimento retido, que cresce mes a mes;
 * - **Mensal**: as barras do que os contratos `mensal` creditaram em cada mes.
 *
 * Nenhum dos dois mistura o outro. Abre no Final.
 */
export function GraficoPorModalidade({
  final,
  mensal,
  atual,
  altura,
  legendaDoFinal,
  legendaDoMensal,
}: {
  final: PontoDoPatrimonio[];
  mensal: MesDoMensal[];
  /** `AAAA-MM` do mes corrente. */
  atual: string;
  altura?: number;
  legendaDoFinal: React.ReactNode;
  legendaDoMensal: React.ReactNode;
}) {
  const [modalidade, setModalidade] = useState<Modalidade>("final");

  const seletor = (
    <Segmentos
      rotulo="Modalidade do gráfico"
      opcoes={MODALIDADES}
      valor={modalidade}
      aoEscolher={setModalidade}
    />
  );

  return modalidade === "final" ? (
    <GraficoDoPatrimonio
      pontos={final}
      altura={altura}
      cabecalho={legendaDoFinal}
      acessorio={seletor}
    />
  ) : (
    <GraficoDoMensal
      meses={mensal}
      atual={atual}
      altura={altura}
      cabecalho={legendaDoMensal}
      acessorio={seletor}
    />
  );
}
