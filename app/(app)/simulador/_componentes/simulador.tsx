"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { DialogoDeAporte } from "@/app/(app)/portal/_componentes/dialogo-aporte";
import { IconeSetaDireita } from "@/app/(app)/portal/_componentes/icones";
import { formatarMoedaCurta, formatarPercentual } from "@/lib/portal/formato";
import {
  APORTE_MINIMO,
  simular,
  type ContratoParaSimular,
} from "@/lib/portal/simulacao";
import { registrarInteresse, registrarSimulacao } from "../acoes";

/**
 * O simulador do aditivo: quanto rende um aporte novo no contrato que a pessoa
 * ja tem — em formato de onboarding.
 *
 * **Uma pergunta por tela.** Qual contrato (só quando ha mais de um), quanto,
 * e a resposta. Cada etapa ocupa a tela inteira, com o conteudo centrado e o
 * botao embaixo, e a seguinte entra deslizando pela direita (`animate-deslizar`,
 * disparada pela `key` da etapa). Os pontos no alto dizem onde se esta. É o
 * jeito de um app contar uma coisa de cada vez, e um simulador é exatamente
 * isso: uma pergunta e uma resposta.
 *
 * **Uma pergunta só: quanto.** Prazo e forma de retorno vem do contrato
 * assinado, e perguntar de novo o que ja esta no papel transforma uma resposta
 * em formulario.
 *
 * **Dois tons**: `escuro`, na aba do simulador — o conteudo flutua sobre o
 * fundo preto com luz, sem cartao —, e `claro`, na coluna do /portal, dentro
 * do cartao cinza bem claro, sem borda. A estrutura é a mesma; só a pele muda, e
 * ela mora inteira em `TONS` para a marcacao nao se duplicar.
 *
 * **A resposta compara.** Alem do numero, duas barras — a renda de hoje e a
 * renda com o aporte — mostram o tamanho do degrau. Na forma `final` nao ha
 * renda mensal a comparar, e as barras nao aparecem.
 *
 * **O foco acompanha a etapa.** Cada passo remonta o miolo, e o botao que foi
 * tocado some junto: sem cuidar disso o foco caia no `body`, e quem usa
 * teclado ou leitor de tela voltava ao topo da pagina a cada passo. Depois de
 * cada troca o foco vai para a etapa nova, que se anuncia pelo proprio titulo
 * (`role="group"` + `aria-labelledby`). Na etapa do valor, com ponteiro fino,
 * ele vai direto para o campo; no celular nao, porque focar o campo abre o
 * teclado por cima dos atalhos de valor — que ali sao o caminho principal.
 */

type Tom = "claro" | "escuro";

/**
 * A pele de cada tom. Cor só no que nao é texto: no escuro o acento é o
 * ciano, o unico que o app reserva ao fundo escuro; no claro, o azul.
 *
 * Os cinzas de texto tem piso de contraste, e nao so de gosto. No escuro o
 * pior ponto é o miolo da luz azul do `fundo-simulador`, bem onde ficam a
 * pergunta e a linha de apoio: ali o branco a 60% rendia 3,9:1 e o de 40%
 * nem 2,5:1. A 70% o apoio passa de 4,5:1; o `apagado` (o "/mês", a taxa
 * riscada) foi a 55%, e o "R$" do campo — texto grande, piso de 3:1 — tambem.
 * No claro o `neutral-400` rendia 2,5:1 sobre branco e subiu para o 500.
 */
