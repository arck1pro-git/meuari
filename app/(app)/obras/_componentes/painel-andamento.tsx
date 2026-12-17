import Link from "next/link";
import type { Obra } from "@/lib/portal/dados";
import { IconeSetaDireita } from "../../portal/_componentes/icones";
import { etapasConcluidas, mediaDasEtapas } from "./andamento";

/** O raio do anel, no `viewBox` de 96. */
const RAIO = 40;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO;

/**
 * O bloco do anel: um `<Link>` quando ha para onde ir, uma `<div>` quando nao.
 * O link ganha o `toque-cartao` (sobe 2px no hover, o tom escurece um grau)
 * e o anel de foco; a `div` nao finge nada.
 *
 * **Sem `aria-label`.** Havia um "Ver as etapas", que tomava o lugar de todo o
 * texto do bloco: o leitor de tela anunciava so isso, sem o percentual nem a
 * contagem, e quem comanda por voz e dizia o que esta escrito — "Ver etapas" —
 * nao achava o link, porque o nome dele era outro. Sem o rotulo, o nome do link
 * é o proprio bloco lido em ordem, e termina no "Ver etapas" visivel.
 */
function Bloco({
  href,
  className,
  children,
}: {
  href?: string;
  className: string;
  children: React.ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link
      href={href}
      className={`${className} toque-cartao hover:bg-nevoa-funda focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2`}
    >
      {children}
    </Link>
  );
}

/**
 * O andamento da obra: o anel com o percentual e quantas etapas ja passaram
 * — e so isso; o que o percentual significa esta no titulo.
 *
 * **Sem datas** (pedido de 14/12/2026): os blocos de "Entrega prevista" e
 * "Início das obras" sairam. O investidor nao ve previsao de prazo.
 *
 * O anel cresce do zero quando entra (ver `anel-ate` no `globals.css`), e o
 * numero mora dentro dele. Sem rotulo em caixa alta e sem cor no texto — a
 * cor esta no arco.
 *
 * **O bloco do anel é a porta para a tela de etapas** (`/etapas/<id>`), e diz
 * isso por escrito — "Ver etapas", com a seta: o resumo leva ao detalhe, e é
 * o unico caminho ate la, porque as etapas nao estao nos atalhos.
 */
export function PainelDeAndamento({
  obra,
  className = "",
}: {
  obra: Obra;
  className?: string;
}) {
  const media = mediaDasEtapas(obra.etapas);
  const concluidas = etapasConcluidas(obra.etapas);

  return (
    // O id leva o da obra: no /portal o mesmo painel aparece na coluna do
    // Inicio e na aba Obras, e com duas obras ele se repete dentro da aba —
    // id fixo faria cada `aria-labelledby` apontar para o primeiro da pagina.
    <section aria-labelledby={`andamento-da-obra-${obra.id}`} className={className}>
      {/* Com etapas publicadas o bloco é o link para a tela de etapas; sem
          nenhuma, nao ha para onde ir e fica um bloco comum. */}
      <Bloco
        href={media !== null ? `/etapas/${obra.id}` : undefined}
        className="superficie group flex items-center gap-5 rounded-3xl p-5 md:rounded-[20px] sm:p-6"
      >
        {media !== null && (
          /* `-rotate-90` para o arco comecar no topo e correr no sentido do
             relogio; o numero fica por cima, sem girar. */
          <div className="relative h-28 w-28 shrink-0">
            {/* As cores pelos tokens, e nao em hex: o arco é o `azul` (era o
                mesmo #005bc5 escrito a mao) e a trilha é o `zinc-200` dos
                gomos vazios de /etapas — o mesmo instrumento, a mesma
                trilha. */}
            <svg
              viewBox="0 0 96 96"
              className="h-full w-full -rotate-90"
              aria-hidden
            >
              <circle
                cx="48"
                cy="48"
                r={RAIO}
                fill="none"
                strokeWidth="7"
                className="stroke-zinc-200"
              />
              <circle
                cx="48"
                cy="48"
                r={RAIO}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                className="anel-ate stroke-azul"
                style={
                  {
                    "--circunferencia": CIRCUNFERENCIA,
                    "--sobra": CIRCUNFERENCIA * (1 - media / 100),
                  } as React.CSSProperties
                }
              />
            </svg>
            <p className="absolute inset-0 flex items-center justify-center text-[1.625rem] leading-none font-semibold tracking-[-0.03em] tabular-nums text-tinta">
              {media.toFixed(0)}
              {/* `neutral-500`: o `400` dava 2,5:1 sobre o branco, e o
                  sinal faz parte do numero. */}
              <span className="ml-px text-base font-medium text-neutral-500">
                %
              </span>
            </p>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h2
            id={`andamento-da-obra-${obra.id}`}
            className="text-[0.9375rem] font-semibold tracking-tight text-tinta"
          >
            Andamento da incorporação
          </h2>
          <p className="mt-1.5 text-sm text-neutral-500">
            {media === null ? (
              "Ainda não publicado."
            ) : (
              <>
                <span className="font-semibold text-tinta tabular-nums">
                  {concluidas} de {obra.etapas.length}
                </span>{" "}
                {obra.etapas.length === 1
                  ? "etapa aprovada"
                  : "etapas aprovadas"}
              </>
            )}
          </p>

          {/* O que o bloco faz, escrito: "Ver etapas", com a seta que anda
              3px no hover — a distancia de seta da casa, 150ms na ida e
              120ms na volta. Com movimento reduzido ela fica parada. O
              bloco inteiro é o link; isto é o rotulo. */}
          {media !== null && (
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-tinta">
              Ver etapas
              <IconeSetaDireita className="h-4 w-4 transition-[translate] duration-120 ease-ui group-hover:duration-150 motion-safe:group-hover:translate-x-[3px]" />
            </span>
          )}
        </div>
      </Bloco>
    </section>
  );
}
