"use server";

import { exigirSessao } from "@/lib/auth";
import { gravarSimulacao, marcarInteresse } from "@/lib/portal/simulacoes";

/**
 * As acoes do simulador: as duas sao de registro, nenhuma é de resposta.
 *
 * A conta continua no navegador (`lib/portal/simulacao.ts` roda nos dois
 * lados); o que vai ao servidor é o rastro — quem simulou o que, e se foi
 * atras do comercial depois. Acao, e nao rota como a telemetria de tela: aqui
 * nao ha `sendBeacon`, a pessoa esta na tela esperando os tres segundos da
 * conta, e a acao confere a sessao do jeito que todas as outras conferem.
 *
 * Nenhuma das duas lanca por falha de gravacao — ver `lib/portal/simulacoes.ts`.
 */

export async function registrarSimulacao(dados: {
  contratoId: string;
  aporte: number;
}): Promise<{ id: string | null }> {
  const sessao = await exigirSessao("/simulador");
  return { id: await gravarSimulacao(sessao, dados) };
}

export async function registrarInteresse(id: string): Promise<void> {
  const sessao = await exigirSessao("/simulador");
  await marcarInteresse(sessao, id);
}
