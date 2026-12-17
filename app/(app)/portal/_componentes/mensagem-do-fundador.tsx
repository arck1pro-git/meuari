"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  CAPA_DO_FUNDADOR,
  COOKIE_DO_FUNDADOR,
  DIAS_DO_COOKIE_DO_FUNDADOR,
  MILISSEGUNDOS_DO_BALAO,
  ROSTO_DO_FUNDADOR,
  type EstadoDoFundador,
} from "@/lib/portal/fundador";
import {
  IconeDeNovo,
  IconeExpandir,
  IconeFechar,
  IconeMinimizar,
  IconePausa,
  IconePlay,
  IconeSemSom,
  IconeSom,
  IconeVoltarDez,
} from "./icones";

/** Avisa a propria aba que a pessoa abriu o video: o `storage` só avisa as
    outras abas. */
const EVENTO_FUNDADOR_VISTO = "amaan:fundador-visto";

/*
 * **Quem ja abriu o video, deste lado.** O cookie decide no servidor, mas ha
 * dois casos em que o servidor manda o balao a quem ja abriu:
 *
 * - o voltar do navegador: o Next reaproveita a pagina que guardou antes do
 *   toque. O `localStorage` resolve, e o conjunto `vistas`, na memoria do
 *   modulo, cobre o aparelho sem armazenamento enquanto a aba vive;
 * - o Safari, que corta para 7 dias o cookie escrito por script. O
 *   `localStorage` dura mais, e quando ele diz que sim a peça regrava o cookie.
 *
 * Na carga, o servidor e a hidratacao dizem "nao visto" (`useSyncExternalStore`
 * com `false` no servidor). O balao só nasce depois, num relogio, entao o
 * aparelho que sabe o contrario nunca chega a mostra-lo.
 */
const vistas = new Set<number>();
const chaveLocal = (ano: number) => `amaan:fundador:${ano}`;

function jaVisto(ano: number) {
  if (vistas.has(ano)) return true;
  try {
    return localStorage.getItem(chaveLocal(ano)) === "1";
  } catch {
    // Navegacao privada antiga, ou armazenamento bloqueado: vale o cookie.
    return false;
  }
}

