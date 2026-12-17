/*
 * As quatro secoes do desktop (desde 14/12/2026, por pedido): Visao geral,
 * Aportes, Simular e Obra.
 *
 * **Os enderecos sao os das abas do celular.** O desktop nao inventa outro
 * `?aba=`: Aportes é `?aba=extrato`, Simular é `?aba=simular` e Obra é
 * `?aba=obras`, e a Visao geral é o
 * /portal sem aba. Assim o link de um aviso, um endereco salvo ou a troca de
 * tamanho da janela caem na secao certa nos dois desenhos, e a troca usa o
 * mesmo `abrirAba` — com o mesmo historico e a mesma telemetria.
 *
 * O `perfil` abre a Visao geral: no desktop a conta fica no menu do retrato.
 *
 * Sem `server-only` e sem banco: a barra lateral e o topo, que sao cliente,
 * importam daqui.
 */
import { lerAba, type Aba } from "../abas";

export type Secao = "visao" | "aportes" | "simular" | "obra";

export const SECOES: { secao: Secao; aba: Aba | null; nome: string }[] = [
  { secao: "visao", aba: null, nome: "Visão geral" },
  { secao: "aportes", aba: "extrato", nome: "Aportes" },
  { secao: "simular", aba: "simular", nome: "Simular" },
  { secao: "obra", aba: "obras", nome: "Obra" },
];

export function secaoDaAba(aba: Aba | null): Secao {
  if (aba === "extrato") return "aportes";
  if (aba === "simular") return "simular";
  if (aba === "obras") return "obra";
  return "visao";
}

/**
 * Que secao a tela mostra, pela rota e pelo `?aba=`. Fora do /portal sao as
 * rotas que cada secao substituiu. `undefined` é nenhuma: o perfil e a
 * leitura de uma sugestao nao acendem item na barra.
 */
export function secaoDoEndereco(
  rota: string,
  aba: string | null,
): Secao | undefined {
  if (rota === "/portal") return secaoDaAba(lerAba(aba));
  if (rota === "/portal/historico") return "aportes";
  if (rota.startsWith("/simulador")) return "simular";
  if (rota.startsWith("/obras") || rota.startsWith("/etapas")) return "obra";
  return undefined;
}

/** O titulo do topo nas rotas que nao sao secao. */
export function tituloDaRota(rota: string): string {
  if (rota.startsWith("/perfil")) return "Sua conta";
  if (rota.startsWith("/portal/sugestoes")) return "Leitura";
  return "";
}
