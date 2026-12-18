/*
 * As pecas basicas da mesa do desktop. Server Components.
 *
 * Um painel só, e nao um cartao por numero: a mesa separa os assuntos em
 * paineis (`painel-mesa`: a cor `m-painel` e, no escuro, um fio de 1px; no
 * claro, o cinza sobre o chao branco, sem fio), e dentro deles quem separa é o espaco e a linha fina —
 * nunca outro cartao. Sombra alta só nas sobreposicoes (`flutuante-mesa`).
 */

export function Painel({
  titulo,
  acao,
  id,
  className = "",
  children,
}: {
  titulo?: string;
  /** O que fica a direita do titulo: um total, um link. */
  acao?: React.ReactNode;
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const idDoTitulo = id ? `${id}-titulo` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={idDoTitulo}
      className={`painel-mesa p-6 ${className}`}
    >
      {titulo && (
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2
            id={idDoTitulo}
            className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-m-texto"
          >
            {titulo}
          </h2>
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

/** A seta dos links de acao da mesa, que anda 2px no hover. */
export function Seta() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className="h-3.5 w-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

/** As classes do link de acao no canto de um painel ("Ver extrato"). */
export const LINK_DE_ACAO =
  "group -my-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-medium text-m-texto-2 transition-colors duration-150 hover:bg-m-tinta/[0.05] hover:text-m-texto";

/**
 * Valor em reais com os centavos apagados: `R$ 601.680` forte e `,00` em
 * `m-texto-3`. O olho le a grandeza; o centavo continua la para quem confere.
 */
export function Reais({ valor }: { valor: string }) {
  const virgula = valor.lastIndexOf(",");
  if (virgula < 0) return <>{valor}</>;
  return (
    <>
      {valor.slice(0, virgula)}
      <span className="text-m-texto-3">{valor.slice(virgula)}</span>
    </>
  );
}

/** O texto de um painel sem dado ainda. */
export function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-sm py-4 text-sm leading-relaxed text-m-texto-2">{children}</p>
  );
}
