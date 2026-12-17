import Link from "next/link";
import { redirect } from "next/navigation";
import { sessaoValida } from "@/lib/auth";
import {
  anosComRetrospectiva,
  funilDaRetrospectiva,
  pessoasDaRetrospectiva,
  type PessoaDaRetrospectiva,
} from "@/lib/admin/retrospectivas";
import { dataDeReferencia } from "@/lib/portal/dados";
import { formatarDataCurta, formatarPercentual } from "@/lib/portal/formato";
import { anoDaRetrospectiva, TELAS_DA_RETROSPECTIVA } from "@/lib/portal/retrospectiva";
import { Bloco, Cabeca, Indicador, LinhaComBarra } from "../_componentes/blocos";
import { CabecalhoDaSecao } from "../_componentes/cabecalho";

/**
 * Quem viu a retrospectiva do ano, e quem assistiu ate o fim (pedido de
 * 16/12/2026).
 *
 * Tudo vem de `retrospectivas`, uma linha por abertura, agrupada por pessoa
 * em `lib/admin/retrospectivas.ts`. "Assistiu toda" é ter chegado a tela do
 * cartao, a ultima do roteiro (`TELA_FINAL`), em alguma abertura. Ao lado de quem abriu
 * aparecem os investidores com aporte ate dezembro que ainda nao abriram.
 *
 * O recorte é o ano da retrospectiva, e nao um periodo como em Acessos e
 * Simulacoes: a de 2026 abre de 17/12 a 17/01, e a pergunta é sobre ela
 * inteira. Abre no ano mais recente com abertura registrada; sem nenhuma, no
 * da janela (ou no que vem, em dezembro).
 *
 * A pagina confere o papel ela mesma, alem do layout: o layout nao roda de
 * novo na navegacao (ver a nota de seguranca do CLAUDE.md), e esta tela lista
 * investidores pelo nome.
 */
export const dynamic = "force-dynamic";

const NOME_DO_APARELHO: Record<string, string> = {
  mobile: "Celular",
  tablet: "Tablet",
  desktop: "Computador",
  desconhecido: "Não identificado",
};

const nomeDoAparelho = (slug: string) => NOME_DO_APARELHO[slug] ?? slug;

const NOME_DA_TELA = new Map<string, string>(
  TELAS_DA_RETROSPECTIVA.map((t) => [t.chave, t.nome]),
);

/** "48 s", "2 min". Acima de um minuto os segundos nao dizem mais nada. */
function formatarSegundos(segundos: number): string {
  if (segundos < 60) return `${segundos} s`;
  return `${Math.round(segundos / 60)} min`;
}

const umaOuVarias = (n: number, uma: string, varias: string) =>
  `${n} ${n === 1 ? uma : varias}`;

/** O ano que a tela abre quando nao ha nada registrado. */
function anoSemRegistro(referencia: string): number {
  const ano = Number(referencia.slice(0, 4));
  return anoDaRetrospectiva(referencia) ?? (referencia.slice(5, 7) === "12" ? ano : ano - 1);
}

