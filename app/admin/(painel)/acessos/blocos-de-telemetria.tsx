import type {
  Download,
  InteresseDaPessoa,
  QuemAssistiu,
  ResumoDeToques,
  ResumoDoVideo,
  ToqueContado,
  UsoDaTela,
} from "@/lib/admin/telemetria";
import { nomeDaTela } from "@/lib/admin/telas";
import { formatarDataCurta, formatarMoeda } from "@/lib/portal/formato";
import { Cabeca, LinhaComBarra } from "../_componentes/blocos";

/**
 * Os blocos da telemetria da tela de Acessos: tempo por tela, botoes, videos,
 * downloads e o que interessa a uma pessoa. Todos de servidor e só de leitura;
 * o unico interativo, o mapa de calor, mora em `mapa-de-calor.tsx`.
 *
 * Cada bloco recebe dado ja agregado de `lib/admin/telemetria.ts`. Rotulo de
 * botao vem do navegador da pessoa e vai como texto do React, escapado, nunca
 * em `href` nem em atributo que execute algo.
 */

/**
 * Duracao em palavra curta.
 *
 * Sem segundos acima de um minuto: "6 min 12 s" sugere uma precisao que a
 * medida nao tem — ver a nota sobre o piso em `lib/admin/acessos.ts`. Abaixo de
 * um minuto os segundos aparecem, porque ali a diferenca entre 5 s e 50 s é a
 * diferenca entre passar pela tela e olhar para ela.
 */
