import { montarHistorico } from "@/lib/portal/calculo";
import type { Aporte } from "@/lib/portal/dados";
import { formatarMoeda } from "@/lib/portal/formato";
import { ListaHistorico } from "./lista-historico";
import { Rotulo } from "./ui";

/**
 * O extrato inteiro: o total aportado e os aportes por ano, sem recorte.
 *
 * Mora fora das duas telas que o desenham — a rota `/portal/historico` e a aba
 * Extrato do /portal — para as duas serem a mesma peca. Quem chama ja filtrou
 * os aportes pelo empreendimento escolhido e diz qual é (`filtrado`).
 *
 * `titulos` acerta a hierarquia: na rota o titulo da tela é `<h1>` e cada ano é
 * `<h2>`; na aba o titulo é `<h2>` (o `<h1>` do /portal é "Sua carteira"), e o
 * ano desce para `<h3>`.
 */
export function Extrato({
  aportes,
  filtrado,
  titulos,
}: {
  aportes: Aporte[];
  filtrado?: { nome: string };
  titulos: "pagina" | "aba";
}) {
  const historico = montarHistorico(aportes);
  const totalAportado = historico.reduce((soma, i) => soma + i.aporte.valor, 0);
  const TituloDoAno = titulos === "pagina" ? "h2" : "h3";

  /*
   * Os aportes por ano, do mais recente para tras — a ordem em que a lista ja
   * chega. Num extrato longo, o ano é o que se procura primeiro ("o que eu pus
   * em 2025?"), e o subtotal ao lado responde sem somar linha por linha.
   */
  const porAno = new Map<string, typeof historico>();
  for (const item of historico) {
    const ano = item.aporte.data.slice(0, 4);
    porAno.set(ano, [...(porAno.get(ano) ?? []), item]);
  }

  return (
    <>
      {/*
       * O resumo no topo: quanto ja foi posto, em quantos aportes e onde.
       *
       * Com filtro ligado, ele diz de qual empreendimento é a lista — sem o
       * seletor por perto, o titulo sozinho mentiria por omissao.
       */}
      {historico.length > 0 && (
        // Na aba ele é a primeira peca, e sobe sobre a borda do painel do
        // saldo como o cartao do Inicio: sem `mt`. Na rota ele vem abaixo do
        // titulo.
        <div
          className={`superficie animate-surgir rounded-3xl px-5 py-5 [animation-delay:60ms] sm:px-6 md:rounded-[20px] ${
            titulos === "pagina" ? "mt-5" : ""
          }`}
        >
          <Rotulo>Total aportado</Rotulo>
          <p className="valor-sensivel mt-2.5 text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums text-tinta">
            {formatarMoeda(totalAportado)}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {historico.length}{" "}
            {historico.length === 1 ? "aporte" : "aportes"}
            {filtrado ? ` em ${filtrado.nome}` : ""}
          </p>
        </div>
      )}

      {historico.length === 0 ? (
        <div className={titulos === "pagina" ? "mt-6" : undefined}>
          <ListaHistorico itens={[]} />
        </div>
      ) : (
        [...porAno.entries()].map(([ano, itens]) => (
          <section
            key={ano}
            className="mt-8"
            aria-labelledby={`ano-${titulos}-${ano}`}
          >
            <header className="mb-3 flex items-baseline justify-between gap-4 px-1">
              {/* O id leva o `titulos`: na mesma pagina podem morar as duas
                  versoes (a aba escondida e, um dia, outra), e id repetido
                  faria o `aria-labelledby` apontar para o ano errado. */}
              <TituloDoAno
                id={`ano-${titulos}-${ano}`}
                className="text-sm font-bold tracking-tight text-tinta"
              >
                {ano}
              </TituloDoAno>
              <p className="text-xs text-neutral-500">
                <span className="valor-sensivel font-semibold text-tinta tabular-nums">
                  {formatarMoeda(itens.reduce((s, i) => s + i.aporte.valor, 0))}
                </span>{" "}
                em {itens.length} {itens.length === 1 ? "aporte" : "aportes"}
              </p>
            </header>
            <ListaHistorico itens={itens} />
          </section>
        ))
      )}
    </>
  );
}
