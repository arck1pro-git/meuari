import { notFound } from "next/navigation";
import { getComparativoDoAno } from "@/lib/portal/mercado";
import { GravacaoDaRetrospectiva } from "./gravacao";

export const dynamic = "force-dynamic";

/**
 * O palco onde o gravador (`db/videos-retrospectiva.mjs`) toca a
 * retrospectiva de cada investidor para virar video (pedido de 17/12/2026).
 *
 * **So existe em desenvolvimento**: em producao é 404. O gravador roda nesta
 * maquina, contra o `npm run dev`, e entra com o investidor de teste do banco
 * de dev so para passar pelo proxy — a pagina nao le banco nenhum. Os dados
 * de cada pessoa chegam pelo navegador do gravador, num evento
 * (`gravacao.tsx`), e nunca pela URL nem pelo banco de dev.
 *
 * Na URL vai so o ano (`?ano=2026`), para o comparativo com o mercado, que é
 * o mesmo para todo mundo e sai daqui, do servidor, como no portal.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const ano = Number((await searchParams).ano);
  if (!Number.isInteger(ano) || ano < 2025 || ano > 2100) notFound();
  const comparativo = await getComparativoDoAno(ano);
  return <GravacaoDaRetrospectiva ano={ano} comparativo={comparativo} />;
}
