import { getObra, getPerfil } from "@/lib/portal/dados";
import { BotaoDocumentos } from "@/app/(app)/obras/_componentes/botao-documentos";
import { CabecalhoDaObra } from "@/app/(app)/obras/_componentes/cabecalho-obra";
import { GaleriaDaObra } from "@/app/(app)/obras/_componentes/galeria-obra";
import { PainelDeAndamento } from "@/app/(app)/obras/_componentes/painel-andamento";
import { ConteudoDoPerfil } from "@/app/(app)/perfil/conteudo-do-perfil";

/**
 * As duas abas do /portal que buscam dado proprio: Obras e Perfil.
 *
 * Sao Server Components assincronos, e a pagina os poe dentro de `<Suspense>`:
 * o saldo, o grafico e as abas que ja tem os dados em maos saem na hora, e
 * estas chegam por streaming logo depois. Quando a pessoa toca o atalho, elas
 * quase sempre ja estao la — e, se nao estiverem, aparece o esqueleto delas, e
 * nao o da pagina inteira.
 */

/**
 * As obras do recorte do painel: a escolhida no seletor do topo, ou todas no
 * "Todos". Cada uma com as mesmas pecas da rota `/obras` — as fotos como capa,
 * o cabecalho com os documentos e o andamento.
 *
 * A posse esta na consulta: `getObra` so devolve empreendimento em que esta
 * pessoa tem contrato, entao um id que nao é dela simplesmente nao vem.
 */
export async function ObrasDaAba({
  usuarioId,
  ids,
}: {
  usuarioId: string;
  ids: string[];
}) {
  const obras = (
    await Promise.all(ids.map((id) => getObra(usuarioId, id)))
  ).filter((obra) => obra !== null);

  if (obras.length === 0) {
    return (
      <p className="superficie rounded-3xl px-6 py-10 text-center text-sm text-neutral-500 md:rounded-[20px]">
        Você ainda não tem aporte em nenhum empreendimento.
      </p>
    );
  }

  return obras.map((obra, i) => (
    // `aria-label` com o nome: com duas obras empilhadas, quem navega por
    // regiao ouve de qual delas é cada bloco.
    <section
      key={obra.id}
      aria-label={obra.nome}
      className={i === 0 ? undefined : "mt-14"}
    >
      <GaleriaDaObra fotos={obra.imagens} larga />
      <div className="mt-6">
        <CabecalhoDaObra
          obra={obra}
          nivel="coluna"
          acao={<BotaoDocumentos documentos={obra.documentos} />}
        />
      </div>
      <PainelDeAndamento obra={obra} className="mt-6" />
    </section>
  ));
}

/** Quem esta logado — a mesma peca da rota `/perfil`, um degrau abaixo. */
export async function PerfilDaAba({ usuarioId }: { usuarioId: string }) {
  const perfil = await getPerfil(usuarioId);
  // Conta apagada com o cookie de pé: a guarda da pagina ja barrou antes disto
  // na pratica; aqui so nao ha o que desenhar.
  if (!perfil) return null;
  return <ConteudoDoPerfil perfil={perfil} nivel="aba" />;
}

/** O esqueleto de uma aba que ainda esta chegando: blocos na forma dela. */
export function EsqueletoDaAba({ forma }: { forma: "obras" | "perfil" }) {
  return (
    // A aba Obras comeca pela capa, sem nada acima; o Perfil tem o "Voltar".
    <div
      aria-hidden
      className={`animate-pulse space-y-4 ${forma === "perfil" ? "mt-6" : ""}`}
    >
      {forma === "obras" ? (
        <>
          <div className="aspect-[4/3] rounded-3xl bg-tinta/[0.06] md:aspect-[21/9] md:rounded-[20px]" />
          <div className="h-7 w-56 rounded-md bg-tinta/[0.08]" />
          <div className="superficie h-28 rounded-3xl md:rounded-[20px]" />
        </>
      ) : (
        <>
          <div className="h-7 w-56 rounded-md bg-tinta/[0.08]" />
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="superficie h-16 rounded-2xl" />
            ))}
          </div>
          <div className="superficie h-40 rounded-3xl md:rounded-[20px]" />
        </>
      )}
    </div>
  );
}
