/*
 * O nome de cada tela do portal, como a pessoa a ve, a partir da rota gravada
 * em `acessos`.
 *
 * As consultas de `lib/admin/telemetria.ts` trocam todo uuid da rota por
 * `:id` antes de agrupar (`/obras/8f3c…` vira `/obras/:id`), para "a tela da
 * obra" ser uma tela só no painel, e nao uma por obra. A obra em si aparece
 * onde ela importa: nos interesses de cada pessoa.
 *
 * Modulo puro, sem `server-only`: o mapa de calor, que é componente de
 * cliente, tambem precisa dos nomes.
 */

const NOME_DA_TELA: Record<string, string> = {
  "/portal": "Início",
  // As abas do /portal sao gravadas com a rota que substituem (`ROTA_DA_ABA`).
  "/portal/historico": "Extrato",
  "/simulador": "Simular",
  "/obras": "Obras",
  "/obras/:id": "Tela da obra",
  "/etapas": "Etapas da obra",
  "/etapas/:id": "Etapas da obra",
  "/perfil": "Perfil",
  "/galeria/:id": "Galeria de fotos",
  "/portal/sugestoes": "Sugestões de leitura",
  "/portal/sugestoes/:id": "Artigo",
};

/** O nome da tela; rota que ninguem nomeou aparece como esta, e nao some. */
export function nomeDaTela(tela: string): string {
  return NOME_DA_TELA[tela] ?? tela;
}

/** Celular e tablet abaixo do `lg`; a mesa do desktop a partir dele. */
export type Forma = "celular" | "mesa";

export const NOME_DA_FORMA: Record<Forma, string> = {
  celular: "Celular",
  mesa: "Computador",
};

/** As colunas e linhas da grade do mapa de calor. */
export const GRADE = { colunas: 20, linhas: 60 } as const;
