import Link from "next/link";
import type { DiaDoCalendario } from "@/lib/admin/telemetria";
import { MESES } from "@/lib/portal/formato";

/**
 * A atividade do mes, dia a dia: quanto mais escuro o dia, mais sessoes teve
 * (pedido de 17/12/2026: "calendario de atividade no mes do app, quanto mais
 * escuro o dia mais acesso teve").
 *
 * Uma rampa sequencial de um tom só, do claro ao escuro, em cinco degraus:
 * cor para "quanto", e nunca para "o que". O numero de sessoes vai escrito no
 * dia, para a leitura nao depender da cor, e o resto (pessoas, telas, tempo)
 * aparece no balao do ponteiro.
 *
 * O degrau é relativo ao dia mais movimentado do mes, e nao a um numero fixo:
 * o portal tem dezenas de investidores, e uma escala absoluta deixaria o mes
 * inteiro no primeiro degrau.
 *
 * Componente de servidor: a troca de mes é um link (`?m=`), como todo filtro
 * do painel.
 */

/** Do vazio ao mais escuro. O fundo e a tinta do numero de cada degrau. */
const DEGRAUS = [
  { fundo: "bg-zinc-100", texto: "text-neutral-400" },
  { fundo: "bg-[#e0e7ff]", texto: "text-tinta" },
  { fundo: "bg-[#a5b4fc]", texto: "text-tinta" },
  { fundo: "bg-[#6366f1]", texto: "text-white" },
  { fundo: "bg-[#4338ca]", texto: "text-white" },
  { fundo: "bg-[#1e1b4b]", texto: "text-white" },
] as const;

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function degrauDe(sessoes: number, maior: number): number {
  if (sessoes <= 0 || maior <= 0) return 0;
  // 1 a 5, proporcional ao dia mais movimentado.
  return Math.min(5, Math.max(1, Math.ceil((sessoes / maior) * 5)));
}

function minutos(ms: number): string {
  const m = Math.round(ms / 60_000);
  return m < 1 ? "menos de 1 min" : `${m} min`;
}

/** `AAAA-MM` somado de `n` meses. */
function outroMes(mes: string, n: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const data = new Date(Date.UTC(ano, m - 1 + n, 1));
  return data.toISOString().slice(0, 7);
}

export function CalendarioDoMes({
  mes,
  dias,
  hoje,
  /** Os outros parametros da URL, para a troca de mes nao apagar o filtro. */
  busca,
}: {
  mes: string;
  dias: DiaDoCalendario[];
  hoje: string;
  busca: { d?: string; u?: string };
}) {
  const [ano, numero] = mes.split("-").map(Number);
  const maior = Math.max(0, ...dias.map((d) => d.sessoes));
  const total = dias.reduce((s, d) => s + d.sessoes, 0);
  const ativos = dias.filter((d) => d.sessoes > 0).length;
  // Em que coluna cai o dia 1. Meio-dia em UTC: a conta é do rotulo do dia.
  const inicio = new Date(`${mes}-01T12:00:00Z`).getUTCDay();

  function link(m: string) {
    const params = new URLSearchParams();
    if (busca.d) params.set("d", busca.d);
    if (busca.u) params.set("u", busca.u);
    params.set("m", m);
    return `/admin/acessos?${params.toString()}#calendario`;
  }

  const anterior = outroMes(mes, -1);
  const seguinte = outroMes(mes, 1);
  const temSeguinte = seguinte <= hoje.slice(0, 7);

  return (
    <div id="calendario" className="scroll-mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link
            href={link(anterior)}
            scroll={false}
            aria-label="Mês anterior"
            className="rounded-lg px-2 py-1 text-sm font-semibold text-neutral-500 transition-colors hover:bg-zinc-100 hover:text-tinta"
          >
            ‹
          </Link>
          <span className="min-w-36 text-center text-sm font-bold text-tinta">
            {MESES[numero - 1]} de {ano}
          </span>
          {temSeguinte ? (
            <Link
              href={link(seguinte)}
              scroll={false}
              aria-label="Mês seguinte"
              className="rounded-lg px-2 py-1 text-sm font-semibold text-neutral-500 transition-colors hover:bg-zinc-100 hover:text-tinta"
            >
              ›
            </Link>
          ) : (
            <span className="px-2 py-1 text-sm text-neutral-300" aria-hidden>
              ›
            </span>
          )}
        </div>
        <p className="text-xs text-neutral-500">
          {total} {total === 1 ? "sessão" : "sessões"} em {ativos}{" "}
          {ativos === 1 ? "dia" : "dias"}
        </p>
      </div>

      <div
        role="grid"
        aria-label={`Sessões por dia em ${MESES[numero - 1]} de ${ano}`}
        className="grid grid-cols-7 gap-1.5"
      >
        {SEMANA.map((dia) => (
          <div
            key={dia}
            role="columnheader"
            className="pb-1 text-center text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase"
          >
            {dia}
          </div>
        ))}

        {Array.from({ length: inicio }, (_, i) => (
          <div key={`vazio-${i}`} aria-hidden />
        ))}

        {dias.map((dia) => {
          const degrau = DEGRAUS[degrauDe(dia.sessoes, maior)];
          const numeroDoDia = Number(dia.dia.slice(8));
          const futuro = dia.dia > hoje;
          const descricao = futuro
            ? `${numeroDoDia}: ainda não chegou`
            : dia.sessoes === 0
              ? `${numeroDoDia}: nenhum acesso`
              : `${numeroDoDia}: ${dia.sessoes} ${dia.sessoes === 1 ? "sessão" : "sessões"}, ${dia.pessoas} ${dia.pessoas === 1 ? "pessoa" : "pessoas"}, ${dia.telas} ${dia.telas === 1 ? "tela" : "telas"}, ${minutos(dia.tempoMs)}`;

          return (
            <div
              key={dia.dia}
              role="gridcell"
              title={descricao}
              aria-label={descricao}
              className={`flex aspect-square min-h-10 flex-col justify-between rounded-lg p-1.5 sm:p-2 ${
                futuro ? "border border-dashed border-zinc-200 bg-white" : degrau.fundo
              } ${dia.dia === hoje ? "ring-2 ring-ouro ring-offset-1" : ""}`}
            >
              <span
                className={`text-[0.6875rem] leading-none font-semibold tabular-nums ${
                  futuro ? "text-neutral-300" : degrau.texto
                }`}
              >
                {numeroDoDia}
              </span>
              {!futuro && dia.sessoes > 0 && (
                <span
                  className={`self-end text-sm leading-none font-bold tabular-nums sm:text-base ${degrau.texto}`}
                >
                  {dia.sessoes}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* A legenda da rampa: o que cada degrau quer dizer, nos dois pontas. */}
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[0.6875rem] text-neutral-500">
        <span>Menos</span>
        {DEGRAUS.map((d, i) => (
          <span key={i} aria-hidden className={`size-3 rounded-[3px] ${d.fundo}`} />
        ))}
        <span>Mais</span>
        <span className="ml-2 text-neutral-400">
          número no dia = sessões
        </span>
      </div>
    </div>
  );
}
