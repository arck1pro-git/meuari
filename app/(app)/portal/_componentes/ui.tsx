/** Pecas visuais reaproveitadas pelas telas do investidor. Tudo Server Component. */

/**
 * O cartao: a `superficie` — cinza bem claro sobre o chao branco, sem borda e
 * sem sombra (ver `globals.css`). É o tom que o descola do chao.
 *
 * Canto de 24px no celular e 20 no desktop — o raio acompanha a distancia do
 * olho.
 *
 * `escuro` é a peca de destaque: `tinta` com a luz azul no canto, a grade fina
 * de instrumento e o fio de luz no topo. É a mesma pele do painel do saldo e
 * do resultado do simulador, para toda peca escura do app ser a mesma peca.
 */
export function Cartao({
  id,
  titulo,
  apoio,
  acessorio,
  tom = "claro",
  children,
}: {
  /** Alvo de ancora: `#id` na mesma pagina rola ate este cartao. */
  id?: string;
  titulo?: string;
  apoio?: string;
  acessorio?: React.ReactNode;
  tom?: "claro" | "escuro";
  children: React.ReactNode;
}) {
  const escuro = tom === "escuro";

  return (
    // `scroll-mt` reserva a altura do cabecalho, que é sticky e cobriria o topo
    // do cartao quando uma ancora rolasse ate aqui.
    <section
      id={id}
      className={`relative scroll-mt-24 overflow-hidden rounded-3xl p-5 sm:p-7 md:rounded-[20px] ${
        escuro
          ? "inset-shadow-luz bg-tinta text-white ring-1 ring-white/10"
          : "superficie"
      }`}
    >
      {escuro && (
        <>
          <div aria-hidden className="pointer-events-none absolute inset-0 luz-azul" />
          <div aria-hidden className="pointer-events-none absolute inset-0 grade-tech" />
        </>
      )}

      <div className="relative">
        {(titulo || acessorio) && (
          <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              {titulo && (
                <h2
                  className={`text-[0.9375rem] font-semibold tracking-tight ${
                    escuro ? "text-white" : "text-tinta"
                  }`}
                >
                  {titulo}
                </h2>
              )}
              {apoio && (
                <p
                  className={`mt-1 text-[0.8125rem] ${
                    escuro ? "text-white/65" : "text-neutral-500"
                  }`}
                >
                  {apoio}
                </p>
              )}
            </div>
            {acessorio}
          </header>
        )}
        {children}
      </div>
    </section>
  );
}

/**
 * O rotulo miudo em caixa alta — a menor peca da hierarquia, e a que diz do
 * que é o numero logo abaixo. 11px, espacado, em cinza; sobre o escuro, em
 * branco a 55%. O icone, quando ha, é marcador de assunto do tamanho da letra.
 */
export function Rotulo({
  children,
  icone,
  escuro = false,
  className = "",
}: {
  children: React.ReactNode;
  icone?: React.ReactNode;
  escuro?: boolean;
  className?: string;
}) {
  return (
    <p
      className={`flex items-center gap-1.5 text-[0.6875rem] leading-none font-semibold tracking-[0.12em] uppercase ${
        escuro ? "text-white/55" : "text-neutral-500"
      } ${className}`}
    >
      {icone}
      {children}
    </p>
  );
}

/**
 * O titulo de uma secao da tela — "Últimos aportes", "Projetos" —, com a linha
 * de apoio opcional e espaco para um atalho a direita.
 */
export function TituloDeSecao({
  children,
  apoio,
  acessorio,
}: {
  children: React.ReactNode;
  apoio?: string;
  acessorio?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 px-1">
      <div className="min-w-0">
        <h2 className="text-[1.0625rem] font-semibold tracking-tight text-tinta">
          {children}
        </h2>
        {apoio && (
          <p className="mt-0.5 text-[0.8125rem] text-neutral-500">{apoio}</p>
        )}
      </div>
      {acessorio}
    </div>
  );
}

/**
 * Um icone de traco numa pastilha de canto redondo — o que entrou no lugar dos
 * icones 3D.
 *
 * O foguete, o sino, o cifrao e o WhatsApp em 3D eram as unicas pecas com
 * volume, cor propria e sombra num app desenhado a traco fino: cada um puxava o
 * olho para si, e nenhum dizia mais que o texto do lado. A pastilha guarda o
 * papel deles — marcar o assunto do bloco — na lingua do resto: o traco de
 * `icones.tsx`, a cor do app e um fundo de 6%.
 *
 * O tamanho do icone vem daqui (`[&_svg]`), e nao de quem chama: assim a mesma
 * pastilha tem sempre o mesmo respiro em volta do desenho.
 */
export function PastilhaDeIcone({
  children,
  tamanho = "medio",
  tom = "marinho",
}: {
  children: React.ReactNode;
  /** `medio` (44px) acompanha texto; `grande` (56px) abre um bloco vazio. */
  tamanho?: "medio" | "grande";
  /** `verde` é so para o WhatsApp — a cor que a pessoa ja associa a ele. */
  tom?: "marinho" | "verde";
}) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center ring-1 ring-inset ${
        tamanho === "grande"
          ? "h-14 w-14 rounded-2xl [&_svg]:h-6 [&_svg]:w-6"
          : "h-11 w-11 rounded-xl [&_svg]:h-5 [&_svg]:w-5"
      } ${
        tom === "verde"
          ? "bg-emerald-50 text-emerald-600 ring-emerald-600/15"
          : "bg-marinho/[0.06] text-marinho ring-marinho/10"
      }`}
    >
      {children}
    </span>
  );
}

export function Etiqueta({
  children,
  tom = "suave",
}: {
  children: React.ReactNode;
  /** `destaque` puxa o ciano, que so funciona com texto escuro em cima. */
  tom?: "suave" | "destaque";
}) {
  return (
    // O `suave` rotula em uma palavra: `inline-flex` centraliza bem e o texto
    // nunca quebra. O `destaque` carrega frase, e ai flex atrapalha — cada
    // trecho solto viraria um item anonimo, quebrando a frase em caixas que nao
    // fluem entre si. `inline-block` deixa o texto correr e quebrar de verdade.
    // A borda do `destaque` volta a existir aqui: mesma proporcao do `suave`,
    // tres vezes a opacidade do fundo, so que na cor do proprio acento.
    <span
      className={`text-xs ${
        tom === "destaque"
          ? "inline-block rounded-xl border border-ciano/40 bg-ciano/15 px-3 py-1.5 leading-snug font-normal text-pretty text-black"
          : "inline-flex items-center rounded-full border border-marinho/15 bg-marinho/5 px-2.5 py-0.5 font-medium text-marinho"
      }`}
    >
      {children}
    </span>
  );
}