const TONS = {
  claro: {
    moldura: "superficie rounded-3xl p-6 sm:p-8 md:rounded-[20px]",
    texto: "text-tinta",
    apoio: "text-neutral-500",
    apagado: "text-neutral-500",
    prefixo: "text-neutral-500",
    campo: "text-tinta placeholder:text-neutral-300",
    fio: "bg-zinc-200 group-focus-within:bg-azul",
    // Sobre o cartao nevoa, o que se escolhe é branco e sem borda — o tom
    // separa. A escolhida ganha a borda `tinta`, que é marca de "escolhido", e
    // nao de separacao.
    chipOn: "border-tinta bg-tinta text-white",
    chipOff: "border-transparent bg-white text-neutral-600 hover:text-tinta",
    opcaoOn: "border-tinta bg-white",
    opcaoOff: "border-transparent bg-white",
    marcador: "border-transparent bg-tinta",
    marcadorPonto: "bg-white",
    marcadorVazio: "border-zinc-300",
    primario: "bg-marinho text-white hover:bg-azul",
    // O desligado e a pilula iam em `zinc-100`, que sobre a nevoa do cartao
    // quase some: um grau abaixo (`zinc-200`) e branco, respectivamente.
    primarioOff: "disabled:bg-zinc-200 disabled:text-neutral-500",
    secundario: "text-neutral-500 hover:text-tinta",
    pilula: "bg-white text-tinta",
    aviso: "border-transparent bg-white",
    bloco: "border-transparent bg-white",
    trilha: "bg-zinc-100",
    barraHoje: "bg-zinc-300",
    barraAporte: "bg-azul",
    anel: "border-zinc-200",
    anelGiro: "border-t-azul",
    passoOn: "bg-azul",
    passoFeito: "bg-tinta/40",
    passoOff: "bg-zinc-200",
    foco: "focus-visible:outline-azul",
  },
  escuro: {
    moldura: "",
    texto: "text-white",
    apoio: "text-white/70",
    apagado: "text-white/55",
    prefixo: "text-white/55",
    campo: "text-white placeholder:text-white/25",
    fio: "bg-white/15 group-focus-within:bg-ciano",
    chipOn: "border-white bg-white text-tinta",
    chipOff:
      "border-white/15 text-white/75 hover:border-white/35 hover:text-white",
    opcaoOn: "border-white bg-white/[0.08]",
    opcaoOff: "border-white/15 hover:border-white/35",
    marcador: "border-transparent bg-ciano",
    marcadorPonto: "bg-tinta",
    marcadorVazio: "border-white/25",
    primario: "bg-white text-tinta hover:bg-white/90",
    primarioOff: "disabled:bg-white/10 disabled:text-white/35",
    secundario: "text-white/70 hover:text-white",
    pilula: "bg-white/10 text-white",
    aviso: "border-white/15",
    bloco: "border-white/10 bg-white/[0.06] backdrop-blur-xl",
    trilha: "bg-white/10",
    barraHoje: "bg-white/35",
    barraAporte: "bg-ciano",
    anel: "border-white/10",
    anelGiro: "border-t-ciano",
    passoOn: "bg-ciano",
    passoFeito: "bg-white/60",
    passoOff: "bg-white/20",
    foco: "focus-visible:outline-ciano",
  },
} as const;

type Pele = (typeof TONS)[Tom];

/**
 * O anel de foco de todo controle daqui: 2px, 2px afastado, sem animar — a cor
 * vem de `foco`, na pele.
 *
 * `outline`, e nao `ring`: o afastamento do `ring` é uma faixa pintada na cor
 * do `ring-offset` (branco, por padrao), e sobre o fundo escuro ela aparecia
 * como um aro branco colado ao botao branco — o anel some. O do `outline` é
 * vazio de verdade, e serve aos dois tons.
 *
 * Sem `focus:outline-none` junto: no Tailwind 4 ele zera a variavel do estilo
 * do contorno, e o `outline-2` do `focus-visible` herdaria esse "nenhum".
 */
const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2";

/** `50000` -> `50.000`. Sem centavos: aporte nao tem quebrado. */
function comSeparador(valor: number): string {
  return valor === 0 ? "" : valor.toLocaleString("pt-BR");
}

/**
 * Os valores de um toque, abaixo do campo.
 *
 * No celular, digitar "250000" é abrir o teclado numerico e contar zeros — e
 * contar zeros errado é o jeito mais comum de simular dez vezes o que se queria.
 * Os quatro atalhos cobrem a faixa comercial (`APORTE_MINIMO` a
 * `APORTE_MAXIMO`, em `lib/portal/simulacao.ts`), do piso para cima; o campo
 * continua aceitando qualquer valor.
 */
const VALORES_RAPIDOS = [
  { valor: APORTE_MINIMO, rotulo: "50 mil" },
  { valor: 100_000, rotulo: "100 mil" },
  { valor: 250_000, rotulo: "250 mil" },
  { valor: 500_000, rotulo: "500 mil" },
];

/**
 * Em que etapa a conversa esta.
 *
 * `calculando` existe por escolha de produto, e nao por necessidade tecnica: a
 * conta é instantanea. Sao tres segundos em que a tela mostra que esta fazendo
 * alguma coisa — o mesmo motivo pelo qual caixa eletronico demora a contar
 * dinheiro que ja contou.
 */
type Etapa = "contrato" | "valor" | "calculando" | "resultado";

/** Os pontos do alto. `calculando` nao é ponto: é o de `resultado` pulsando. */
const NOME_DO_PASSO: Record<Exclude<Etapa, "calculando">, string> = {
  contrato: "Contrato",
  valor: "Valor",
  resultado: "Resultado",
};

const DEMORA_DA_CONTA = 3000;

/** Quanto tempo o numero leva subindo ate o valor final. */
const DURACAO_DA_CONTAGEM = 800;