export default async function RetrospectivaPage({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string }>;
}) {
  const sessao = await sessaoValida();
  if (!sessao) redirect("/admin/login");
  if (sessao.tipo !== "administrador") redirect("/admin/login?erro=restrito");

  const { ano: pedido } = await searchParams;
  const [anos, referencia] = await Promise.all([anosComRetrospectiva(), dataDeReferencia()]);

  const padrao = anos[0] ?? anoSemRegistro(referencia);
  const numero = Number(pedido);
  const ano = Number.isInteger(numero) && numero >= 2020 && numero <= 2100 ? numero : padrao;

  const [pessoas, funil] = await Promise.all([
    pessoasDaRetrospectiva(ano),
    funilDaRetrospectiva(ano),
  ]);

  const viram = pessoas.filter((p) => p.aberturas > 0);
  const assistiram = viram.filter((p) => p.assistiuToda);
  const pararam = viram.length - assistiram.length;
  const naoAbriram = pessoas.length - viram.length;
  const comAporte = pessoas.filter((p) => p.comAporte).length;

  // Os anos do seletor: os registrados mais o que esta na tela.
  const anosDoSeletor = [...new Set([...anos, ano])].sort((a, b) => b - a);
  const seletor =
    anosDoSeletor.length > 1 ? (
      <nav
        aria-label="Ano da retrospectiva"
        className="flex rounded-xl border border-zinc-200 bg-white p-0.5"
      >
        {anosDoSeletor.map((opcao) => (
          <Link
            key={opcao}
            href={`/admin/retrospectiva?ano=${opcao}`}
            aria-current={opcao === ano ? "page" : undefined}
            className={`rounded-[0.625rem] px-3 py-1 text-xs font-semibold tabular-nums transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul ${
              opcao === ano
                ? "bg-marinho text-white"
                : "text-neutral-500 hover:bg-zinc-100 hover:text-tinta"
            }`}
          >
            {opcao}
          </Link>
        ))}
      </nav>
    ) : undefined;

  const cabecalho = <CabecalhoDaSecao titulo={`Retrospectiva ${ano}`} acessorio={seletor} />;

  if (pessoas.length === 0) {
    return (
      <>
        {cabecalho}
        <p className="mt-4 animate-surgir rounded-xl border border-zinc-200 bg-white px-5 py-12 text-center text-sm text-neutral-500">
          Nenhum investidor com aporte até dezembro de {ano}, e ninguém abriu a
          retrospectiva desse ano.
        </p>
      </>
    );
  }

  // Para as barras: o funil contra quem abriu, os aparelhos contra o maior.
  const abriram = funil[0]?.pessoas ?? 0;
  const aparelhos = contarAparelhos(viram);
  const maiorAparelho = Math.max(1, ...aparelhos.map((a) => a.pessoas));

  return (
    <>
      {cabecalho}

      <dl className="mt-4 grid animate-surgir grid-cols-2 divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white sm:grid-cols-4 sm:divide-x">
        <Indicador
          rotulo="Viram"
          valor={String(viram.length)}
          apoio={`de ${umaOuVarias(comAporte, "investidor", "investidores")} com aporte`}
          destaque
        />
        <Indicador
          rotulo="Assistiram até o fim"
          valor={String(assistiram.length)}
          apoio={
            viram.length > 0
              ? `${formatarPercentual(assistiram.length / viram.length, 0)} de quem viu`
              : "ninguém viu ainda"
          }
        />
        <Indicador
          rotulo="Pararam no meio"
          valor={String(pararam)}
          apoio="fecharam antes do fim"
        />
        <Indicador
          rotulo="Não abriram"
          valor={String(naoAbriram)}
          apoio="com aporte até dezembro"
        />
      </dl>

      {viram.length > 0 && (
        <div className="escalonar mt-4 grid gap-4 lg:grid-cols-2">
          <Bloco
            titulo="Até onde chegaram"
            apoio="Quantas pessoas alcançaram cada tela, em qualquer abertura."
          >
            <dl className="divide-y divide-zinc-200 border-t border-zinc-200">
              {funil.map((tela) => (
                <LinhaComBarra
                  key={tela.chave}
                  rotulo={tela.nome}
                  valor={tela.pessoas}
                  apoio={
                    abriram > 0
                      ? `${formatarPercentual(tela.pessoas / abriram, 0)} de quem abriu`
                      : "—"
                  }
                  proporcao={abriram > 0 ? tela.pessoas / abriram : 0}
                />
              ))}
            </dl>
          </Bloco>

          <Bloco titulo="Aparelhos" apoio="Onde cada pessoa abriu. Quem abriu em dois conta nos dois.">
            <dl className="divide-y divide-zinc-200 border-t border-zinc-200">
              {aparelhos.map((aparelho) => (
                <LinhaComBarra
                  key={aparelho.slug}
                  rotulo={nomeDoAparelho(aparelho.slug)}
                  valor={aparelho.pessoas}
                  apoio={umaOuVarias(aparelho.pessoas, "pessoa", "pessoas")}
                  proporcao={aparelho.pessoas / maiorAparelho}
                />
              ))}
            </dl>
          </Bloco>
        </div>
      )}

      <div className="escalonar mt-4">
        <Bloco
          titulo="Investidores"
          apoio={`Quem abriu, do mais recente para trás, e depois quem tem aporte até dezembro de ${ano} e ainda não abriu. Quem entrou em dezembro pode não ter retrospectiva.`}
        >
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[52rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left">
                  <Cabeca>Pessoa</Cabeca>
                  <Cabeca>Situação</Cabeca>
                  <Cabeca>Abriu</Cabeca>
                  <Cabeca>Até onde</Cabeca>
                  <Cabeca numero>Até o fim em</Cabeca>
                  <Cabeca numero>Aberturas</Cabeca>
                  <Cabeca>Aparelho</Cabeca>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {pessoas.map((pessoa) => (
                  <LinhaDaPessoa key={pessoa.usuarioId} pessoa={pessoa} />
                ))}
              </tbody>
            </table>
          </div>
        </Bloco>
      </div>
    </>
  );
}

/** Quantas pessoas abriram em cada aparelho, do mais usado para o menos. */
function contarAparelhos(pessoas: PessoaDaRetrospectiva[]) {
  const contagem = new Map<string, number>();
  for (const pessoa of pessoas) {
    for (const slug of pessoa.aparelhos) {
      contagem.set(slug, (contagem.get(slug) ?? 0) + 1);
    }
  }
  return [...contagem]
    .map(([slug, pessoas]) => ({ slug, pessoas }))
    .sort((a, b) => b.pessoas - a.pessoas);
}

function Situacao({ pessoa }: { pessoa: PessoaDaRetrospectiva }) {
  if (pessoa.aberturas === 0) {
    return <span className="text-neutral-400">Não abriu</span>;
  }
  return pessoa.assistiuToda ? (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap text-verde">
      Assistiu toda
    </span>
  ) : (
    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap text-amber-700">
      Parou no meio
    </span>
  );
}

function LinhaDaPessoa({ pessoa: p }: { pessoa: PessoaDaRetrospectiva }) {
  const abriu = p.aberturas > 0;

  return (
    <tr>
      <td className="py-3 pr-4">
        <span className="font-semibold text-tinta">{p.nome}</span>
      </td>

      <td className="py-3 pr-4">
        <Situacao pessoa={p} />
      </td>

      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600 tabular-nums">
        {abriu && p.dia ? (
          <>
            <span className="font-medium text-tinta">{p.hora}</span>
            <span className="ml-1.5 text-xs text-neutral-400">{formatarDataCurta(p.dia)}</span>
          </>
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </td>

      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600">
        {abriu && p.ultimaTela ? (
          <>
            <span className="text-tinta">{NOME_DA_TELA.get(p.ultimaTela) ?? p.ultimaTela}</span>
            {p.alcance !== null && p.telas !== null && (
              <span className="ml-1.5 text-xs text-neutral-400 tabular-nums">
                {p.alcance} de {p.telas}
              </span>
            )}
          </>
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </td>

      <td className="py-3 pr-4 text-right whitespace-nowrap text-neutral-600 tabular-nums">
        {p.segundosAteOFim !== null ? (
          formatarSegundos(p.segundosAteOFim)
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </td>

      <td className="py-3 pr-4 text-right text-neutral-600 tabular-nums">
        {abriu ? p.aberturas : <span className="text-neutral-400">—</span>}
      </td>

      <td className="py-3 whitespace-nowrap text-neutral-600">
        {abriu ? (
          p.aparelhos.map(nomeDoAparelho).join(", ")
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </td>
    </tr>
  );
}