export function formatarDuracao(ms: number): string {
  const segundos = Math.round(ms / 1000);
  if (segundos < 60) return `${segundos} s`;

  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return `${minutos} min`;

  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

function porcento(fracao: number | null): string {
  return fracao === null ? "—" : `${Math.round(fracao * 100)}%`;
}

const NOME_DO_VIDEO: Record<string, string> = {
  "mensagem-do-fundador": "Mensagem do fundador",
  video: "Outro vídeo",
};

export function nomeDoVideo(video: string): string {
  return NOME_DO_VIDEO[video] ?? video;
}

const NOME_DO_DOWNLOAD: Record<string, string> = {
  documentos: "Documento da obra",
  etapas: "Documento de etapa",
  contratos: "Contrato",
  aditivos: "Aditivo",
  retrospectivas: "Vídeo da retrospectiva",
};

/** O aviso de que a medicao nova ainda nao chegou a este banco. */
export function AvisoDeMigracao() {
  return (
    <p className="mt-4 animate-surgir rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
      A medição de toques, vídeo e rolagem começa quando{" "}
      <code className="font-semibold">db/eventos.sql</code> for aplicado neste
      banco. Até lá, esses blocos ficam vazios; o resto da tela vale.
    </p>
  );
}

// -----------------------------------------------------------------------------

/** Cada tela e aba: quantas vezes, quanto tempo e ate onde se rolou. */
export function TabelaDeTelas({ telas }: { telas: UsoDaTela[] }) {
  const maior = Math.max(1, ...telas.map((t) => t.tempoMs));

  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-left">
            <Cabeca>Tela</Cabeca>
            <Cabeca numero>Aberturas</Cabeca>
            <Cabeca numero>Pessoas</Cabeca>
            <Cabeca numero>Tempo total</Cabeca>
            <Cabeca numero>Por abertura</Cabeca>
            <Cabeca numero>Rolou, em média</Cabeca>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {telas.map((t) => (
            <tr key={t.tela}>
              <td className="py-2.5 pr-4">
                <span className="font-semibold text-tinta">{nomeDaTela(t.tela)}</span>
                {/* A barra do tempo total, para a ordem se ler sem comparar
                    numeros. */}
                <span
                  aria-hidden
                  className="mt-1.5 block h-1 overflow-hidden rounded-full bg-zinc-100"
                >
                  <span
                    className="block h-full rounded-full bg-marinho"
                    style={{ width: `${Math.max(2, (t.tempoMs / maior) * 100)}%` }}
                  />
                </span>
              </td>
              <td className="py-2.5 pr-4 text-right font-medium tabular-nums text-neutral-600">
                {t.aberturas}
              </td>
              <td className="py-2.5 pr-4 text-right font-medium tabular-nums text-neutral-600">
                {t.pessoas}
              </td>
              <td className="py-2.5 pr-4 text-right font-bold tabular-nums text-tinta">
                {formatarDuracao(t.tempoMs)}
              </td>
              <td className="py-2.5 pr-4 text-right tabular-nums text-neutral-600">
                {formatarDuracao(t.medianaMs)}
              </td>
              <td className="py-2.5 text-right tabular-nums text-neutral-600">
                {porcento(t.rolagem)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[0.6875rem] leading-snug text-neutral-400">
        &ldquo;Por abertura&rdquo; é a mediana: uma aba esquecida aberta não
        puxa o número das outras visitas. O tempo é o que o navegador relatou,
        um piso.
      </p>
    </div>
  );
}

// -----------------------------------------------------------------------------

/** Os botoes e links mais tocados. */
export function ListaDeToques({
  lista,
  resumo,
}: {
  lista: ToqueContado[];
  resumo: ResumoDeToques;
}) {
  if (resumo.toques === 0) {
    return (
      <p className="text-xs text-neutral-500">Nenhum toque registrado no período.</p>
    );
  }
  const maior = Math.max(1, ...lista.map((t) => t.toques));

  return (
    <>
      <p className="mb-2 text-xs text-neutral-500">
        {resumo.toques} {resumo.toques === 1 ? "toque" : "toques"} de{" "}
        {resumo.pessoas} {resumo.pessoas === 1 ? "pessoa" : "pessoas"}
        {resumo.semAlvo > 0 &&
          `; ${resumo.semAlvo} fora de botões e links (o que parecia tocável e não era)`}
        .
      </p>
      <dl className="divide-y divide-zinc-200 border-t border-zinc-200">
        {lista.map((t) => (
          <LinhaComBarra
            key={`${t.tela}|${t.alvo}|${t.origem}`}
            // O papel ("botao", "link") quando o texto nao pode ser lido.
            rotulo={t.origem === "papel" ? `(${t.alvo})` : t.alvo}
            valor={t.toques}
            apoio={`${nomeDaTela(t.tela)} · ${t.pessoas} ${
              t.pessoas === 1 ? "pessoa" : "pessoas"
            }`}
            proporcao={t.toques / maior}
          />
        ))}
      </dl>
    </>
  );
}

// -----------------------------------------------------------------------------

/** Quanto se assistiu de cada video, e quem. */
export function BlocoDeVideos({
  resumo,
  pessoas,
}: {
  resumo: ResumoDoVideo[];
  pessoas: QuemAssistiu[];
}) {
  if (resumo.length === 0) {
    return (
      <p className="text-xs text-neutral-500">
        Nenhum vídeo assistido no período.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {resumo.map((v) => (
        <div key={v.video}>
          <h3 className="text-sm font-bold text-tinta">{nomeDoVideo(v.video)}</h3>
          <dl className="mt-2 grid grid-cols-3 gap-3 text-xs">
            <div>
              <dt className="text-neutral-500">Viram, em média</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-tinta">
                {porcento(v.mediaFracao)}
              </dd>
              <dd className="text-neutral-400">
                {formatarDuracao(v.mediaMs)}
                {v.duracaoMs ? ` de ${formatarDuracao(v.duracaoMs)}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Pessoas</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-tinta">
                {v.pessoas}
              </dd>
              <dd className="text-neutral-400">
                em {v.sessoes} {v.sessoes === 1 ? "visita" : "visitas"}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Até o fim</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-tinta">
                {v.terminaram}
              </dd>
              <dd className="text-neutral-400">
                {v.sessoes > 0 ? porcento(v.terminaram / v.sessoes) : "—"} das visitas
              </dd>
            </div>
          </dl>
        </div>
      ))}

      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full min-w-[30rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-left">
              <Cabeca>Pessoa</Cabeca>
              <Cabeca>Vídeo</Cabeca>
              <Cabeca numero>Assistiu</Cabeca>
              <Cabeca>
                <span className="pl-4">Quando</span>
              </Cabeca>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {pessoas.map((p) => (
              <tr key={`${p.video}|${p.usuarioId}`}>
                <td className="py-2 pr-3 font-semibold text-tinta">
                  {p.usuarioNome ?? "—"}
                </td>
                <td className="py-2 pr-3 text-neutral-600">{nomeDoVideo(p.video)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">
                  <span className="font-bold text-tinta">
                    {p.duracaoMs
                      ? porcento(Math.min(1, p.ms / p.duracaoMs))
                      : formatarDuracao(p.ms)}
                  </span>
                  {p.fim && (
                    <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-emerald-700">
                      até o fim
                    </span>
                  )}
                </td>
                <td className="py-2 pl-4 whitespace-nowrap text-neutral-600 tabular-nums">
                  {p.hora}{" "}
                  <span className="text-xs text-neutral-400">
                    {formatarDataCurta(p.dia)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------

/** Quem baixou o que. */
export function ListaDeDownloads({ downloads }: { downloads: Download[] }) {
  if (downloads.length === 0) {
    return (
      <p className="text-xs text-neutral-500">Nenhum download no período.</p>
    );
  }

  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-left">
            <Cabeca>Pessoa</Cabeca>
            <Cabeca>Quando</Cabeca>
            <Cabeca>O que</Cabeca>
            <Cabeca>Obra</Cabeca>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {downloads.map((d) => (
            <tr key={d.id}>
              <td className="py-2.5 pr-4 font-semibold text-tinta">
                {d.usuarioNome ?? "—"}
              </td>
              <td className="py-2.5 pr-4 whitespace-nowrap text-neutral-600 tabular-nums">
                <span className="font-medium text-tinta">{d.hora}</span>
                <span className="ml-1.5 text-xs text-neutral-400">
                  {formatarDataCurta(d.dia)}
                </span>
              </td>
              <td className="py-2.5 pr-4">
                <span className="font-medium text-tinta">
                  {(d.tipo && NOME_DO_DOWNLOAD[d.tipo]) ?? "Arquivo"}
                  {d.ano ? ` ${d.ano}` : ""}
                </span>
                {d.item && (
                  <span className="ml-1.5 text-xs text-neutral-500">· {d.item}</span>
                )}
              </td>
              <td className="py-2.5 text-neutral-600">{d.obra ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// -----------------------------------------------------------------------------

/**
 * O que interessa a uma pessoa (pedido de 17/12/2026: "quero poder filtrar
 * nas metricas para cada investidor para entender o que mais interessa ele").
 *
 * Um resumo de leitura rapida, em frases curtas, montado do que a tela ja
 * consultou com o filtro da pessoa e de `interesseDaPessoa`. Nada aqui é
 * palpite: cada linha é uma contagem do periodo escolhido.
 */
export function Interesses({
  interesse,
  telas,
  toques,
  videos,
  downloads,
}: {
  interesse: InteresseDaPessoa;
  telas: UsoDaTela[];
  toques: ToqueContado[];
  /** `null` quando o banco ainda nao tem `eventos`: nao se sabe se viu. */
  videos: QuemAssistiu[] | null;
  downloads: Download[];
}) {
  const telasPorTempo = [...telas]
    .filter((t) => t.tempoMs > 0)
    .sort((a, b) => b.tempoMs - a.tempoMs)
    .slice(0, 3);
  const botoes = toques.filter((t) => t.origem !== "papel").slice(0, 5);
  const fundador = videos?.find((v) => v.video === "mensagem-do-fundador");
  const { simulacoes, retrospectiva } = interesse;

  const itens: { titulo: string; texto: React.ReactNode }[] = [];

  itens.push({
    titulo: "Frequência",
    texto:
      interesse.diasAtivos === 0 ? (
        "Não entrou no período."
      ) : (
        <>
          Entrou em {interesse.diasAtivos}{" "}
          {interesse.diasAtivos === 1 ? "dia" : "dias"}
          {interesse.ultimaVisita &&
            `; a última vez em ${formatarDataCurta(interesse.ultimaVisita.dia)}, às ${interesse.ultimaVisita.hora}`}
          .
        </>
      ),
  });

  if (telasPorTempo.length > 0) {
    itens.push({
      titulo: "Onde passa mais tempo",
      texto: telasPorTempo
        .map((t) => `${nomeDaTela(t.tela)} (${formatarDuracao(t.tempoMs)})`)
        .join(", "),
    });
  }

  if (interesse.obras.length > 0) {
    itens.push({
      titulo: "Obras que abriu",
      texto: interesse.obras
        .map(
          (o) =>
            `${o.obra} (${o.aberturas} ${o.aberturas === 1 ? "vez" : "vezes"}${
              o.tempoMs > 0 ? `, ${formatarDuracao(o.tempoMs)}` : ""
            })`,
        )
        .join(", "),
    });
  }

  itens.push({
    titulo: "Simulações",
    texto:
      simulacoes.quantas === 0 ? (
        "Não simulou aporte no período."
      ) : (
        <>
          Simulou {simulacoes.quantas}{" "}
          {simulacoes.quantas === 1 ? "vez" : "vezes"}
          {simulacoes.maiorAporte !== null &&
            `, até ${formatarMoeda(simulacoes.maiorAporte)}`}
          {simulacoes.ultimoAporte !== null &&
            simulacoes.quantas > 1 &&
            `; a última com ${formatarMoeda(simulacoes.ultimoAporte)}`}
          .
          {simulacoes.comInteresse > 0 && (
            <strong className="ml-1 font-semibold text-emerald-700">
              Pediu para falar com o comercial.
            </strong>
          )}
        </>
      ),
  });

  if (botoes.length > 0) {
    itens.push({
      titulo: "Botões que mais toca",
      texto: botoes.map((b) => `${b.alvo} (${b.toques})`).join(", "),
    });
  }

  if (videos) itens.push({
    titulo: "Mensagem do fundador",
    texto: fundador
      ? `Assistiu ${
          fundador.duracaoMs
            ? porcento(Math.min(1, fundador.ms / fundador.duracaoMs))
            : formatarDuracao(fundador.ms)
        }${fundador.fim ? ", até o fim" : ""}.`
      : "Não abriu o vídeo no período.",
  });

  if (!retrospectiva.semTabela) {
    const r = retrospectiva.dado;
    itens.push({
      titulo: "Retrospectiva",
      texto: r
        ? `A de ${r.ano}: ${
            r.concluida ? "assistiu até o fim" : `viu ${r.vistas} de ${r.telas} telas`
          }.`
        : "Ainda não abriu.",
    });
  }

  if (downloads.length > 0) {
    itens.push({
      titulo: "Downloads",
      texto: `${downloads.length} no período: ${[
        ...new Set(
          downloads.map(
            (d) => (d.tipo && NOME_DO_DOWNLOAD[d.tipo]) ?? "Arquivo",
          ),
        ),
      ].join(", ")}.`,
    });
  }

  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {itens.map((item) => (
        <div key={item.titulo}>
          <dt className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
            {item.titulo}
          </dt>
          <dd className="mt-1 text-sm leading-snug text-tinta">{item.texto}</dd>
        </div>
      ))}
    </dl>
  );
}