/**
 * O numero subindo ate o valor.
 *
 * Serve a leitura, e nao ao enfeite: o olho acompanha o valor crescendo e sabe
 * que aquilo acabou de ser calculado, sem precisar de um "novo!" escrito ao
 * lado. Quem pediu menos movimento no sistema recebe o valor direto — a
 * consulta de `prefers-reduced-motion` é a mesma que o resto do app respeita.
 */
function semMovimento(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Mouse ou trackpad, e nao dedo. É o que decide se o foco pode ir direto para
 * o campo do valor: no celular, focar o campo abre o teclado. So roda em
 * efeito, nunca na renderizacao — no servidor nao ha ponteiro nenhum.
 */
function ponteiroFino(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function useContagem(alvo: number, rodar: boolean): number {
  // O estado nasce em zero para a contagem ter de onde subir. Quem pediu menos
  // movimento nasce ja no valor — e o efeito abaixo fecha em um quadro.
  const [valor, setValor] = useState(() =>
    rodar && !semMovimento() ? 0 : alvo,
  );
  const anterior = useRef(0);

  useEffect(() => {
    if (!rodar) {
      anterior.current = alvo;
      return;
    }

    /*
     * Duracao zero em vez de um `setValor` direto: `setState` sincrono dentro
     * de efeito dispara renderizacao em cascata (e o lint recusa). Com um
     * quadro só, quem pediu menos movimento recebe o valor final sem animacao
     * nenhuma, pelo mesmo caminho de codigo.
     */
    const duracao = semMovimento() ? 0 : DURACAO_DA_CONTAGEM;
    const de = anterior.current;
    const inicio = performance.now();
    let quadro = 0;

    function passo(agora: number) {
      const t = duracao === 0 ? 1 : Math.min(1, (agora - inicio) / duracao);
      // Saida cubica: chega quase inteiro no primeiro terco e assenta no fim,
      // que é a curva de quem freia — e nao de quem para de repente.
      const suave = 1 - Math.pow(1 - t, 3);
      setValor(de + (alvo - de) * suave);
      if (t < 1) quadro = requestAnimationFrame(passo);
      else anterior.current = alvo;
    }

    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, rodar]);

  return rodar ? valor : alvo;
}

/** Os pontos de progresso do alto: onde se esta, o que ja passou, o que vem. */
function Passos({
  passos,
  atual,
  pulsando,
  t,
}: {
  passos: Exclude<Etapa, "calculando">[];
  atual: number;
  /** A conta esta rodando: o ponto da etapa atual respira. */
  pulsando: boolean;
  t: Pele;
}) {
  return (
    <ol
      aria-label="Etapas da simulação"
      className="flex items-center justify-center gap-2"
    >
      {/* A largura troca de uma vez, junto com a etapa que entra deslizando
          logo abaixo; so a cor tem transicao. Ja foi `transition-all` sobre a
          largura, e largura animada refaz o layout a cada quadro. `scaleX` no
          lugar dela achataria as pontas redondas da pilula no meio do
          caminho — e a mudanca de largura, colada ao deslize da etapa, nao se
          nota como salto. */}
      {passos.map((passo, i) => (
        <li
          key={passo}
          aria-current={i === atual ? "step" : undefined}
          className={`h-1.5 rounded-full transition-colors duration-150 ease-ui ${
            i === atual
              ? `w-8 ${t.passoOn} ${pulsando ? "animate-pulse" : ""}`
              : i < atual
                ? `w-2.5 ${t.passoFeito}`
                : `w-2.5 ${t.passoOff}`
          }`}
        >
          <span className="sr-only">{NOME_DO_PASSO[passo]}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Uma barra da comparacao: o rotulo a esquerda, o valor a direita e a trilha
 * embaixo, crescendo ate a proporcao dela (ver `barra-ate`). A de "hoje" é
 * apagada; a "com o aporte" leva o acento — a cor esta na barra, nunca no
 * texto.
 */
function BarraDeRenda({
  rotulo,
  valor,
  maximo,
  destaque = false,
  t,
}: {
  rotulo: string;
  valor: number;
  maximo: number;
  destaque?: boolean;
  t: Pele;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className={destaque ? `font-medium ${t.texto}` : t.apoio}>
          {rotulo}
        </span>
        <span
          className={`tabular-nums ${destaque ? `font-semibold ${t.texto}` : t.apoio}`}
        >
          {formatarMoedaCurta(valor)}
          <span className={t.apagado}>/mês</span>
        </span>
      </div>
      <div
        aria-hidden
        className={`mt-2 h-2 overflow-hidden rounded-full ${t.trilha}`}
      >
        <div
          className={`barra-ate h-full origin-left rounded-full ${
            destaque ? t.barraAporte : t.barraHoje
          }`}
          style={
            {
              "--preenchimento": maximo > 0 ? valor / maximo : 0,
            } as React.CSSProperties
          }
        />
      </div>
    </div>
  );
}

/**
 * O botao grande do pé de cada etapa.
 *
 * A resposta ao ponteiro é a `toque` do `globals.css`, a mesma de todo botao
 * do investidor: sobe 1px no hover, afunda 1px e encolhe para 98,5% no press.
 * A seta anda 3px no hover — so com o botao habilitado, e parada para quem
 * pediu menos movimento.
 */
function BotaoPrincipal({
  t,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { t: Pele }) {
  return (
    <button
      {...props}
      className={`toque group flex w-full items-center justify-center gap-2 rounded-full px-5 py-4 text-sm font-semibold disabled:cursor-not-allowed ${FOCO} ${t.foco} ${t.primario} ${t.primarioOff}`}
    >
      {children}
      <IconeSetaDireita className="h-4 w-4 transition-transform duration-[120ms] ease-ui group-hover:duration-150 motion-safe:group-enabled:group-hover:translate-x-[3px]" />
    </button>
  );
}

/**
 * O link discreto abaixo do botao: voltar, trocar, alterar.
 *
 * `py-3` e `mt-2`, e nao `py-2` e `mt-3`: o texto fica onde estava, e o alvo
 * de toque passa de 36px para 44px.
 */
function BotaoDiscreto({
  t,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { t: Pele }) {
  return (
    <button
      type="button"
      {...props}
      className={`toque mx-auto mt-2 block rounded-full px-4 py-3 text-sm font-medium ${FOCO} ${t.foco} ${t.secundario}`}
    >
      {children}
    </button>
  );
}

export function Simulador({
  contratos,
  tom = "claro",
  focoInicial = false,
}: {
  contratos: ContratoParaSimular[];
  tom?: Tom;
  /**
   * Abrir ja com o foco no campo do valor (so com ponteiro fino). Vale na aba
   * `/simulador`, que existe para receber esse numero. Na coluna do `/portal`
   * nao: o simulador fica no pé da coluna, e focar o campo na carga rolava a
   * pagina ate ele e tirava a pessoa do saldo, que é o que ela veio ver.
   */
  focoInicial?: boolean;
}) {
  const t = TONS[tom];
  const idCampo = useId();
  const idTitulo = useId();

  // Com um contrato só a pergunta "qual" nao existe, e o fluxo abre no valor.
  const escolheContrato = contratos.length > 1;
  const passos: Exclude<Etapa, "calculando">[] = escolheContrato
    ? ["contrato", "valor", "resultado"]
    : ["valor", "resultado"];

  const [escolhido, setEscolhido] = useState(0);
  const [aporte, setAporte] = useState(0);
  const [etapa, setEtapa] = useState<Etapa>(
    escolheContrato ? "contrato" : "valor",
  );
  const dialogo = useRef<HTMLDialogElement>(null);
  const relogio = useRef<number | undefined>(undefined);
  /**
   * A linha que `registrarSimulacao` gravou para o "Simular" atual, para o
   * clique em "Falar com comercial" marcar interesse nela. `null` enquanto o
   * registro nao voltou, ou quando ele falhou: ai o interesse simplesmente nao
   * é marcado, e a tela nao sabe nem precisa saber.
   */
  const simulacaoId = useRef<string | null>(null);

  // Sair da tela no meio da contagem nao pode deixar um `setState` marcado
  // para um componente que ja morreu.
  useEffect(() => () => window.clearTimeout(relogio.current), []);

  /*
   * O foco depois de cada troca de etapa — ver "O foco acompanha a etapa", no
   * topo.
   *
   * A troca é detectada comparando com a etapa vista por ultimo, e nao com uma
   * marca de "primeira vez": o Strict Mode roda o efeito duas vezes na
   * montagem, e uma marca dessas faria a segunda rodada parecer troca —
   * roubando o foco na carga da pagina.
   */
  const miolo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const etapaVista = useRef(etapa);

  useEffect(() => {
    const trocou = etapaVista.current !== etapa;
    etapaVista.current = etapa;

    if (etapa === "valor" && (trocou || focoInicial) && ponteiroFino()) {
      campo.current?.focus();
    } else if (trocou) {
      // So recolhe o foco que ficou orfao (o botao tocado sumiu com a etapa e
      // o foco caiu no `body`) ou que ainda esta aqui dentro. A ida para o
      // resultado vem de um relogio de 3 s: quem nesse meio-tempo foi pelo Tab
      // ate o sino nao pode ser puxado de volta.
      const ativo = document.activeElement;
      const orfao =
        !ativo || ativo === document.body || miolo.current?.contains(ativo);
      // Sem rolar: a etapa nova entra no mesmo lugar da anterior, e o foco
      // nao tem por que puxar a pagina.
      if (orfao) miolo.current?.focus({ preventScroll: true });
    }
  }, [etapa, focoInicial]);

  const contrato = contratos[escolhido] ?? contratos[0];
  const s = useMemo(() => simular({ contrato, aporte }), [contrato, aporte]);

  function calcular(evento: React.FormEvent) {
    evento.preventDefault();
    if (aporte <= 0) return;
    setEtapa("calculando");
    relogio.current = window.setTimeout(
      () => setEtapa("resultado"),
      DEMORA_DA_CONTA,
    );

    /*
     * Guarda a simulacao no servidor: quem simulou, quanto, sobre qual
     * contrato. É sinal para quem vende, e nao parte da resposta — a tela nao
     * espera por isso, e falha nenhuma aqui chega a ela. Daqui vai só a
     * pergunta; o servidor refaz a conta antes de gravar.
     */
    simulacaoId.current = null;
    registrarSimulacao({ contratoId: contrato.id, aporte })
      .then((resposta) => {
        simulacaoId.current = resposta.id;
      })
      .catch(() => {});
  }

  function voltarAoValor() {
    window.clearTimeout(relogio.current);
    setEtapa("valor");
  }

  const mensal = s.forma === "mensal";

  /*
   * O "a mais" da pilula, que muda com a forma: no mensal é a parcela nova que
   * entra na conta todo mes; no final, o rendimento que sai no vencimento. Nos
   * dois casos, o que existe por causa do aporte.
   */
  const oQueOAditivoTraz = mensal ? s.rendaMensal : s.retornoTotal;
  const destaque = mensal ? s.mensalTotal : s.capitalMaisRetorno;

  const mostrando = etapa === "resultado";
  const numeroPrincipal = useContagem(destaque, mostrando);
  const capitalContado = useContagem(s.capitalTotal, mostrando);

  /*
   * O quanto do caminho ate a proxima faixa ja foi andado. A barra mede o
   * degrau, e nao o capital total: uma barra que corre de zero ao infinito nao
   * diz nada, e esta responde exatamente o que se quer saber.
   */
  const rumoAProxima = s.proxima
    ? s.capitalTotal / (s.capitalTotal + s.proxima.falta)
    : 1;

  // O ponto aceso: `calculando` é o de `resultado`, pulsando.
  const passoAtual = passos.indexOf(etapa === "calculando" ? "resultado" : etapa);

  const digitado = comSeparador(aporte);

  return (
    <div className={`flex flex-1 flex-col ${t.moldura}`}>
      <Passos
        passos={passos}
        atual={passoAtual}
        pulsando={etapa === "calculando"}
        t={t}
      />

      {/* A `key` na etapa remonta o miolo a cada passo, e é isso que dispara
          a entrada deslizando.

          `tabIndex={-1}` para receber o foco depois da troca (ver o efeito
          acima), sem entrar na ordem do Tab; e sem anel, porque nao é
          controle — é o lugar para onde o foco volta. O nome do grupo é o
          titulo de cada etapa: um id só, porque uma etapa só existe por vez. */}
      <div
        key={etapa}
        ref={miolo}
        role="group"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className="flex flex-1 animate-deslizar flex-col outline-none"
      >
        {etapa === "contrato" ? (
          <>
            <section className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <h2
                id={idTitulo}
                className={`text-2xl font-semibold tracking-tight text-balance sm:text-3xl ${t.texto}`}
              >
                Em qual contrato?
              </h2>
              <p className={`mt-2 text-sm ${t.apoio}`}>
                O aporte entra no contrato que você já tem.
              </p>

              <ul className="mt-8 w-full space-y-2 text-left">
                {contratos.map((c, i) => {
                  const ativo = i === escolhido;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setEscolhido(i)}
                        className={`toque flex w-full items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${FOCO} ${t.foco} ${
                          ativo ? t.opcaoOn : t.opcaoOff
                        }`}
                      >
                        <span className="min-w-0">
                          <span
                            className={`block truncate font-semibold ${t.texto}`}
                          >
                            {c.empreendimento}
                          </span>
                          <span
                            className={`mt-0.5 block text-sm tabular-nums ${t.apoio}`}
                          >
                            {formatarMoedaCurta(c.capital)} ·{" "}
                            {formatarPercentual(c.taxa)} ao mês
                          </span>
                        </span>
                        {/* O marcador: anel vazio, ou cheio com um ponto no
                            meio quando é o escolhido. */}
                        <span
                          aria-hidden
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ease-ui ${
                            ativo ? t.marcador : t.marcadorVazio
                          }`}
                        >
                          {ativo && (
                            <span
                              className={`h-2 w-2 rounded-full ${t.marcadorPonto}`}
                            />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Verbo e objeto, e nao "Continuar": o botao confirma uma
                escolha, e o rotulo diz qual. */}
            <div className="mt-auto pt-4">
              <BotaoPrincipal
                type="button"
                t={t}
                onClick={() => setEtapa("valor")}
              >
                Usar este contrato
              </BotaoPrincipal>
            </div>
          </>
        ) : etapa === "valor" ? (
          <form onSubmit={calcular} className="flex flex-1 flex-col">
            <section className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <h2
                id={idTitulo}
                className={`text-2xl font-semibold tracking-tight text-balance sm:text-3xl ${t.texto}`}
              >
                Quanto você quer aportar?
              </h2>
              <p className={`mt-2 text-sm ${t.apoio}`}>
                No contrato do {contrato.empreendimento}
                {escolheContrato && (
                  <>
                    {" · "}
                    <button
                      type="button"
                      onClick={() => setEtapa("contrato")}
                      className={`rounded font-medium underline-offset-4 hover:underline ${FOCO} ${t.foco} ${t.texto}`}
                    >
                      Trocar
                    </button>
                  </>
                )}
              </p>

              <label htmlFor={idCampo} className="group mt-10 block w-full">
                <span className="sr-only">Valor do aporte</span>
                <span className="flex items-baseline justify-center gap-2">
                  <span className={`text-2xl font-semibold ${t.prefixo}`}>
                    R$
                  </span>
                  {/*
                   * `text` com `inputMode` numerico, e nao `type="number"`: o
                   * numerico do celular traz virgula e sinal, aceita "1e5" e
                   * mostra setinhas no desktop. Aqui só entram digitos, e a
                   * formatacao com ponto de milhar acontece a cada tecla.
                   *
                   * A largura acompanha o que foi digitado (`ch`), para o
                   * "R$" ficar colado ao numero e o par ficar centrado — um
                   * campo de largura cheia deixaria o prefixo numa ponta.
                   *
                   * Ja foi `autoFocus`, porque a etapa existe para receber
                   * este numero. Saiu porque valia em todo lugar: no celular
                   * abria o teclado por cima dos atalhos, e no /portal rolava
                   * a pagina ate o simulador na carga. O foco agora vem do
                   * efeito do topo, so com ponteiro fino.
                   *
                   * O "0" do placeholder nao é dica, é o numero vazio no
                   * lugar do numero: por isso nao leva reticencias.
                   */}
                  <input
                    ref={campo}
                    id={idCampo}
                    name="aporte"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0"
                    value={digitado}
                    onChange={(evento) => {
                      const digitos = evento.target.value.replace(/\D/g, "");
                      setAporte(Math.min(Number(digitos || 0), 999_999_999));
                    }}
                    style={{ width: `${Math.max(1, digitado.length)}ch` }}
                    className={`max-w-full min-w-0 border-0 bg-transparent p-0 text-[3.25rem] leading-none font-semibold tracking-[-0.03em] tabular-nums focus:outline-none sm:text-[3.75rem] ${t.campo}`}
                  />
                </span>

                {/* O fio sob o numero: é ele que diz "aqui se escreve", ja que
                    o campo nao tem caixa. Acende na cor de acao enquanto o
                    campo tem foco — é a borda deste campo, e por isso no tempo
                    de campo, 140ms. */}
                <span
                  aria-hidden
                  className={`mx-auto mt-4 block h-px w-40 transition-colors duration-[140ms] ease-ui ${t.fio}`}
                />
              </label>

              {/* Fora do `<label>`: botao dentro de rotulo repassaria o clique
                  para o campo e abriria o teclado a cada toque num atalho.

                  Grade de quatro casas iguais, e nao uma fila que quebra: no
                  celular os quatro nao cabiam numa linha e o ultimo caia
                  sozinho embaixo.

                  O `after` estica o alvo de toque para cima e para baixo ate
                  os 44px, sem mudar o desenho da pilula: o vao da grade é
                  so lateral, entao nao ha vizinho para o alvo invadir. */}
              <div
                role="group"
                aria-label="Valores sugeridos"
                className="mx-auto mt-8 grid w-full max-w-sm grid-cols-4 gap-2"
              >
                {VALORES_RAPIDOS.map(({ valor, rotulo }) => {
                  const marcado = aporte === valor;
                  return (
                    <button
                      key={valor}
                      type="button"
                      aria-pressed={marcado}
                      aria-label={`R$ ${rotulo}`}
                      onClick={() => setAporte(valor)}
                      className={`toque relative rounded-full border px-2 py-2 text-[0.8125rem] font-semibold whitespace-nowrap tabular-nums alvo-de-toque ${FOCO} ${t.foco} ${
                        marcado ? t.chipOn : t.chipOff
                      }`}
                    >
                      {rotulo}
                    </button>
                  );
                })}
              </div>

              {/*
               * Aqui havia a tarja ambar dizendo "Aportes de 50 mil a 1 milhao.
               * Fora dessa faixa, fale com o comercial". Saiu por pedido de
               * quem administra; nunca foi trava, entao remove-la nao muda
               * numero nenhum. `APORTE_MINIMO` e `APORTE_MAXIMO` continuam em
               * `lib/portal/simulacao.ts`, onde a regra de produto mora.
               */}
            </section>

            <div className="mt-auto pt-4">
              <BotaoPrincipal type="submit" t={t} disabled={aporte <= 0}>
                Simular aporte
              </BotaoPrincipal>
              {/* Sempre no fluxo, só escondido enquanto nao ha o que limpar:
                  se ele aparecesse e sumisse, o "Simular" pularia de lugar na
                  primeira tecla — e o dedo que ja ia para ele erraria. */}
              <BotaoDiscreto
                t={t}
                onClick={() => setAporte(0)}
                style={{ visibility: aporte > 0 ? "visible" : "hidden" }}
              >
                Limpar valor
              </BotaoDiscreto>
            </div>
          </form>
        ) : etapa === "calculando" ? (
          /*
           * A espera, na tela inteira: um anel girando e o que esta sendo
           * calculado. O ponto do alto pulsa junto. Os dois sao laco com
           * funcao — dizem que a conta corre — e o bloco de movimento
           * reduzido do `globals.css` os para.
           *
           * Sem `role="status"`: o foco chega aqui na troca de etapa, e o
           * grupo se anuncia pelo titulo. Com os dois, o leitor de tela
           * falava a mesma frase duas vezes.
           */
          <section className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <div aria-hidden className="relative h-24 w-24">
              <span
                className={`absolute inset-0 rounded-full border-2 ${t.anel}`}
              />
              <span
                className={`absolute inset-0 animate-spin rounded-full border-2 border-transparent [animation-duration:1.1s] ${t.anelGiro}`}
              />
            </div>
            <p id={idTitulo} className={`mt-8 text-lg font-semibold ${t.texto}`}>
              Calculando a sua simulação…
            </p>
            <p className={`mt-1 text-sm tabular-nums ${t.apoio}`}>
              Aporte de {formatarMoedaCurta(aporte)} no seu contrato
            </p>
          </section>
        ) : (
          <>
            {/*
             * Sem `aria-live`: o numero grande sobe contando, quadro a quadro,
             * e numa regiao viva cada quadro virava um anuncio. Quem ouve
             * recebe a resposta pelo titulo do grupo, que leva o valor final
             * escondido da tela; o numero que conta fica `aria-hidden`.
             */}
            <section className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <p id={idTitulo} className={`text-sm ${t.apoio}`}>
                {mensal
                  ? "Você passa a receber por mês"
                  : "Você recebe no vencimento"}
                <span className="sr-only">
                  : {formatarMoedaCurta(destaque)}
                </span>
              </p>

              {/* O numero é o elemento mais importante da tela, e o desenho
                  diz isso: o maior corpo do app, entrelinha colada. */}
              <p
                aria-hidden
                className={`mt-2 text-[3.25rem] leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-[3.75rem] ${t.texto}`}
              >
                {formatarMoedaCurta(numeroPrincipal)}
              </p>

              {/* Pilula neutra: diz o quanto mudou sem disputar tamanho com
                  o valor acima. */}
              <p className="mt-4 animate-aparecer">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8125rem] ${t.pilula}`}
                >
                  <span className="font-semibold tabular-nums">
                    +{formatarMoedaCurta(oQueOAditivoTraz)}
                    {mensal ? "/mês" : ""}
                  </span>
                  <span className={t.apoio}>com este aporte</span>
                </span>
              </p>

              {/* Quando a soma cruza uma faixa, quem sobe é o capital inteiro
                  — e é isso que faz o aporte valer mais do que ele mesmo. O
                  ponto em ouro é a unica cor da linha. */}
              {s.subiu && (
                <p
                  className={`mt-4 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm ${t.aviso} ${t.texto}`}
                >
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-ouro"
                  />
                  <span>
                    Sua participação sobe para{" "}
                    <span className="font-semibold tabular-nums">
                      {formatarPercentual(s.taxa)} ao mês
                    </span>
                    .
                  </span>
                </p>
              )}

              {/* A comparacao: a renda de hoje e a renda com o aporte, uma
                  sobre a outra. O degrau entre as barras é a resposta em
                  desenho. */}
              {mensal && (
                <div
                  className={`mt-8 w-full space-y-4 rounded-3xl border p-5 text-left ${t.bloco}`}
                >
                  <BarraDeRenda
                    rotulo="Hoje"
                    valor={s.mensalDoContrato}
                    maximo={s.mensalTotal}
                    t={t}
                  />
                  <BarraDeRenda
                    rotulo="Com o aporte"
                    valor={s.mensalTotal}
                    maximo={s.mensalTotal}
                    destaque
                    t={t}
                  />
                </div>
              )}

              <div className="mt-3 grid w-full gap-3 text-left sm:grid-cols-2">
                {/* De onde saiu o capital: a conta inteira, na ordem em que
                    ela acontece. */}
                <div className={`rounded-3xl border p-5 ${t.bloco}`}>
                  <p className={`text-sm ${t.apoio}`}>Capital</p>
                  {/* Tambem sobe contando: a tela ve a contagem, o leitor de
                      tela le o valor final. */}
                  <p
                    className={`mt-2 text-xl leading-none font-semibold tracking-tight tabular-nums ${t.texto}`}
                  >
                    <span aria-hidden>{formatarMoedaCurta(capitalContado)}</span>
                    <span className="sr-only">
                      {formatarMoedaCurta(s.capitalTotal)}
                    </span>
                  </p>
                  <p className={`mt-2 text-xs tabular-nums ${t.apoio}`}>
                    {formatarMoedaCurta(contrato.capital)} hoje +{" "}
                    {formatarMoedaCurta(aporte)}
                  </p>
                </div>

                <div className={`rounded-3xl border p-5 ${t.bloco}`}>
                  <p className={`text-sm ${t.apoio}`}>Participação</p>
                  <p className="mt-2 flex items-baseline gap-2">
                    <span
                      className={`text-xl leading-none font-semibold tracking-tight tabular-nums ${t.texto}`}
                    >
                      {formatarPercentual(s.taxa)}
                    </span>
                    <span className={`text-xs ${t.apoio}`}>ao mês</span>
                    {s.subiu && (
                      <span
                        className={`text-xs tabular-nums line-through ${t.apagado}`}
                      >
                        {formatarPercentual(contrato.taxa)}
                      </span>
                    )}
                  </p>

                  {/* Uma linha de 3px medindo o quanto falta do degrau
                      seguinte. Sem proxima faixa ela nao existe. */}
                  {s.proxima && (
                    <>
                      <div
                        aria-hidden
                        className={`mt-3 h-[3px] overflow-hidden rounded-full ${t.trilha}`}
                      >
                        <div
                          className={`barra-ate h-full origin-left rounded-full ${t.barraAporte}`}
                          style={
                            {
                              "--preenchimento": rumoAProxima,
                            } as React.CSSProperties
                          }
                        />
                      </div>
                      <p className={`mt-2 text-xs leading-relaxed ${t.apoio}`}>
                        Faltam{" "}
                        <span className={`font-semibold tabular-nums ${t.texto}`}>
                          {formatarMoedaCurta(s.proxima.falta)}
                        </span>{" "}
                        para{" "}
                        <span className={`font-semibold tabular-nums ${t.texto}`}>
                          {formatarPercentual(s.proxima.taxa)} ao mês
                        </span>
                        .
                      </p>
                    </>
                  )}
                </div>
              </div>
            </section>

            <div className="mt-auto pt-4">
              <BotaoPrincipal
                type="button"
                t={t}
                onClick={() => dialogo.current?.showModal()}
              >
                Quero aportar {formatarMoedaCurta(aporte)}
              </BotaoPrincipal>
              {/* A volta ao campo. Sem ela, mudar o valor exigiria recarregar
                  a pagina — e simulador que nao aceita segunda tentativa nao
                  é simulador. */}
              <BotaoDiscreto t={t} onClick={voltarAoValor}>
                Alterar valor
              </BotaoDiscreto>
            </div>
          </>
        )}
      </div>

      <DialogoDeAporte
        dialogo={dialogo}
        // "Falar com comercial" depois do resultado: a simulacao virou
        // intencao, e isso fica marcado na linha dela.
        aoAceitar={() => {
          const id = simulacaoId.current;
          if (id) registrarInteresse(id).catch(() => {});
        }}
      />
    </div>
  );
}