function assinarVisto(aviso: () => void) {
  window.addEventListener(EVENTO_FUNDADOR_VISTO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO_FUNDADOR_VISTO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

/** O cookie que o servidor le. Ver `lib/portal/fundador.ts`. */
function gravarCookie(ano: number) {
  const seguro = location.protocol === "https:" ? "; secure" : "";
  const idade = DIAS_DO_COOKIE_DO_FUNDADOR * 24 * 60 * 60;
  document.cookie = `${COOKIE_DO_FUNDADOR}=${ano}; path=/; max-age=${idade}; samesite=lax${seguro}`;
}

/** A pessoa abriu o video: lembra nos tres lugares, e o balao nao volta. */
function marcarVisto(ano: number) {
  vistas.add(ano);
  try {
    localStorage.setItem(chaveLocal(ano), "1");
  } catch {
    // Sem armazenamento, o cookie e a memoria da pagina bastam.
  }
  gravarCookie(ano);
  window.dispatchEvent(new Event(EVENTO_FUNDADOR_VISTO));
}

/** Algo cobre a pagina: a retrospectiva, ou outro `<dialog>` aberto. */
function haDialogoAberto() {
  return document.querySelector("dialog[open]") !== null;
}

/** `85.8` vira "1:25". */
function tempo(segundos: number) {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Leva a barra ao ponto `t`, direto no elemento: ela anda a cada quadro
 * enquanto o video toca, e passar isso pelo estado do React redesenharia o
 * palco sessenta vezes por segundo. `--progresso` pinta o trilho ate o ponto
 * (ver `.barra-do-video` no `globals.css`).
 */
function pintarBarra(barra: HTMLInputElement | null, t: number, duracao: number) {
  if (!barra || !Number.isFinite(duracao) || duracao <= 0) return;
  barra.value = String(t);
  barra.style.setProperty("--progresso", `${Math.min(100, (t / duracao) * 100)}%`);
}

/** Sai da tela cheia, se o video estiver nela. */
function sairDaTelaCheia() {
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
  };
  if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {});
  else if (doc.webkitFullscreenElement) doc.webkitExitFullscreen?.();
}

/**
 * A mensagem do fundador num botao flutuante (pedido de 17/12/2026: "deixa o
 * video do fabricio só em um botao flutuante no canto inferior direito com um
 * balao quando a pessoa acessar que sai em 4s dizendo: temos uma mensagem pra
 * você"). Até entao o video tomava o lugar do grafico; agora a pagina fica
 * como é, e a mensagem espera no canto.
 *
 * - **O botao** é o rosto do Fabricio num aro dourado, preso no canto de baixo,
 *   a direita, no celular e na mesa. Uma peça só na pagina, fora das duas
 *   formas.
 * - **O balao** "Temos uma mensagem pra você" sai do botao na chegada e some
 *   em `MILISSEGUNDOS_DO_BALAO` (4 s). Só enquanto a pessoa nao abriu o video
 *   (`avisar`, o cookie), e só quando ha alguem olhando: com a retrospectiva
 *   aberta por cima, ou a aba escondida, ele espera.
 * - **O toque** abre o video num painel acima do botao, tocando e com som — o
 *   toque é o gesto que o navegador pede para tocar com som. Fechar (o X do
 *   painel, o proprio botao ou o Esc) pausa e guarda o ponto; abrir de novo
 *   continua de onde parou.
 *
 * `estado` nulo — fora da epoca, ou sem o video no Storage — nao desenha nada.
 * `?fundador` no endereco abre o painel na chegada, sem som, que é como o
 * navegador deixa um video tocar sem toque.
 */
export function MensagemDoFundador({ estado }: { estado: EstadoDoFundador | null }) {
  if (estado === null) return null;
  return <BotaoFlutuante ano={estado.ano} avisar={estado.avisar} video={estado.video} />;
}

/** O que o balao esta fazendo: nada, à vista, ou saindo (a animacao de
    saida termina antes de ele sair da arvore). */
type Balao = "fora" | "dentro" | "saindo";

function BotaoFlutuante({
  ano,
  avisar,
  video,
}: {
  ano: number;
  avisar: boolean;
  video: string;
}) {
  const rever = useSearchParams().has("fundador");
  const visto = useSyncExternalStore(assinarVisto, () => jaVisto(ano), () => false);
  // O painel esta aberto. O `?fundador` o abre na chegada.
  const [aberto, setAberto] = useState(rever);
  // O painel ja abriu alguma vez: fica montado, escondido, para continuar
  // de onde parou.
  const [montado, setMontado] = useState(rever);
  // Aberto pelo toque, toca com som; pelo endereco, sem.
  const [comSom, setComSom] = useState(false);
  // O video nao carregou (o arquivo do ano faltou no Storage, ou a rede
  // caiu): o botao some, porque nao ha o que mostrar.
  const [semVideo, setSemVideo] = useState(false);
  const [balao, setBalao] = useState<Balao>("fora");
  const botao = useRef<HTMLButtonElement>(null);
  const idDoPainel = useId();

  const deveAvisar = avisar && !visto && !rever && !semVideo;

  // Aberto pelo endereco: tambem conta como visto.
  useEffect(() => {
    if (rever) marcarVisto(ano);
  }, [rever, ano]);

  // O servidor mandou o balao a quem o aparelho diz que ja abriu: o cookie
  // venceu (o Safari o corta em 7 dias). Regravado, a proxima carga ja vem
  // sem o balao.
  useEffect(() => {
    if (avisar && visto) gravarCookie(ano);
  }, [avisar, visto, ano]);

  /*
   * O balao: espera a pagina estar à vista e sem nada por cima — a
   * retrospectiva abre num `<dialog>` na primeira visita da epoca —, entra um
   * instante depois do botao e sai em 4 s. Tudo em relogios: o estado nunca
   * muda dentro do proprio efeito.
   */
  useEffect(() => {
    if (!deveAvisar) return;
    const relogios: number[] = [];
    let comecou = false;

    function tentar() {
      if (comecou || document.visibilityState !== "visible" || haDialogoAberto()) return;
      comecou = true;
      dialogos.disconnect();
      document.removeEventListener("visibilitychange", tentar);
      relogios.push(
        window.setTimeout(() => {
          setBalao("dentro");
          relogios.push(
            window.setTimeout(() => {
              setBalao("saindo");
              relogios.push(window.setTimeout(() => setBalao("fora"), 260));
            }, MILISSEGUNDOS_DO_BALAO),
          );
        }, 700),
      );
    }

    // Um `<dialog>` que fecha muda o atributo `open`.
    const dialogos = new MutationObserver(tentar);
    dialogos.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    document.addEventListener("visibilitychange", tentar);
    tentar();

    return () => {
      dialogos.disconnect();
      document.removeEventListener("visibilitychange", tentar);
      relogios.forEach((r) => window.clearTimeout(r));
    };
  }, [deveAvisar]);

  function abrir() {
    setComSom(true);
    setMontado(true);
    setAberto(true);
    marcarVisto(ano);
  }

  function fechar() {
    sairDaTelaCheia();
    setAberto(false);
    // O foco volta ao botao, de onde a pessoa abriu, ja: ele esta sempre na
    // tela, e um quadro depois poderia roubar o foco de uma reabertura.
    botao.current?.focus({ preventScroll: true });
  }

  if (semVideo) return null;

  const balaoAVista = balao !== "fora" && deveAvisar && !aberto;

  return (
    <>
      {montado && (
        <div
          id={idDoPainel}
          hidden={!aberto}
          className="fundador-painel fixed right-4 bottom-[calc(max(2rem,calc(env(safe-area-inset-bottom)_+_1rem))_+_4.5rem)] z-50 w-[min(20rem,calc(100vw_-_2rem),calc((100dvh_-_9rem)_*_9_/_16))] lg:right-6 lg:bottom-[7rem]"
        >
          <Reprodutor
            video={video}
            ativo={aberto}
            comSom={comSom}
            onFechar={fechar}
            onSemVideo={() => {
              sairDaTelaCheia();
              setSemVideo(true);
            }}
          />
        </div>
      )}

      <div className="fixed right-4 bottom-[max(2rem,calc(env(safe-area-inset-bottom)_+_1rem))] z-40 lg:right-6 lg:bottom-10">
        <div className="fundador-surge relative">
          {balaoAVista && (
            // Um atalho do dedo, e nao um botao: o botao ao lado faz o mesmo
            // e é o que o teclado e o leitor de tela encontram.
            <div
              aria-hidden
              onClick={abrir}
              data-saindo={balao === "saindo" || undefined}
              className="fundador-balao absolute top-1/2 right-full mr-3 flex -translate-y-1/2 cursor-pointer items-center gap-2 rounded-2xl border border-tinta/[0.08] bg-white py-2.5 pr-3.5 pl-3 text-[0.875rem] leading-none font-semibold whitespace-nowrap text-tinta shadow-[0_14px_36px_-12px_rgba(0,20,73,0.4)] lg:border-m-tinta/10 lg:bg-m-painel-alto lg:text-m-texto"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ouro" />
              Temos uma mensagem pra você
              {/* A ponta do balao, apontando para o botao. */}
              <span className="absolute top-1/2 -right-[7px] h-3 w-3 -translate-y-1/2 rotate-45 border-t border-r border-tinta/[0.08] bg-white lg:border-m-tinta/10 lg:bg-m-painel-alto" />
            </div>
          )}

          <button
            ref={botao}
            type="button"
            onClick={aberto ? fechar : abrir}
            aria-expanded={aberto}
            aria-controls={montado ? idDoPainel : undefined}
            aria-label={
              aberto ? "Fechar a mensagem do fundador" : "Ver a mensagem do nosso fundador"
            }
            className="toque relative block h-15 w-15 rounded-full bg-linear-to-br from-[#f0c991] via-[#caa063] to-[#af8951] p-[3px] shadow-[0_14px_32px_-10px_rgba(0,20,73,0.5)]"
          >
            {/* Arquivo de `public/`, atras do proxy: `<img>`, e nao `next/image`. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ROSTO_DO_FUNDADOR}
              alt=""
              width={60}
              height={60}
              className="h-full w-full rounded-full border-2 border-white object-cover"
            />
            <span
              aria-hidden
              className="absolute -bottom-0.5 -left-0.5 grid h-6 w-6 place-items-center rounded-full bg-tinta text-white ring-2 ring-white"
            >
              {aberto ? (
                <IconeFechar className="h-3 w-3" />
              ) : (
                <IconePlay className="h-2.5 w-2.5 translate-x-px" />
              )}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}

/** Quanto o "voltar" recua. */
const SEGUNDOS_DO_VOLTAR = 10;

/** Quanto esperar a tela cheia do sistema antes de ampliar por cima da
    pagina: a de verdade responde bem antes disso. */
const ESPERA_DA_TELA_CHEIA = 1200;

/** Os botoes redondos do palco: vidro escuro sobre qualquer quadro. Quem usa
    diz a posicao e o tamanho. */
const VIDRO_DO_PALCO =
  "toque alvo-de-toque pointer-events-auto grid shrink-0 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md hover:bg-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white";

/** Os do pe, numa linha. */
const BOTAO_DO_PE = `${VIDRO_DO_PALCO} relative h-9 w-9`;

/**
 * O video, no painel acima do botao.
 *
 * **Toca quando o painel abre** e pausa quando fecha, guardando o ponto. Pausa
 * tambem com a aba escondida, com o app em segundo plano e com um `<dialog>`
 * aberto por cima, e volta sozinho quando o caminho fica livre, se a pessoa
 * nao tinha pausado.
 *
 * **Os controles (pedidos de 17/12/2026: "uma barrinha para mover ou pausar";
 * "podendo expandir, minimizar, pausar, voltar").** No alto, "Uma mensagem de
 * nosso fundador" e o X, que fecha o painel. No pe, numa linha, para nao
 * cobrir a legenda gravada: tocar e pausar, voltar dez segundos, a barra do
 * tempo — um `<input type="range">` de verdade, com teclado e leitor de tela
 * de graça —, o relogio, o som e a tela cheia. Nada de `controls` nativos, que
 * mudam de cara em cada navegador e trariam download.
 *
 * **Expandir e minimizar** é a tela cheia do proprio palco, com os mesmos
 * controles. O iPhone nao poe um elemento em tela cheia, só o video: la vale o
 * reprodutor do sistema, que sai pelo proprio botao dele.
 */
function Reprodutor({
  video: endereco,
  ativo,
  comSom,
  onFechar,
  onSemVideo,
}: {
  video: string;
  ativo: boolean;
  comSom: boolean;
  onFechar: () => void;
  onSemVideo: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const palco = useRef<HTMLElement>(null);
  const barra = useRef<HTMLInputElement>(null);
  const botaoDeTocar = useRef<HTMLButtonElement>(null);
  const titulo = useId();

  /*
   * "A pessoa quer que toque?" — diferente de "esta tocando": a pausa do
   * painel fechado, da aba escondida ou do dialogo por cima é do sistema, e
   * volta sozinha; a pausa pelo toque é da pessoa, e só ela desfaz. O `ref` é
   * o que os ouvintes leem; o estado é o que desenha o botao.
   */
  const [querTocar, definirQuer] = useState(true);
  const quer = useRef(querTocar);
  const ativoAgora = useRef(ativo);
  const avaliar = useRef<() => void>(() => {});

  const [tocando, setTocando] = useState(false);
  const [som, setSom] = useState(comSom);
  // Na tela cheia do sistema.
  const [cheia, setCheia] = useState(false);
  // Ampliado por cima da pagina: onde o navegador recusa a tela cheia (o
  // navegador embutido de um app, uma permissao negada).
  const [ampliado, setAmpliado] = useState(false);

  // Abrir o painel de novo é pedir o video: toca, mesmo que estivesse
  // pausado; fecha-lo tira da tela ampliada. Ajuste na propria
  // renderizacao, como o React recomenda para estado que segue uma prop, e
  // nao num efeito.
  const [ativoAntes, setAtivoAntes] = useState(ativo);
  if (ativo !== ativoAntes) {
    setAtivoAntes(ativo);
    if (ativo) definirQuer(true);
    else setAmpliado(false);
  }
  const [terminou, setTerminou] = useState(false);
  const [duracao, setDuracao] = useState(0);
  // O segundo inteiro, para o relogio do pe: muda uma vez por segundo.
  const [segundo, setSegundo] = useState(0);
  // O dedo esta na barra: o quadro nao a puxa de volta para o video.
  const arrastando = useRef(false);

  useEffect(() => {
    const v = video.current;
    const caixa = palco.current;
    if (!v || !caixa) return;

    // O `muted` do JSX nem sempre chega ao atributo; o celular confere a
    // propriedade na hora do `play`.
    v.muted = !som;

    function decidir() {
      const v = video.current;
      if (!v) return;
      const livre =
        ativoAgora.current && document.visibilityState === "visible" && !haDialogoAberto();
      if (livre && quer.current && v.paused && !v.ended) {
        v.play().catch((erro: unknown) => {
          // `AbortError` é a pausa que chegou antes do play terminar; nao é
          // recusa.
          if (erro instanceof DOMException && erro.name === "AbortError") return;
          // Com som, o navegador pode recusar (o toque se perdeu no caminho,
          // ou o `?fundador` sem toque nenhum): tenta mudo, que ele sempre
          // deixa, e o alto-falante fica a um toque.
          if (!v.muted) {
            v.muted = true;
            setSom(false);
            v.play().catch(() => definirQuer(false));
            return;
          }
          definirQuer(false);
        });
      } else if (!livre && !v.paused) {
        v.pause();
      }
    }

    avaliar.current = decidir;

    // Um `<dialog>` que abre ou fecha muda o atributo `open`.
    const dialogos = new MutationObserver(decidir);
    dialogos.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    document.addEventListener("visibilitychange", decidir);

    // A tela cheia entra e sai tambem pelo Esc e pelos gestos do sistema.
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const mudouTela = () => {
      const naTelaCheia = (doc.fullscreenElement ?? doc.webkitFullscreenElement) === caixa;
      setCheia(naTelaCheia);
      // A tela cheia que chegou depois da espera desfaz a ampliada.
      if (naTelaCheia) setAmpliado(false);
    };
    document.addEventListener("fullscreenchange", mudouTela);
    document.addEventListener("webkitfullscreenchange", mudouTela);

    decidir();

    return () => {
      avaliar.current = () => {};
      dialogos.disconnect();
      document.removeEventListener("visibilitychange", decidir);
      document.removeEventListener("fullscreenchange", mudouTela);
      document.removeEventListener("webkitfullscreenchange", mudouTela);
      v.pause();
    };
    // `som` só vale na montagem: depois, quem o muda é o alto-falante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A vontade mudou (o toque): os ouvintes passam a ler a nova, e a decisao é
  // refeita na hora.
  useEffect(() => {
    quer.current = querTocar;
    avaliar.current();
  }, [querTocar]);

  /*
   * O painel abriu ou fechou. Fechado, pausa na hora. Aberto, o video que
   * tinha chegado ao fim recomeça, e o foco vem para o tocar e pausar, onde a
   * pessoa esta — menos na abertura pelo endereco, que ninguem pediu com o
   * teclado.
   */
  const primeiraVez = useRef(true);
  useEffect(() => {
    const naMontagem = primeiraVez.current;
    primeiraVez.current = false;
    ativoAgora.current = ativo;
    const v = video.current;
    if (!ativo) {
      v?.pause();
      return;
    }
    if (v?.ended) v.currentTime = 0;
    if (!naMontagem || comSom) botaoDeTocar.current?.focus({ preventScroll: true });
    avaliar.current();
    // `comSom` só diz como o painel abriu na montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo]);

  // Enquanto toca, a barra anda a cada quadro; o `timeupdate` sozinho vem
  // quatro vezes por segundo, e a barra andaria aos saltos.
  useEffect(() => {
    if (!tocando) return;
    let quadro = 0;
    const passo = () => {
      const v = video.current;
      if (v && !arrastando.current) {
        pintarBarra(barra.current, v.currentTime, v.duration);
        setSegundo(Math.floor(v.currentTime));
      }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);

  function alternar() {
    const v = video.current;
    if (!v) return;
    if (terminou) {
      v.currentTime = 0;
      setTerminou(false);
    }
    if (v.paused) {
      definirQuer(true);
      v.play().catch(() => definirQuer(false));
    } else {
      definirQuer(false);
      v.pause();
    }
  }

  function alternarSom() {
    const v = video.current;
    if (!v) return;
    const ligado = !som;
    v.muted = !ligado;
    setSom(ligado);
    // Ligar o som num video parado é pedir para ouvir: toca.
    if (ligado && v.paused && !v.ended) {
      definirQuer(true);
      v.play().catch(() => definirQuer(false));
    }
  }

  /** A barra foi arrastada (ou andou pelo teclado, ou o "voltar"): o video
      vai junto. */
  function irPara(t: number) {
    const v = video.current;
    if (!v) return;
    v.currentTime = t;
    pintarBarra(barra.current, t, v.duration);
    setSegundo(Math.floor(t));
    // Voltar depois do fim tira o "assistir de novo".
    if (terminou && t < v.duration) setTerminou(false);
  }

  function voltar() {
    const v = video.current;
    if (v) irPara(Math.max(0, v.currentTime - SEGUNDOS_DO_VOLTAR));
  }

  /**
   * Expandir e minimizar: a tela cheia do palco; no iPhone, a do proprio
   * video; e, onde o navegador recusa as duas, o palco ampliado por cima da
   * pagina.
   */
  function alternarTelaCheia() {
    const caixa = palco.current as (HTMLElement & { webkitRequestFullscreen?: () => void }) | null;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!caixa || !v) return;
    if (cheia) {
      sairDaTelaCheia();
    } else if (ampliado) {
      setAmpliado(false);
    } else if (caixa.requestFullscreen) {
      // Recusado, ou sem resposta: o navegador embutido de alguns apps deixa
      // o pedido pendurado, sem aceitar nem recusar. Passado o tempo de uma
      // tela cheia de verdade, amplia por cima da pagina.
      let respondeu = false;
      caixa.requestFullscreen().then(
        () => (respondeu = true),
        () => {
          respondeu = true;
          setAmpliado(true);
        },
      );
      window.setTimeout(() => {
        if (!respondeu && !document.fullscreenElement) setAmpliado(true);
      }, ESPERA_DA_TELA_CHEIA);
    } else if (caixa.webkitRequestFullscreen) {
      caixa.webkitRequestFullscreen();
    } else if (v.webkitEnterFullscreen) {
      v.webkitEnterFullscreen();
    } else {
      setAmpliado(true);
    }
  }

  /** O dedo (ou o mouse) pegou a barra; solta em qualquer lugar da tela. */
  function pegarBarra() {
    arrastando.current = true;
    const soltar = () => {
      arrastando.current = false;
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
  }

  const parado = terminou || (!querTocar && !tocando);
  const grande = cheia || ampliado;

  return (
    // Ampliado, o palco vai para o meio de um veu que cobre a pagina; no
    // painel, este invólucro nao existe para o layout (`contents`).
    <div
      data-lenis-prevent={ampliado || undefined}
      className={
        ampliado ? "fixed inset-0 z-50 grid place-items-center bg-black/85 p-3 sm:p-6" : "contents"
      }
    >
      <section
        ref={palco}
        aria-labelledby={titulo}
        // O Esc desfaz o maior passo: tira da tela ampliada, ou fecha o painel.
        // Na tela cheia, quem o pega é o navegador, que só sai dela.
        onKeyDown={(evento) => {
          if (evento.key !== "Escape" || cheia) return;
          if (ampliado) setAmpliado(false);
          else onFechar();
        }}
        className={`relative isolate aspect-[9/16] overflow-hidden rounded-3xl bg-tinta shadow-[0_24px_60px_-18px_rgba(0,20,73,0.6)] [&:fullscreen]:rounded-none ${
          ampliado ? "h-full max-w-full" : "w-full"
        }`}
      >
        {/*
         * Os lados, quando a caixa é mais larga que o video (a tela cheia
         * deitada): a propria capa, desfocada e escurecida, e nao uma cor
         * chapada. Sai do arquivo de `public/`, que o proxy guarda — por isso
         * `<img>`, e nao `next/image`, cujo otimizador buscaria sem o cookie da
         * sessao.
         */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={CAPA_DO_FUNDADOR}
          alt=""
          aria-hidden
          className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover opacity-70 blur-2xl"
        />

        <video
          ref={video}
          src={endereco}
          poster={CAPA_DO_FUNDADOR}
          playsInline
          preload="auto"
          disablePictureInPicture
          onPlay={() => {
            setTocando(true);
            setTerminou(false);
          }}
          onPause={() => setTocando(false)}
          onLoadedMetadata={(evento) => {
            const d = evento.currentTarget.duration;
            setDuracao(Number.isFinite(d) ? d : 0);
          }}
          onTimeUpdate={(evento) => {
            const v = evento.currentTarget;
            if (!arrastando.current) {
              pintarBarra(barra.current, v.currentTime, v.duration);
              setSegundo(Math.floor(v.currentTime));
            }
          }}
          onEnded={() => {
            setTerminou(true);
            definirQuer(false);
          }}
          // Sem video nao ha o que assistir: o botao some, em vez de um painel
          // parado.
          onError={onSemVideo}
          // Inteiro dentro da caixa, sem corte, em qualquer proporcao: a do
          // painel e a da tela cheia, deitada ou em pe.
          className="absolute inset-0 h-full w-full object-contain"
        />

        {/* O toque no video: pausa, retoma ou recomeça, como num reel. Um
            atalho do dedo, e nao um botao: o do pe faz o mesmo e é o que o
            teclado e o leitor de tela encontram. */}
        <div onClick={alternar} className="absolute inset-0 grid cursor-pointer place-items-center">
          {parado && (
            <span
              aria-hidden
              className="grid h-14 w-14 animate-abrir place-items-center rounded-full bg-black/45 text-white backdrop-blur-md"
            >
              {terminou ? (
                <IconeDeNovo className="h-6 w-6" />
              ) : (
                <IconePlay className="h-6 w-6 translate-x-[2px]" />
              )}
            </span>
          )}
        </div>

        {/* O alto escurece para o titulo e o X se lerem sobre qualquer quadro. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-linear-to-b from-black/55 to-transparent"
        />

        {/* O que foi pedido: escrito no canto, por cima do video. */}
        <p
          id={titulo}
          className="pointer-events-none absolute top-3.5 left-3.5 inline-flex items-center gap-2 text-[0.75rem] leading-none font-semibold text-white"
        >
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ouro" />
          Uma mensagem de nosso fundador
        </p>

        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar o vídeo"
          className={`${VIDRO_DO_PALCO} absolute top-2 right-2 h-8 w-8`}
        >
          <IconeFechar className="h-3.5 w-3.5" />
        </button>

        {/* O pe escurece para os controles se lerem sobre qualquer quadro. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-black/70 via-black/30 to-transparent"
        />

        {/* O pe do palco, numa linha, abaixo da legenda gravada. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 px-2.5 pb-2.5">
          <button
            ref={botaoDeTocar}
            type="button"
            onClick={alternar}
            aria-label={
              terminou ? "Assistir de novo" : tocando ? "Pausar o vídeo" : "Tocar o vídeo"
            }
            className={BOTAO_DO_PE}
          >
            {terminou ? (
              <IconeDeNovo className="h-3.5 w-3.5" />
            ) : tocando ? (
              <IconePausa className="h-3.5 w-3.5" />
            ) : (
              <IconePlay className="h-3.5 w-3.5 translate-x-px" />
            )}
          </button>

          <button
            type="button"
            onClick={voltar}
            disabled={duracao === 0}
            aria-label={`Voltar ${SEGUNDOS_DO_VOLTAR} segundos`}
            title={`Voltar ${SEGUNDOS_DO_VOLTAR} segundos`}
            className={`${BOTAO_DO_PE} disabled:opacity-50`}
          >
            <IconeVoltarDez className="h-3.5 w-3.5" />
          </button>

          <input
            ref={barra}
            type="range"
            min={0}
            // Antes de o video carregar nao ha duracao: a barra espera, apagada.
            max={duracao || 1}
            step="any"
            defaultValue={0}
            disabled={duracao === 0}
            aria-label="Tempo do vídeo"
            aria-valuetext={`${tempo(segundo)} de ${tempo(duracao)}`}
            onPointerDown={pegarBarra}
            onChange={(evento) => irPara(Number(evento.currentTarget.value))}
            className="barra-do-video pointer-events-auto mx-1 min-w-0 flex-1"
          />
          <span className="shrink-0 text-[0.6875rem] leading-none font-medium text-white tabular-nums">
            {tempo(segundo)}
            {/* No painel estreito o total ocupa lugar da barra; na tela cheia
                ele cabe. */}
            {duracao > 0 && grande && <span className="text-white/55"> / {tempo(duracao)}</span>}
          </span>

          <button
            type="button"
            onClick={alternarSom}
            // Rotulo fixo com `aria-pressed`: o leitor de tela diz "Som,
            // pressionado" ou "nao pressionado", e o rotulo nao briga com o
            // estado.
            aria-label="Som"
            aria-pressed={som}
            className={BOTAO_DO_PE}
          >
            {som ? <IconeSom className="h-3.5 w-3.5" /> : <IconeSemSom className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={alternarTelaCheia}
            aria-label={grande ? "Minimizar" : "Expandir"}
            title={grande ? "Minimizar" : "Expandir"}
            className={BOTAO_DO_PE}
          >
            {grande ? (
              <IconeMinimizar className="h-3.5 w-3.5" />
            ) : (
              <IconeExpandir className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
