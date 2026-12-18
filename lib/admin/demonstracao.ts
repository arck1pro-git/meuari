/**
 * Contas de demonstracao (pedido de 17/12/2026: "esses dados nao devem contar
 * para o painel, assim como ele nao deve aparecer no painel").
 *
 * Sao investidores de verdade para o portal — entram, veem a carteira e a
 * retrospectiva —, mas com dados ficticios. O /admin nao os mostra em lugar
 * nenhum: nem na lista de investidores e de contratos, nem nos totais do
 * painel, nos recebimentos a lancar, nos pagamentos, nos acessos, na
 * telemetria, nas simulacoes ou na retrospectiva.
 *
 * O usuario escolheu a lista no codigo, e nao uma coluna no banco: conta nova
 * de demonstracao entra aqui, pelo id, e vai junto do deploy.
 *
 * Os ids sao constantes deste arquivo, nunca vindos de requisicao, por isso
 * entram no SQL como literal.
 */
export const CONTAS_DE_DEMONSTRACAO: readonly string[] = [
  // arck1pro.ti+investidor@gmail.com, criada em 17/12/2026.
  "d33ba758-0c54-44e1-838c-6fb5609c6eb6",
  // Fernanda Dartore, do comercial: conta de teste criada em 18/12/2026, a
  // pedido, sem carteira.
  "1c862427-ff22-4c59-8461-31e2effffce2",
  // Daniel, do comercial: conta de teste criada em 18/12/2026, a pedido, sem
  // carteira.
  "1b639bd5-78c9-4faa-91bb-a56a669459f6",
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
if (!CONTAS_DE_DEMONSTRACAO.every((id) => UUID.test(id))) {
  throw new Error("CONTAS_DE_DEMONSTRACAO: id que nao é uuid");
}

const LISTA = `'{${CONTAS_DE_DEMONSTRACAO.join(",")}}'::uuid[]`;

/**
 * Condicao SQL: a coluna (um id de usuario) nao é de conta de demonstracao.
 * Coluna nula passa: o registro sem dono (acesso anonimo, acao do sistema)
 * continua aparecendo.
 */
export function semDemonstracao(coluna: string): string {
  return `(${coluna} is null or ${coluna} <> all(${LISTA}))`;
}
