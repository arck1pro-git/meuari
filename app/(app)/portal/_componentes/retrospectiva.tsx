"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ITENS_DA_VIAGEM,
  veiculoDoRendimento,
  viagemDoRendimento,
  type Viagem,
  type Veiculo,
} from "@/lib/portal/equivalencias";
import { formatarMoedaCurta, formatarPercentual, MESES } from "@/lib/portal/formato";
import {
  TELAS_DA_RETROSPECTIVA,
  type ChaveDaTela,
  type ComparativoDoAno,
  type IndiceDoAno,
  type MesDaRetrospectiva,
  type Retrospectiva as DadosDaRetrospectiva,
} from "@/lib/portal/retrospectiva";
import { registrarAberturaDaRetrospectiva, registrarTelaDaRetrospectiva } from "../acoes";
import { EVENTO_ABRIR_RETROSPECTIVA } from "./botao-retrospectiva";
import { IconeBaixar, IconeFechar, IconeSemSom, IconeSom } from "./icones";
import { pontosDoAno } from "./retrospectiva-cartao";
import { duracaoDoVoo, Globo } from "./retrospectiva-globo";
import {
  caixaNoPalco,
  COLUNAS_DOS_DIAS,
  Enxame,
  formacaoDasColunas,
  formacaoDaPoeira,
  formacaoDoAnelDoSimbolo,
  formacaoDoAno,
  formacaoDoDisco,
  formacaoDosDias,
  geometriaDasColunas,
  ONDA,
  Pontos,
  TelaDoEnxame,
  type Formacao,
} from "./retrospectiva-pontos";
import { DesenhoDoVeiculo } from "./retrospectiva-veiculos";
import {
  abrirSom,
  alternarSom,
  destravarSom,
  esconderSom,
  fecharSom,
  pausarSom,
  soar,
  somLigado,
} from "./retrospectiva-som";
import { noRitmo, PausaDaRetrospectiva, RITMO, useAnimacao } from "./retrospectiva-tempo";

/**
 * A retrospectiva do ano, em tela cheia, no formato de stories.
 *
 * **Quando aparece.** Uma vez, na primeira visita ao /portal entre 17/12 e
 * 17/01 depois que o credito de dezembro foi lancado — quem decide é o servidor
 * (`pedidoDeRetrospectiva`, `dezembroPendente`); quem lembra que ja foi vista é
 * este aparelho (`localStorage`). O "Ver retrospectiva" do Inicio reabre, e
 * `?retrospectiva` no endereco tambem.
 *
 * **O roteiro** é o do reel de referencia que o usuario mandou em 16/12/2026:
 * os dias do ano em pontos, o rendimento num numero grande, o mes a mes, a
 * viagem que o rendimento pagaria num globo (`Globo`), o carro ou a moto na
 * garagem, o comparativo com o mercado, o obrigado e, no fim, o video do
 * ano para baixar. A viagem e o veiculo saem de catalogos com precos reais de
 * dezembro de 2026 (`lib/portal/equivalencias.ts`), escolhidos pelo
 * rendimento de cada pessoa; os precos nao aparecem (pedido de 17/12/2026:
 * "tira as estimativas da viagem e do valor do dolphin mini"). A inicial da
 * pessoa saiu no mesmo pedido. O comparativo saiu junto e voltou no mesmo dia,
 * tambem a pedido.
 * Sempre "em {ano}", nunca "este ano": em janeiro ainda é o ano que fechou.
 *
 * **Uma peca so** (pedido de 17/12/2026: "nao podem ser slides separados,
 * devem ser uma coisa so... igual a referencia"). O fundo é um so, branco, do
 * comeco ao fim, e a unica cor é o dourado. O que liga uma tela a outra é o
 * que ela mostra:
 * - o enxame de pontos (`Enxame`, `retrospectiva-pontos.tsx`), um ponto por
 *   dia do ano, que atravessa tudo: o ano em pontos, o brilho em volta do
 *   nome, os dias, a poeira em volta do rendimento, as colunas dos meses, o
 *   disco que vira o globo, o anel em volta do simbolo e o cartao;
 * - a camera: a tela que sai mergulha na peca que é a ponte (`data-ponte`) e a
 *   nova assenta do mesmo ponto (`coreografar`);
 * - as pecas que viajam (`data-par`): a linha dourada da SCP no
 *   comparativo vira o disco do simbolo, e o simbolo voa do obrigado para a
 *   tela final.
 * As trocas sao Web Animations, guardadas para pausar com o dedo.
 *
 * **A cara** é a dos posts da AMAAN no Instagram (a identidade do Kevin): o
 * titulo em duas linhas — a primeira prepara no tom de apoio, a segunda é o
 * destaque em azul-marinho, sem nada atras —, a legenda com a palavra que
 * acende, o vidro nos chips, nas listas e nos botoes, o simbolo oficial
 * pequeno no alto (nunca redesenhado: os arquivos de `public/retrospectiva/`)
 * e a escrita so na tela final, com o botao dourado. As
 * medidas sao as do quadro de 1080 dos posts, por `--u` (ver `.retro-quadro`
 * no `globals.css`).
 *
 * Toque a direita avanca, a esquerda volta, segurar pausa (o CSS pelo
 * `data-pausado`, o que anima por quadro pelo `PausaDaRetrospectiva`, as
 * trocas pelo conjunto de animacoes); as setas do teclado tambem andam. Sem
 * botao de pausa nem barra de progresso, como pedido em 14/12. A ultima tela
 * nao fecha sozinha.
 *
 * **Movimento reduzido**: nada passa sozinho, nao ha troca animada e tudo
 * aparece no estado final.
 *
 * Os valores em reais levam `valor-sensivel`: com o olho do saldo fechado,
 * embaçam aqui como na carteira. Nunca na mesma peca que anima `filter` — a
 * animacao venceria o desfoque.
 *
 * **O painel sabe quem viu** (pedido de 16/12/2026): a abertura vira uma linha
 * em `retrospectivas`, e cada tela nova alcancada é anotada nela. Chegar à
 * tela final é ter assistido tudo.
 *
 * **O video de cada um** (pedido de 17/12/2026: "crie um video para cada
 * investidor com essa animacao"). `gravacao` é esta mesma animacao tocada
 * para a camera: sem controles, sem registro e sem `localStorage`, com a
 * tela final trocada por um fecho (`TelaDoFim`). Quem grava é
 * `db/videos-retrospectiva.mjs`, quadro a quadro, na pagina
 * `/retrospectiva-video`, que so existe em desenvolvimento. No portal, a
 * tela final baixa o video da pessoa (`TelaDoVideo`) no lugar do cartao em
 * imagem, que saiu no mesmo dia, junto com o aviso legal dela.
 */

/** Quanto tempo cada tela fica antes de passar. A viagem depende do voo. */
const DURACAO: Record<ChaveDaTela, number> = {
  abertura: 4400,
  ola: 4800,
  dias: 6400,
  total: 6600,
  meses: 7400,
  viagem: 0,
  garagem: 6000,
  comparativo: 9000,
  obrigado: 5600,
  cartao: 0,
};

/** Quanto o fecho fica no video antes de acabar. */
const FIM_DO_VIDEO = 3800;

/**
 * Quando o globo comeca a surgir, e quanto tempo fica depois do pouso: o
 * bastante para ler o titulo e a legenda de quem vai e do que entra na conta.
 */
const INICIO_DO_GLOBO = 1300;
const LEITURA_DO_GLOBO = 4000;

/** Um toque mais curto que isto navega; mais longo, foi só para pausar. */
const TOQUE_CURTO = 260;

/** A tela da vez e a que esta saindo, se alguma: as duas ficam no palco
    enquanto a que sai mergulha e a nova assenta. */
type Passo = { tela: number; saindo: number | null };

const diasNoAno = (ano: number) => ((ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0 ? 366 : 365);

export function Retrospectiva({
  dados,
  comparativo,
  primeiroNome,
  usuarioId,
  forcar,
  temVideo = false,
  gravacao = false,
}: {
  dados: DadosDaRetrospectiva;
  /** O mercado no ano; `null` tira a tela do comparativo do roteiro. */
  comparativo: ComparativoDoAno | null;
  primeiroNome: string;
  usuarioId: string;
  /** `?retrospectiva` no endereco: abre mesmo ja vista. */
  forcar: boolean;
  /** O video da pessoa ja esta no Storage: a tela final oferece baixar. */
  temVideo?: boolean;
  /** Tocando para a gravacao do video (`/retrospectiva-video`). */
  gravacao?: boolean;
}) {
  const [aberta, setAberta] = useState(false);
  const [passo, setPasso] = useState<Passo>({ tela: 0, saindo: null });
  const [segurando, setSegurando] = useState(false);
  const [reduzido, setReduzido] = useState(false);
  const [comSom, setComSom] = useState(true);
  const dialogo = useRef<HTMLDialogElement>(null);
  const toque = useRef<number | null>(null);
  const pausa = useRef(false);
  const tela = passo.tela;

  /** O palco: o enxame, as telas montadas, as pecas em viagem e as trocas. */
  const pontilhado = useRef<HTMLCanvasElement>(null);
  const enxame = useRef<Enxame | null>(null);
  const geradores = useRef(new Map<number, () => Formacao | null>());
  const secoes = useRef(new Map<number, HTMLElement>());
  const morfos = useRef<HTMLDivElement>(null);
  const animacoes = useRef(new Set<Animation>());
  /** A tela cuja formacao o enxame ja recebeu. */
  const telaFormada = useRef<number | null>(null);

  const n = diasNoAno(dados.ano);
  const viagem = useMemo(() => viagemDoRendimento(dados.total), [dados.total]);
  const veiculo = useMemo(() => veiculoDoRendimento(dados.total), [dados.total]);
  const telas = useMemo(
    () =>
      TELAS_DA_RETROSPECTIVA.filter(
        ({ chave }) =>
          (chave !== "viagem" || viagem) &&
          (chave !== "garagem" || veiculo) &&
          (chave !== "comparativo" || comparativo),
      ).map(({ chave }) => ({
        chave,
        duracao:
          chave === "viagem" && viagem
            ? INICIO_DO_GLOBO + duracaoDoVoo(viagem) + LEITURA_DO_GLOBO
            : chave === "cartao" && gravacao
              ? FIM_DO_VIDEO
              : DURACAO[chave],
      })),
    [viagem, veiculo, comparativo, gravacao],
  );

  /** Por onde cada tela diz ao enxame onde os pontos dela ficam. */
  const registros = useMemo(
    () =>
      telas.map((_, i) => ({
        n,
        registrar: (gerar: (() => Formacao | null) | null) => {
          if (gerar) geradores.current.set(i, gerar);
          else geradores.current.delete(i);
        },
      })),
    [telas, n],
  );

  /*
   * Segurar o dedo pausa tudo: o que anima por quadro le `pausa`, e as trocas
   * (Web Animations, que o `animation-play-state` do CSS nao alcanca) param
   * aqui. Ao soltar, so as pausadas voltam: `play()` numa animacao que ja
   * acabou a recomecaria.
   */
  /*
   * O som pausa so quando o dedo fica: o toque curto, que navega, nao corta o
   * som. Os sons agendados esperam junto com a pausa (`retrospectiva-som.ts`).
   */
  useEffect(() => {
    if (!segurando) {
      pausarSom(false);
      return;
    }
    const relogio = window.setTimeout(() => pausarSom(true), TOQUE_CURTO);
    return () => window.clearTimeout(relogio);
  }, [segurando]);

  useEffect(() => {
    pausa.current = segurando;
    for (const animacao of animacoes.current) {
      if (segurando && animacao.playState === "running") animacao.pause();
      else if (!segurando && animacao.playState === "paused") animacao.play();
    }
  }, [segurando]);

  /*
   * Abre uma vez por aparelho. A marca vai no `localStorage` na hora em que
   * abre, e nao quando fecha: quem sai do app no meio ja viu a retrospectiva.
   * Numa microtarefa: `setState` sincrono dentro do efeito renderiza em
   * cascata, e o lint recusa.
   */
  useEffect(() => {
    // Na gravacao abre ja, com movimento, e nao lembra de nada.
    if (gravacao) {
      queueMicrotask(() => setAberta(true));
      return;
    }
    const chave = `amaan:retrospectiva:${dados.ano}:${usuarioId}`;
    let vista = false;
    try {
      vista = localStorage.getItem(chave) === "1";
    } catch {
      // Armazenamento bloqueado: sem como lembrar, mostra.
    }
    if (vista && !forcar) return;
    try {
      localStorage.setItem(chave, "1");
    } catch {}
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    queueMicrotask(() => {
      setReduzido(reduz);
      setAberta(true);
    });
  }, [dados.ano, usuarioId, forcar, gravacao]);

  /*
   * `showModal` deixa o resto da pagina inerte e devolve o Esc. A rolagem da
   * pagina por tras para junto: `overflow: hidden` no `<html>` para o dedo, e
   * `data-lenis-prevent` no dialogo para a roda do mouse.
   *
   * Em efeito de layout, e antes do enxame: um `<dialog>` fechado nao tem
   * tamanho, e o enxame mede o palco e as formacoes logo em seguida.
   */
  useLayoutEffect(() => {
    if (!aberta) return;
    const elemento = dialogo.current;
    if (elemento && !elemento.open) {
      elemento.showModal();
      // O `showModal` poe o foco no primeiro controle, o X, e ele abriria com
      // o anel de foco aceso. O foco fica no proprio dialogo; o Tab ainda
      // chega ao X.
      elemento.focus({ preventScroll: true });
    }
    const raiz = document.documentElement;
    const antes = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    return () => {
      raiz.style.overflow = antes;
    };
  }, [aberta]);

  /*
   * O som (`retrospectiva-som.ts`) abre e fecha com o palco. Em efeito de
   * layout, e antes do enxame: a primeira formacao ja toca. O botao do som
   * mostra a escolha guardada no aparelho; a aba escondida cala tudo.
   */
  useLayoutEffect(() => {
    if (!aberta) return;
    abrirSom(gravacao);
    soar({ tipo: "abrir" });
    return () => fecharSom();
  }, [aberta, gravacao]);
  useEffect(() => {
    if (!aberta || gravacao) return;
    queueMicrotask(() => setComSom(somLigado()));
    const ver = () => esconderSom(document.hidden);
    document.addEventListener("visibilitychange", ver);
    return () => document.removeEventListener("visibilitychange", ver);
  }, [aberta, gravacao]);

  /*
   * O enxame nasce com o palco aberto e morre com ele. Se a tela muda de
   * tamanho (o celular gira), a formacao da vez é refeita ja no lugar — menos
   * a do disco, que ja deu lugar ao globo.
   */
  useLayoutEffect(() => {
    const canvas = pontilhado.current;
    if (!aberta || !canvas) return;
    const novo = new Enxame(canvas, n, pausa, reduzido);
    novo.aoMudarDeTamanho = () => {
      const atual = telaFormada.current;
      const formacao = atual === null ? null : (geradores.current.get(atual)?.() ?? null);
      if (formacao && !formacao.sumir) novo.formar(formacao, { instantaneo: true });
    };
    enxame.current = novo;
    telaFormada.current = null;
    return () => {
      novo.destruir();
      enxame.current = null;
    };
  }, [aberta, n, reduzido]);

  /*
   * A troca de tela. Em efeito de layout: a tela nova ja esta no DOM (e as
   * formacoes dela ja se registraram, porque os efeitos dos filhos rodam
   * antes), mas ainda nao foi pintada — a primeira imagem dela ja sai no ponto
   * de partida da troca.
   */
  useLayoutEffect(() => {
    const atual = enxame.current;
    const palco = dialogo.current;
    if (!aberta || !atual || !palco) return;
    const de = telaFormada.current;
    if (de === tela) return;
    telaFormada.current = tela;
    if (de !== null) soar({ tipo: "troca" });
    if (tela === telas.length - 1) soar({ tipo: "fim" }, 400 / RITMO);

    const saida = coreografar({
      de,
      para: tela,
      velho: de === null ? undefined : secoes.current.get(de),
      novo: secoes.current.get(tela),
      formacao: geradores.current.get(tela)?.() ?? null,
      enxame: atual,
      palco,
      morfos: morfos.current,
      animacoes: animacoes.current,
      pausado: pausa.current,
      reduzido,
    });
    // A tela que saiu deixa o palco quando acaba de sair (ou ja, sem troca
    // animada). Se outra troca veio antes, quem sai ja é outra.
    if (de !== null) {
      void Promise.allSettled(saida.map((animacao) => animacao.finished)).then(() =>
        setPasso((p) => (p.saindo === de ? { ...p, saindo: null } : p)),
      );
    }
  }, [aberta, tela, reduzido, telas.length]);

  /*
   * O registro de quem viu, para o painel (`lib/portal/retrospectivas.ts`).
   * A abertura grava a linha, ja com a primeira tela; cada tela nova depois
   * dela é anotada uma vez, e voltar nao anota nada. O id chega pela promessa
   * da abertura, e a anotacao espera por ela. Falha vira `null` e nada mais é
   * anotado: o registro nunca segura nem interrompe a animacao.
   */
  const registro = useRef<Promise<string | null> | null>(null);
  const alcancada = useRef(0);
  useEffect(() => {
    if (!aberta || gravacao) return;
    alcancada.current = 0;
    registro.current = registrarAberturaDaRetrospectiva({ ano: dados.ano, telas: telas.length })
      .then((resposta) => resposta.id)
      .catch(() => null);
  }, [aberta, gravacao, dados.ano, telas.length]);

  useEffect(() => {
    if (!aberta || gravacao || tela <= alcancada.current) return;
    alcancada.current = tela;
    const chave = telas[tela].chave;
    registro.current
      ?.then((id) => (id ? registrarTelaDaRetrospectiva(id, chave) : undefined))
      .catch(() => {});
  }, [aberta, gravacao, tela, telas]);

  /*
   * Na gravacao, `data-duracao-do-video` (a soma das telas, com o fecho no
   * fim) diz ao gravador que a animacao abriu, e o video comeca ali. Ele para
   * quando o fecho cumpre o tempo dele (`data-fim-do-video`). A ultima tela
   * nao passa sozinha. O fim vem daqui, e nao da soma, porque cada tela comeca
   * a contar so depois de montar, e a soma sairia uns quadros curta.
   */
  useEffect(() => {
    if (!aberta || !gravacao) return;
    document.documentElement.dataset.duracaoDoVideo = String(telas.reduce((s, t) => s + t.duracao, 0));
  }, [aberta, gravacao, telas]);
  useEffect(() => {
    if (!aberta || !gravacao || tela !== telas.length - 1) return;
    const relogio = window.setTimeout(() => {
      document.documentElement.dataset.fimDoVideo = "1";
    }, FIM_DO_VIDEO / RITMO);
    return () => window.clearTimeout(relogio);
  }, [aberta, gravacao, tela, telas.length]);

  /*
   * As animacoes de CSS correm no `RITMO` (`retrospectiva-tempo.ts`). Cada
   * render pode montar pecas novas, com animacao nova: depois de cada um, as
   * que ainda estao no ritmo do CSS passam para o da retrospectiva, e o
   * atraso de cada uma (`atraso`) acelera junto. O `animationstart` pega o
   * que montar fora de um render daqui (uma peca que renderiza sozinha).
   */
  useLayoutEffect(() => {
    noRitmo(dialogo.current);
  });
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    const aoComecar = (evento: Event) => noRitmo(evento.target as Element);
    elemento.addEventListener("animationstart", aoComecar);
    return () => elemento.removeEventListener("animationstart", aoComecar);
  }, []);

  const avancar = useCallback(
    () => setPasso((p) => (p.tela >= telas.length - 1 ? p : { tela: p.tela + 1, saindo: p.tela })),
    [telas.length],
  );
  const voltar = useCallback(() => setPasso((p) => (p.tela <= 0 ? p : { tela: p.tela - 1, saindo: p.tela })), []);
  const fechar = useCallback(() => dialogo.current?.close(), []);

  useEffect(() => {
    if (!aberta || gravacao) return;
    const tecla = (evento: KeyboardEvent) => {
      destravarSom();
      if (evento.key === "ArrowRight") avancar();
      if (evento.key === "ArrowLeft") voltar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberta, gravacao, avancar, voltar]);

  /*
   * O relogio das telas: cada uma fica o tempo dela e passa sozinha, e segurar
   * o dedo para o relogio, que continua de onde parou ao soltar.
   *
   * `restante` guarda o que falta da tela atual entre uma pausa e outra. Na
   * troca de tela, a limpeza do relogio roda antes dos efeitos novos, e o
   * efeito de cima devolve o tempo cheio antes de o relogio novo comecar.
   */
  const restante = useRef<number>(telas[0].duracao);
  useEffect(() => {
    restante.current = telas[tela].duracao;
  }, [tela, telas]);

  /*
   * O "Ver retrospectiva" do Inicio (`BotaoRetrospectiva`) reabre daqui, sem
   * ir ao servidor: do comeco, com o tempo cheio, e cancelando o evento para o
   * botao saber que foi atendido. A reabertura conta como abertura nova no
   * registro, porque `aberta` volta de `false` para `true`.
   */
  useEffect(() => {
    const abrir = (evento: Event) => {
      evento.preventDefault();
      restante.current = telas[0].duracao;
      setReduzido(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setPasso({ tela: 0, saindo: null });
      setAberta(true);
    };
    window.addEventListener(EVENTO_ABRIR_RETROSPECTIVA, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_RETROSPECTIVA, abrir);
  }, [telas]);

  useEffect(() => {
    if (!aberta || reduzido || segurando || tela === telas.length - 1) return;
    // `restante` esta no tempo da animacao; o relogio de verdade, no RITMO.
    const inicio = performance.now();
    const relogio = window.setTimeout(() => avancar(), Math.max(restante.current, 0) / RITMO);
    return () => {
      window.clearTimeout(relogio);
      restante.current -= (performance.now() - inicio) * RITMO;
    };
  }, [aberta, reduzido, segurando, tela, telas.length, avancar]);

  /*
   * Ao fechar — pelo X, pelo botao final ou pelo Esc —, a tela volta para o
   * comeco, as trocas em curso param, e o `?retrospectiva` sai do endereco:
   * recarregar a carteira nao deve abrir tudo de novo. `history.state` vai
   * junto no `replaceState`, para o roteador do Next nao perder o que é dele.
   */
  function aoFechar() {
    for (const animacao of animacoes.current) animacao.cancel();
    animacoes.current.clear();
    setAberta(false);
    setSegurando(false);
    setPasso({ tela: 0, saindo: null });
    if (forcar) {
      const url = new URL(window.location.href);
      url.searchParams.delete("retrospectiva");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }

  if (!aberta) return null;

  const ultima = telas.length - 1;
  const chaveDaVez = telas[tela].chave;
  /*
   * No palco, a tela da vez e a que sai, em ordem de indice: assim o React
   * nunca move um no que ja esta la (mover reinicia as animacoes dele). Quem
   * fica por cima é a da vez, pelo `z-index`, indo para a frente ou voltando.
   */
  const noPalco = [passo.saindo, tela]
    .filter((i): i is number => i !== null)
    .sort((a, b) => a - b);

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-label={`Retrospectiva Amaan ${dados.ano}`}
      data-lenis-prevent
      data-pausado={segurando || undefined}
      tabIndex={-1}
      className="retro fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden overscroll-contain bg-white p-0 outline-none backdrop:bg-white"
    >
      <PausaDaRetrospectiva value={pausa}>
        {/* O fundo, um so do comeco ao fim. */}
        <div aria-hidden className="retro-fundo" />

        {/*
         * A camada que recebe o dedo, por baixo das telas (que nao pegam
         * toque, menos os controles do cartao): toque curto navega (o terco
         * da esquerda volta, o resto avanca); segurar pausa enquanto o dedo
         * esta la. `touch-none`: com o pan liberado, um deslize leve virava
         * `pointercancel` e soltava a pausa com o dedo ainda na tela.
         */}
        {!gravacao && (
        <div
          aria-hidden
          className="absolute inset-0 z-[1] touch-none select-none"
          onPointerDown={() => {
            destravarSom();
            toque.current = performance.now();
            setSegurando(true);
          }}
          onPointerUp={(evento) => {
            const inicio = toque.current;
            toque.current = null;
            setSegurando(false);
            if (inicio === null || performance.now() - inicio > TOQUE_CURTO) return;
            const caixa = evento.currentTarget.getBoundingClientRect();
            if (evento.clientX - caixa.left < caixa.width * 0.3) voltar();
            else avancar();
          }}
          onPointerCancel={() => {
            toque.current = null;
            setSegurando(false);
          }}
          onPointerLeave={() => {
            toque.current = null;
            setSegurando(false);
          }}
        />
        )}

        {/* O enxame: por cima do fundo, por baixo das telas. */}
        <canvas ref={pontilhado} aria-hidden className="pointer-events-none absolute inset-0 z-[2] h-full w-full" />

        {noPalco.map((i) => {
          const daVez = i === tela;
          return (
            <section
              key={i}
              ref={(elemento) => {
                if (!elemento) return;
                secoes.current.set(i, elemento);
                return () => {
                  if (secoes.current.get(i) === elemento) secoes.current.delete(i);
                };
              }}
              aria-roledescription="tela"
              aria-label={`${i + 1} de ${telas.length}`}
              aria-hidden={!daVez}
              inert={!daVez}
              className={`pointer-events-none absolute inset-0 overflow-hidden ${daVez ? "z-[4]" : "z-[3]"}`}
            >
              <div className="retro-quadro relative mx-auto h-full w-full max-w-md">
                <div className="flex h-full w-full flex-col items-center px-[calc(72*var(--u))] pt-[calc(max(1rem,env(safe-area-inset-top))+3.5rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
                  <TelaDoEnxame value={registros[i]}>
                    <ConteudoDaTela
                      chave={telas[i].chave}
                      dados={dados}
                      comparativo={comparativo}
                      viagem={viagem}
                      veiculo={veiculo}
                      primeiroNome={primeiroNome}
                      reduzido={reduzido}
                      temVideo={temVideo}
                      gravacao={gravacao}
                      aoFechar={fechar}
                    />
                  </TelaDoEnxame>
                </div>
              </div>
            </section>
          );
        })}

        {/* As pecas em viagem de uma tela para a outra (`coreografar`). */}
        <div ref={morfos} aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" />

        {/*
         * O simbolo pequeno no alto e o fechar ficam fora das telas: nao
         * entram de novo a cada troca. O simbolo sai no obrigado e no cartao,
         * que tem o grande. O apagar vai num invólucro: a entrada do simbolo
         * prende a opacidade dele no fim.
         */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[6]">
          <div className="mx-auto flex max-w-md items-start justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
            <span
              aria-hidden
              className={`mt-1 block transition-opacity duration-500 ${
                chaveDaVez === "obrigado" || chaveDaVez === "cartao" ? "opacity-0" : "opacity-100"
              }`}
            >
              {/* Sem o otimizador do Next: ele busca o arquivo sem o cookie da sessao, e
                  o proxy responde com o login. Os simbolos ja sao webp pequenos. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/retrospectiva/simbolo-marinho.webp"
                alt=""
                width={300}
                height={300}
                draggable={false}
                className="retro-simbolo h-9 w-9 select-none"
                style={atraso(250)}
              />
            </span>
            {!gravacao && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComSom(alternarSom())}
                  aria-label={comSom ? "Desligar o som" : "Ligar o som"}
                  className="retro-vidro capsula toque pointer-events-auto flex h-11 w-11 items-center justify-center"
                >
                  {comSom ? <IconeSom className="h-4 w-4" /> : <IconeSemSom className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={fechar}
                  aria-label="Fechar retrospectiva"
                  className="retro-vidro capsula toque pointer-events-auto flex h-11 w-11 items-center justify-center"
                >
                  <IconeFechar className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Para teclado e leitor de tela, que nao tem o toque nas laterais:
            aparecem so com o foco. `aria-disabled`, e nao `disabled`: um
            botao que vira `disabled` com o foco nele perde o foco. */}
        <div className={`absolute inset-x-0 bottom-2 z-[6] flex justify-center gap-2 ${gravacao ? "hidden" : ""}`}>
          <button
            type="button"
            onClick={() => voltar()}
            aria-disabled={tela === 0}
            className="sr-only rounded-full bg-[#111729] px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:relative aria-disabled:opacity-50"
          >
            Tela anterior
          </button>
          <button
            type="button"
            onClick={() => avancar()}
            aria-disabled={tela === ultima}
            className="sr-only rounded-full bg-[#111729] px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:relative aria-disabled:opacity-50"
          >
            Próxima tela
          </button>
        </div>
      </PausaDaRetrospectiva>
    </dialog>
  );
}

/* ------------------------------------------------------------- a troca -- */

/** As curvas da troca: o mergulho acelera, a chegada assenta devagar. */
const MERGULHO = "cubic-bezier(0.55, 0, 0.8, 0.35)";
const ASSENTAR = "cubic-bezier(0.16, 1, 0.3, 1)";
const VIAGEM = "cubic-bezier(0.65, 0, 0.35, 1)";

/** Quanto leva a peca que viaja, e quanto a peca de chegada leva para acender. */
const DURACAO_DO_PAR = 860;
const ACENDER = 220;

type Ponto2 = { x: number; y: number };

const centroDe = (r: { left: number; top: number; width: number; height: number }): Ponto2 => ({
  x: r.left + r.width / 2,
  y: r.top + r.height / 2,
});

/** O raio de canto em px, sem passar da metade do lado menor. */
function raioDe(el: Element, w: number, h: number): number {
  const valor = getComputedStyle(el).borderTopLeftRadius;
  const maximo = Math.min(w, h) / 2;
  if (valor.trim().endsWith("%")) return maximo;
  return Math.min(parseFloat(valor) || 0, maximo);
}

/**
 * Coreografa a troca da tela `de` para a `para` e devolve as animacoes da
 * tela que sai (quando acabam, ela deixa o palco).
 *
 * Para a frente, a tela que sai mergulha na camera em direcao à ponte
 * (`data-ponte`) — cresce, desfoca e apaga — e a nova assenta do mesmo ponto;
 * o enxame colapsa na ponte e explode na formacao nova (ponte "ponto") ou
 * passa direto de uma forma a outra (ponte "forma"). As pecas com o mesmo
 * `data-par` nas duas telas viajam de um lugar ao outro, e uma tela nova com
 * `data-chegada="encolher"` recebe a que sai encolhendo para dentro dela.
 * Para tras, a volta é simples: a que sai recua e apaga, a anterior chega.
 *
 * So `transform`, `opacity` e `filter` nas telas. Nenhuma peca nova anima
 * opacidade num ancestral de vidro: a nova tela so muda de escala.
 */
function coreografar({
  de,
  para,
  velho,
  novo,
  formacao,
  enxame,
  palco,
  morfos,
  animacoes,
  pausado,
  reduzido,
}: {
  de: number | null;
  para: number;
  velho: HTMLElement | undefined;
  novo: HTMLElement | undefined;
  formacao: Formacao | null;
  enxame: Enxame;
  palco: HTMLElement;
  morfos: HTMLElement | null;
  animacoes: Set<Animation>;
  pausado: boolean;
  reduzido: boolean;
}): Animation[] {
  const animar = (el: Element, quadros: Keyframe[], opcoes: KeyframeAnimationOptions) => {
    const animacao = el.animate(quadros, opcoes);
    animacao.playbackRate = RITMO;
    animacoes.add(animacao);
    if (pausado) animacao.pause();
    const tirar = () => animacoes.delete(animacao);
    animacao.finished.then(tirar, tirar);
    return animacao;
  };

  // Quem volta ao palco antes de sair dele (ida e volta rapida) perde o que
  // a troca anterior tinha posto nele — tambem o que ja acabou e ficou preso
  // no fim — e a peca que viajou dele reaparece. As animacoes de CSS (as
  // entradas) ficam. As pecas ainda em viagem da troca anterior saem.
  const daTroca = (animacao: Animation) =>
    !(animacao instanceof CSSAnimation) && !(animacao instanceof CSSTransition);
  if (novo) {
    for (const animacao of novo.getAnimations({ subtree: true })) {
      if (daTroca(animacao)) animacao.cancel();
    }
    for (const peca of novo.querySelectorAll<HTMLElement>("[data-viajou]")) {
      peca.style.visibility = "";
      delete peca.dataset.viajou;
    }
  }
  if (morfos) {
    for (const animacao of morfos.getAnimations({ subtree: true })) animacao.cancel();
    morfos.replaceChildren();
  }

  const largura = palco.clientWidth;
  const altura = palco.clientHeight;
  const meio = { x: largura / 2, y: altura / 2 };

  // A primeira tela: os pontos surgem no lugar, cada um no seu tempo.
  if (de === null || !velho || !novo) {
    if (formacao) enxame.formar(formacao, { surgir: true, espera: ENTRADA + 300 });
    else enxame.esconder(0);
    return [];
  }

  if (reduzido) {
    if (formacao && !formacao.sumir) enxame.formar(formacao, { instantaneo: true });
    else enxame.esconder(0);
    return [];
  }

  const frente = para > de;

  /* --- para tras: a volta simples --- */
  if (!frente) {
    if (!formacao) enxame.esconder();
    else if (enxame.oculto) enxame.formar(formacao, { de: meio });
    else enxame.formar(formacao);
    animar(novo, [{ transform: "scale(1.06)" }, { transform: "none" }], {
      duration: 650,
      easing: ASSENTAR,
      fill: "backwards",
    });
    return [
      animar(velho, [{ transform: "none", opacity: 1 }, { transform: "scale(0.9)", opacity: 0 }], {
        duration: 420,
        easing: "cubic-bezier(0.4, 0, 1, 1)",
        fill: "forwards",
      }),
    ];
  }

  /* --- para a frente --- */
  const ponte = velho.querySelector<HTMLElement>("[data-ponte]");
  const pares = [...velho.querySelectorAll<HTMLElement>("[data-par]")].flatMap((origem) => {
    const destino = novo.querySelector<HTMLElement>(`[data-par="${origem.dataset.par}"]`);
    return destino ? [{ tipo: origem.dataset.par ?? "", origem, destino }] : [];
  });
  const chegada = novo.querySelector<HTMLElement>('[data-chegada="encolher"]');

  const foco = ponte
    ? centroDe(ponte.getBoundingClientRect())
    : pares.length
      ? centroDe(pares[0].origem.getBoundingClientRect())
      : meio;

  // O enxame: apagado, nasce da ponte; com ponte de ponto, colapsa nela e
  // explode na formacao nova; senao, passa direto de uma forma a outra.
  if (!formacao) enxame.esconder();
  else if (enxame.oculto) enxame.formar(formacao, { de: foco, espera: 160 });
  else if (ponte?.dataset.ponte === "ponto") enxame.formar(formacao, { via: foco });
  else enxame.formar(formacao);

  // As pecas que viajam. Cada uma é medida antes de a tela comecar a sair.
  // Uma peca que ainda nao tinha entrado (a troca veio cedo) nao viaja: a de
  // chegada entra sozinha, como as outras.
  for (const { tipo, origem, destino } of pares) {
    if (Number(getComputedStyle(origem).opacity) < 0.6) continue;
    const r0 = origem.getBoundingClientRect();
    const r1 = caixaNoPalco(destino);
    // A que sai some por `visibility`, e nao por uma animacao de opacidade:
    // ao segurar o dedo, o Chrome poe a entrada de CSS pausada por cima das
    // Web Animations, e ela reaparecia.
    origem.style.visibility = "hidden";
    origem.dataset.viajou = "";
    // A de chegada perde a entrada de CSS (a entrada dela é a viagem): fica
    // no estado final e acende quando a viajante pousa. Cancelada, e nao
    // terminada, pelo mesmo motivo de cima.
    for (const animacao of destino.getAnimations()) {
      if (animacao instanceof CSSAnimation) animacao.cancel();
    }

    if (tipo === "simbolo") {
      // O simbolo voa: uma copia da versao que sai vai ate o lugar novo e
      // apaga, enquanto a versao nova faz o caminho ao contrario e acende.
      const s = r1.w / Math.max(1, r0.width);
      const dx = r1.x - r0.left;
      const dy = r1.y - r0.top;
      const imagem = origem.querySelector("img") ?? origem;
      if (morfos && imagem instanceof HTMLImageElement) {
        const copia = document.createElement("img");
        copia.src = imagem.currentSrc || imagem.src;
        copia.alt = "";
        copia.className = "retro-morfo";
        Object.assign(copia.style, {
          left: `${r0.left}px`,
          top: `${r0.top}px`,
          width: `${r0.width}px`,
          height: `${r0.height}px`,
        });
        morfos.appendChild(copia);
        const voo = animar(
          copia,
          [
            { transform: "none", transformOrigin: "0 0", opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(${s})`, transformOrigin: "0 0", opacity: 0 },
          ],
          { duration: DURACAO_DO_PAR + 100, easing: VIAGEM, fill: "forwards" },
        );
        voo.finished.then(
          () => copia.remove(),
          () => copia.remove(),
        );
      }
      animar(
        destino,
        [
          { transform: `translate(${-dx}px, ${-dy}px) scale(${1 / s})`, transformOrigin: "0 0", opacity: 0 },
          { transform: "none", transformOrigin: "0 0", opacity: 1 },
        ],
        { duration: DURACAO_DO_PAR + 100, easing: VIAGEM, fill: "backwards" },
      );
      continue;
    }

    // O vidro ou o ouro: uma placa vai da caixa velha à nova, com o canto
    // mudando junto, e some quando a peca nova acende por baixo dela.
    if (!morfos) continue;
    const placa = document.createElement("div");
    placa.className = `retro-morfo ${tipo === "ouro" ? "ouro" : "vidro"}`;
    morfos.appendChild(placa);
    const total = DURACAO_DO_PAR + ACENDER;
    const pousa = DURACAO_DO_PAR / total;
    const caixa0 = {
      left: `${r0.left}px`,
      top: `${r0.top}px`,
      width: `${r0.width}px`,
      height: `${r0.height}px`,
      borderRadius: `${raioDe(origem, r0.width, r0.height)}px`,
    };
    const caixa1 = {
      left: `${r1.x}px`,
      top: `${r1.y}px`,
      width: `${r1.w}px`,
      height: `${r1.h}px`,
      borderRadius: `${raioDe(destino, r1.w, r1.h)}px`,
    };
    const viagem = animar(
      placa,
      [
        { ...caixa0, opacity: 1, easing: VIAGEM },
        { ...caixa1, opacity: 1, offset: pousa },
        { ...caixa1, opacity: 0 },
      ],
      { duration: total, fill: "forwards" },
    );
    viagem.finished.then(
      () => placa.remove(),
      () => placa.remove(),
    );
    animar(destino, [{ opacity: 0 }, { opacity: 0, offset: pousa }, { opacity: 1 }], {
      duration: total,
      fill: "backwards",
    });
  }

  // O obrigado encolhe para dentro do cartao: a tela inteira vira a imagem.
  if (chegada) {
    const cartao = caixaNoPalco(chegada);
    const s = cartao.h / Math.max(1, altura);
    const tx = cartao.x + cartao.w / 2 - (largura * s) / 2;
    const ty = cartao.y;
    const fim = `translate(${tx}px, ${ty}px) scale(${s})`;
    const canto = `inset(0px round ${(16 / s).toFixed(1)}px)`;
    animar(chegada, [{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }], {
      duration: 1050,
      fill: "backwards",
    });
    return [
      animar(
        velho,
        [
          { transform: "none", transformOrigin: "0 0", opacity: 1, clipPath: "inset(0px round 0px)" },
          { transform: fim, transformOrigin: "0 0", opacity: 1, clipPath: canto, offset: 0.72 },
          { transform: fim, transformOrigin: "0 0", opacity: 0, clipPath: canto },
        ],
        { duration: 1000, easing: VIAGEM, fill: "forwards" },
      ),
    ];
  }

  // O mergulho: a tela que sai cresce em direcao à ponte e se desfaz; a nova
  // assenta do mesmo ponto.
  const origemDaCamera = `${foco.x.toFixed(0)}px ${foco.y.toFixed(0)}px`;
  animar(
    novo,
    [
      { transform: "scale(0.9)", transformOrigin: origemDaCamera },
      { transform: "none", transformOrigin: origemDaCamera },
    ],
    { duration: 1000, easing: ASSENTAR, fill: "backwards" },
  );
  return [
    animar(
      velho,
      [
        { transform: "none", transformOrigin: origemDaCamera, opacity: 1, filter: "blur(0px)" },
        { transform: "scale(1.32)", transformOrigin: origemDaCamera, opacity: 0, filter: "blur(10px)" },
      ],
      { duration: 620, easing: MERGULHO, fill: "forwards" },
    ),
  ];
}

/* ---------------------------------------------------------------- pecas -- */

/** Atraso de uma peca que entra, em ms. */
const atraso = (ms: number): CSSProperties => ({ animationDelay: `${Math.round(ms)}ms` });

/** "a", "a e b", "a, b e c". */
function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/** O % com casas so quando elas mudam o numero: 30% fica "30%". */
function percentual(valor: number): string {
  const centesimos = Math.round(valor * 10000);
  const casas = centesimos % 100 === 0 ? 0 : centesimos % 10 === 0 ? 1 : 2;
  return formatarPercentual(valor, casas);
}

/** O mes (0 a 11) de uma data `AAAA-MM-…`. */
const mesDe = (data: string) => Number(data.slice(5, 7)) - 1;

const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * O melhor mes do ano, se houve um so no topo. Varios empatados (o mesmo
 * credito todo mes, o caso comum) nao tem "melhor": a tela diz que rendeu
 * todo mes.
 */
function resumoDosMeses(meses: MesDaRetrospectiva[]) {
  const maior = Math.max(0, ...meses.map((m) => m.valor));
  let melhor = -1;
  let noTopo = 0;
  meses.forEach((mes, i) => {
    if (maior > 0 && Math.abs(mes.valor - maior) < 0.005) {
      melhor = i;
      noTopo += 1;
    }
  });
  const primeiroQueRendeu = meses.findIndex((m) => m.valor > 0);
  return {
    maior,
    melhor: noTopo === 1 ? melhor : null,
    primeiroQueRendeu,
    rendendo: meses.length - Math.max(0, primeiroQueRendeu),
  };
}

/** O intervalo entre as palavras de cada linha. */
const PASSO_L1 = 70;
const PASSO_L2 = 85;

/**
 * As palavras de uma frase, cada uma subindo do desfoque no seu tempo. O
 * leitor de tela ouve a frase inteira por outro caminho (`sr-only` em quem
 * chama); as palavras soltas ficam escondidas dele.
 */
function palavras(texto: string, inicio: number, passo: number, classe = ""): ReactNode[] {
  return texto
    .split(" ")
    .filter(Boolean)
    .map((palavra, i) => (
      <Fragment key={i}>
        {i > 0 && " "}
        <span className={`retro-palavra ${classe}`} style={atraso(inicio + i * passo)}>
          {palavra}
        </span>
      </Fragment>
    ));
}

const contarPalavras = (texto: string) => texto.split(" ").filter(Boolean).length;

/** O tamanho do destaque no quadro de 1080: 124 no curto, menor no longo. */
function tamanhoDoDestaque(texto: string): number {
  const n = texto.length;
  if (n <= 12) return 124;
  if (n <= 18) return 108;
  if (n <= 26) return 96;
  if (n <= 34) return 86;
  return 76;
}

/**
 * O titulo dos posts: a primeira linha prepara (600, no tom de apoio), a
 * segunda é o destaque e a maior coisa da tela (800, em azul-marinho). Nunca
 * capsula, barra ou caixa atras.
 */
function Titulo({
  l1,
  l2,
  inicio,
  t,
  className = "",
}: {
  l1?: string;
  l2: string;
  inicio: number;
  /** O tamanho do destaque no quadro; sem ele, sai pelo comprimento. */
  t?: number;
  className?: string;
}) {
  const inicioDoDestaque = l1 ? inicio + contarPalavras(l1) * PASSO_L1 + 140 : inicio;
  return (
    <h2 className={`flex flex-col items-center ${className}`}>
      <span className="sr-only">{l1 ? `${l1} ${l2}` : l2}</span>
      {l1 && (
        <span aria-hidden className="retro-l1">
          {palavras(l1, inicio, PASSO_L1)}
        </span>
      )}
      <span
        aria-hidden
        className={`retro-l2 ${l1 ? "mt-[calc(12*var(--u))]" : ""}`}
        style={{ "--t": t ?? tamanhoDoDestaque(l2) } as CSSProperties}
      >
        {palavras(l2, inicioDoDestaque, PASSO_L2, "retro-acento")}
      </span>
    </h2>
  );
}

type Parte = { texto: string; falada?: boolean };

/** A legenda: solta sobre o fundo, a palavra que importa acesa. */
function Legenda({
  partes,
  inicio,
  passo = 60,
  className = "",
}: {
  partes: Parte[];
  inicio: number;
  passo?: number;
  className?: string;
}) {
  const antes = partes.map((_, k) =>
    partes.slice(0, k).reduce((soma, parte) => soma + contarPalavras(parte.texto), 0),
  );
  return (
    <p className={`retro-legenda ${className}`}>
      <span className="sr-only">{partes.map((p) => p.texto).join(" ")}</span>
      <span aria-hidden>
        {partes.map((parte, k) => (
          <Fragment key={k}>
            {k > 0 && " "}
            {palavras(parte.texto, inicio + antes[k] * passo, passo, parte.falada ? "retro-falada" : "")}
          </Fragment>
        ))}
      </span>
    </p>
  );
}

/**
 * Um numero contando de zero ate o valor, desacelerando no fim, com o tempo
 * da retrospectiva (para quando o dedo segura). Escreve direto no DOM a cada
 * quadro, sem renderizar: sao sessenta trocas por segundo. O que conta é
 * `aria-hidden`; o valor final vai num `sr-only` ao lado.
 */
function Contador({
  valor,
  atraso: espera,
  duracao = 1600,
  reduzido,
  escrever,
  som = false,
}: {
  valor: number;
  atraso: number;
  duracao?: number;
  reduzido: boolean;
  escrever: (valor: number) => string;
  /** Tiques enquanto conta e um sino quando para: so no rendimento. */
  som?: boolean;
}) {
  const alvo = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!som || reduzido) return;
    soar({ tipo: "contar", dur: duracao / RITMO }, espera / RITMO);
    soar({ tipo: "valor" }, (espera + duracao) / RITMO);
  }, [som, reduzido, espera, duracao]);
  useAnimacao((ms) => {
    const p = Math.min(Math.max((ms - espera) / duracao, 0), 1);
    if (alvo.current) alvo.current.textContent = escrever(valor * (1 - (1 - p) ** 3));
    return p < 1;
  }, !reduzido);

  return (
    <>
      <span ref={alvo} aria-hidden>
        {escrever(reduzido ? valor : 0)}
      </span>
      <span className="sr-only">{escrever(valor)}</span>
    </>
  );
}

function Centro({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex w-full flex-1 flex-col items-center justify-center">{children}</div>
  );
}

/** O chip de vidro dos posts, com o ponto dourado. `par` e `ponte` sao da troca. */
function Chip({
  children,
  espera,
  par,
  ponte,
  className = "",
}: {
  children: ReactNode;
  espera: number;
  par?: string;
  ponte?: "ponto" | "forma";
  className?: string;
}) {
  return (
    <span
      data-par={par}
      data-ponte={ponte}
      className={`retro-vidro capsula retro-chip retro-mola ${className}`}
      style={atraso(espera)}
    >
      <i aria-hidden />
      <span>{children}</span>
    </span>
  );
}

/* --------------------------------------------------------------- telas -- */

/** As primeiras pecas esperam a tela que sai abrir caminho. */
const ENTRADA = 380;

/**
 * Quando a onda dos dias comeca: depois do colapso no circulo da inicial
 * (`NO_PONTO` do enxame) e da primeira viagem. O contador anda junto.
 */
const INICIO_DA_ONDA = 1200;

function ConteudoDaTela({
  chave,
  dados,
  comparativo,
  viagem,
  veiculo,
  primeiroNome,
  reduzido,
  temVideo,
  gravacao,
  aoFechar,
}: {
  chave: ChaveDaTela;
  dados: DadosDaRetrospectiva;
  comparativo: ComparativoDoAno | null;
  viagem: Viagem | null;
  veiculo: Veiculo | null;
  primeiroNome: string;
  reduzido: boolean;
  temVideo: boolean;
  gravacao: boolean;
  aoFechar: () => void;
}) {
  switch (chave) {
    case "abertura": {
      const { colunas, linhas } = pontosDoAno(dados.ano);
      return (
        <Centro>
          <Chip espera={ENTRADA}>Retrospectiva {dados.ano}</Chip>
          <Pontos
            gerar={formacaoDoAno(dados.ano)}
            data-ponte="forma"
            className="mt-[calc(96*var(--u))] w-full"
            style={{ aspectRatio: `${colunas} / ${linhas}` }}
          />
          <Titulo l1="Seu ano" l2="na Amaan." inicio={ENTRADA + 1500} className="mt-[calc(110*var(--u))]" />
        </Centro>
      );
    }

    case "ola": {
      const quando = dados.entrouNoAno ? `desde ${MESES[mesDe(dados.inicio)]}?` : `em ${dados.ano}?`;
      return (
        <Centro>
          {/* Sem a inicial (pedido de 17/12/2026): o nome, com o brilho do
              enxame em volta. Os pontos se juntam nele e explodem nos dias. */}
          <div className="relative" data-ponte="ponto">
            <Titulo
              l1={primeiroNome ? "Olá," : undefined}
              l2={primeiroNome ? `${primeiroNome}.` : "Olá!"}
              t={primeiroNome.length > 9 ? undefined : 150}
              inicio={ENTRADA + 200}
            />
            <Pontos gerar={formacaoDaPoeira} className="absolute inset-0" />
          </div>
          <Legenda
            partes={[{ texto: "Vamos ver o que seu dinheiro fez" }, { texto: quando, falada: true }]}
            inicio={ENTRADA + 1100}
            className="mt-[calc(96*var(--u))] max-w-[calc(820*var(--u))]"
          />
        </Centro>
      );
    }

    case "dias": {
      const total = diasNoAno(dados.ano);
      const primeiro = total - dados.dias;
      return (
        <Centro>
          <h2 className="flex flex-col items-center">
            <span className="sr-only">Seu dinheiro rendeu {dados.dias} dias</span>
            <span aria-hidden className="retro-l1">
              {palavras("Seu dinheiro rendeu", ENTRADA, PASSO_L1)}
            </span>
            <span aria-hidden className="retro-l2 mt-[calc(12*var(--u))]" style={{ "--t": 150 } as CSSProperties}>
              <span className="retro-palavra retro-acento" style={atraso(ENTRADA + 450)}>
                <Contador
                  valor={dados.dias}
                  atraso={INICIO_DA_ONDA}
                  duracao={ONDA}
                  reduzido={reduzido}
                  escrever={(v) => Math.round(v).toLocaleString("pt-BR")}
                />
              </span>{" "}
              <span className="retro-palavra retro-acento" style={atraso(ENTRADA + 450 + PASSO_L2)}>
                dias
              </span>
            </span>
          </h2>
          {/* Um ponto por dia do ano: a grade é do enxame. */}
          <Pontos
            gerar={formacaoDosDias(total, primeiro)}
            data-ponte="ponto"
            className="mt-[calc(84*var(--u))] w-full"
            style={{ aspectRatio: `${COLUNAS_DOS_DIAS} / ${Math.ceil(total / COLUNAS_DOS_DIAS)}` }}
          />
          <p
            className="retro-peca retro-corpo mt-[calc(64*var(--u))] max-w-[calc(820*var(--u))]"
            style={atraso(INICIO_DA_ONDA + 600)}
          >
            {dados.entrouNoAno
              ? `Desde ${Number(dados.inicio.slice(8, 10))} de ${MESES[mesDe(dados.inicio)]}. Cada ponto é um dia de ${dados.ano}.`
              : `Cada ponto é um dia de ${dados.ano}.`}
          </p>
        </Centro>
      );
    }

    case "total": {
      const texto = formatarMoedaCurta(dados.total);
      const tamanho = Math.min(220, Math.round(1700 / texto.length));
      return (
        <Centro>
          <Legenda
            partes={[{ texto: `Em ${dados.ano}, seu patrimônio rendeu` }]}
            inicio={ENTRADA}
            className="max-w-[calc(820*var(--u))]"
          />
          <div className="relative mt-[calc(36*var(--u))]">
            <p
              data-ponte="forma"
              className="retro-peca whitespace-nowrap"
              style={{ fontSize: `calc(${tamanho} * var(--u))`, ...atraso(ENTRADA + 500) }}
            >
              <span className="valor-sensivel retro-numero ouro inline-block">
                <Contador
                  valor={dados.total}
                  atraso={ENTRADA + 550}
                  duracao={2200}
                  reduzido={reduzido}
                  som
                  escrever={formatarMoedaCurta}
                />
              </span>
            </p>
            {/* A poeira dourada do enxame, em volta do numero. */}
            <Pontos gerar={formacaoDaPoeira} className="absolute inset-0" />
          </div>
          <div className="mt-[calc(80*var(--u))] flex flex-wrap justify-center gap-[calc(20*var(--u))]">
            {dados.taxaAnual > 0 && <Chip espera={ENTRADA + 2700}>{percentual(dados.taxaAnual)} ao ano</Chip>}
            <Chip espera={ENTRADA + 2950}>
              <span className="valor-sensivel">{formatarMoedaCurta(dados.mediaMensal)}</span> por mês, em média
            </Chip>
          </div>
        </Centro>
      );
    }

    case "meses": {
      const resumo = resumoDosMeses(dados.meses);
      const mesDoTopo =
        resumo.melhor !== null ? MESES[mesDe(dados.meses[resumo.melhor].competencia)] : null;
      const desde =
        resumo.primeiroQueRendeu > 0
          ? MESES[mesDe(dados.meses[resumo.primeiroQueRendeu].competencia)]
          : null;
      return (
        <Centro>
          <Titulo
            l1={
              mesDoTopo
                ? "Seu melhor mês foi"
                : desde
                  ? `Desde ${desde}, seu dinheiro`
                  : `Em ${dados.ano}, seu dinheiro`
            }
            l2={mesDoTopo ? `${maiuscula(mesDoTopo)}.` : "rendeu todo mês."}
            inicio={ENTRADA}
          />
          <ColunasDosMeses
            meses={dados.meses}
            destaque={resumo.melhor}
            n={diasNoAno(dados.ano)}
            className="mt-[calc(110*var(--u))] w-full"
          />
          {/* Grande e em marinho, e nao no tom de apoio: é o numero da tela
              (pedido de 17/12/2026: "deve ser mais nitido e maior"). Entra
              depois que as bolinhas viram barras. */}
          <p
            className="retro-peca mt-[calc(64*var(--u))] text-[max(18px,calc(52*var(--u)))] font-semibold leading-tight tracking-[-0.015em] text-[var(--f-texto)]"
            style={atraso(ENTRADA + 3000)}
          >
            <span className="valor-sensivel font-extrabold">
              {formatarMoedaCurta(mesDoTopo ? resumo.maior : dados.mediaMensal)}
            </span>{" "}
            {mesDoTopo ? `só em ${mesDoTopo}` : "por mês, em média"}
          </p>
        </Centro>
      );
    }

    case "viagem": {
      if (!viagem) return null;
      // Um destino, de pelo menos 7 dias, para duas pessoas, com tudo, e a
      // tela diz isso com todas as letras (pedidos de 17/12/2026). O custo,
      // somado item a item em `custoDaViagem`, escolhe, mas nao aparece.
      const pouso = INICIO_DO_GLOBO + duracaoDoVoo(viagem);
      return (
        <Centro>
          <Titulo
            l1={`O que rendeu em ${dados.ano} pagaria`}
            l2={`${viagem.destino.dias} dias ${viagem.destino.em}.`}
            inicio={ENTRADA}
          />
          <div className="relative mt-[calc(16*var(--u))] w-[min(100%,30dvh)]">
            <Globo viagem={viagem} inicio={INICIO_DO_GLOBO} reduzido={reduzido} />
            {/* O disco do enxame, do raio do globo: ele vira o globo. */}
            <Pontos
              gerar={formacaoDoDisco(INICIO_DO_GLOBO + 250)}
              data-ponte="ponto"
              className="absolute inset-x-0 top-0 aspect-square"
            />
          </div>
          {/* Para quem e o que entra na conta: os mesmos itens que a conta soma. */}
          <Legenda
            partes={[{ texto: "Para duas pessoas,", falada: true }, { texto: "tudo incluído:" }]}
            inicio={pouso - 500}
            className="mt-[calc(36*var(--u))] max-w-[calc(980*var(--u))]"
          />
          <div className="mt-[calc(28*var(--u))] flex max-w-[calc(860*var(--u))] flex-wrap justify-center gap-[calc(16*var(--u))]">
            {ITENS_DA_VIAGEM.map((item, k) => (
              <Chip key={item.chave} espera={pouso + k * 160}>
                {item.nome}
              </Chip>
            ))}
          </div>
        </Centro>
      );
    }

    case "garagem":
      if (!veiculo) return null;
      return (
        <Centro>
          <Titulo
            l1="Ou deixaria na garagem"
            l2={`${veiculo.artigo} ${veiculo.nome} 0 km.`}
            inicio={ENTRADA}
          />
          <Garagem
            veiculo={veiculo}
            inicio={ENTRADA + 1100}
            className="mt-[calc(140*var(--u))] w-full"
          />
        </Centro>
      );

    case "comparativo":
      if (!comparativo) return null;
      return (
        <TelaDoComparativo
          comparativo={comparativo}
          taxaAnual={dados.taxaAnual}
          ano={dados.ano}
          reduzido={reduzido}
        />
      );

    case "obrigado":
      return (
        <Centro>
          <div className="relative">
            {/* O disco de ouro: a linha dourada da SCP chega e vira ele, e o
                simbolo de dentro depois voa para a tela final. */}
            <div
              data-par="ouro"
              className="retro-mola grid h-[calc(400*var(--u))] w-[calc(400*var(--u))] place-items-center rounded-full bg-[image:var(--f-ouro)] shadow-[0_24px_60px_-12px_rgb(175_137_81/0.5)]"
              style={atraso(ENTRADA)}
            >
              <span data-par="simbolo" className="retro-simbolo block" style={atraso(ENTRADA + 450)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/retrospectiva/simbolo-creme.webp"
                  alt=""
                  width={300}
                  height={300}
                  draggable={false}
                  className="retro-girar block h-[calc(250*var(--u))] w-[calc(250*var(--u))] select-none"
                />
              </span>
            </div>
            {/* O anel do enxame, em volta do disco. */}
            <Pontos gerar={formacaoDoAnelDoSimbolo} className="absolute inset-0" />
          </div>
          <Titulo
            l1="Obrigado por construir"
            l2={`${dados.ano} com a gente.`}
            inicio={ENTRADA + 800}
            className="mt-[calc(120*var(--u))]"
          />
          <Legenda
            partes={
              primeiroNome
                ? [{ texto: "Boas festas,", falada: true }, { texto: `${primeiroNome}.` }]
                : [{ texto: "Boas festas.", falada: true }]
            }
            inicio={ENTRADA + 1900}
            className="mt-[calc(64*var(--u))]"
          />
        </Centro>
      );

    case "cartao":
      return gravacao ? (
        <TelaDoFim ano={dados.ano} />
      ) : (
        <TelaDoVideo ano={dados.ano} temVideo={temVideo} aoFechar={aoFechar} />
      );
  }
}

/**
 * Os meses em colunas de pontos (as do enxame), com os rotulos embaixo. A
 * ponte da troca é a coluna do melhor mes — ou o grafico inteiro, quando o
 * ano rendeu igual —, medida pela mesma conta do enxame.
 */
function ColunasDosMeses({
  meses,
  destaque,
  n,
  className,
}: {
  meses: MesDaRetrospectiva[];
  destaque: number | null;
  n: number;
  className: string;
}) {
  const valores = meses.map((m) => m.valor);
  const { linhas, pontos } = geometriaDasColunas(valores, n);
  const k = Math.max(1, meses.length);
  const ponte: CSSProperties =
    destaque !== null
      ? {
          left: `${((destaque / k) * 100).toFixed(2)}%`,
          width: `${(100 / k).toFixed(2)}%`,
          height: `${((pontos[destaque] / linhas) * 100).toFixed(2)}%`,
        }
      : { left: 0, width: "100%", height: "100%" };
  return (
    <div aria-hidden className={className}>
      <div className="relative w-full" style={{ aspectRatio: "39 / 22" }}>
        <Pontos gerar={formacaoDasColunas(valores, destaque)} className="absolute inset-0" />
        <div data-ponte="forma" className="absolute bottom-0" style={ponte} />
      </div>
      <div className="mt-[calc(18*var(--u))] grid" style={{ gridTemplateColumns: `repeat(${k}, minmax(0, 1fr))` }}>
        {meses.map((mes, i) => (
          <span
            key={mes.competencia}
            className={`retro-peca text-[max(10px,calc(24*var(--u)))] font-semibold ${
              i === destaque ? "text-[var(--f-texto)]" : "text-[var(--f-apoio)]"
            }`}
            style={atraso(ENTRADA + 1100 + i * 60)}
          >
            {mes.rotulo}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * O veiculo da garagem, no desenho da silhueta dele
 * (`retrospectiva-veiculos.tsx`), chegando pela esquerda com as rodas girando
 * enquanto as faixas da estrada correm. A moto é mais estreita que o carro.
 * A garagem é a ponte para a tela seguinte.
 */
function Garagem({ veiculo, inicio, className }: { veiculo: Veiculo; inicio: number; className: string }) {
  return (
    <div aria-hidden data-ponte="forma" className={className}>
      <div className="retro-chegar" style={{ ...atraso(inicio), "--dl": `${inicio}ms` } as CSSProperties}>
        <DesenhoDoVeiculo
          desenho={veiculo.desenho}
          className={`mx-auto block ${veiculo.tipo === "moto" ? "w-[78%]" : "w-full"}`}
        />
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full text-[var(--f-texto)] opacity-25">
        <div className="retro-estrada h-full" style={atraso(inicio)} />
      </div>
    </div>
  );
}

/* --------------------------------------------------------- comparativo -- */

/** O artigo de cada indice, para a frase do comparativo. */
const NA_FRASE: Record<IndiceDoAno["chave"], string> = {
  cdb: "o CDB",
  dolar: "o dólar",
  ibovespa: "o Ibovespa",
  bitcoin: "o Bitcoin",
};

type LinhaDoComparativo = { chave: string; nome: string; variacao: number; scp: boolean };

/**
 * O comparativo do ano (pedido de 14/12/2026), como a lista que se monta dos
 * posts: a SCP da pessoa ao lado do CDB, do dolar, do Ibovespa e do Bitcoin,
 * do maior para o menor, num vidro so. A linha da SCP é a ativa, um bloco de
 * ouro na posicao dela — e, na troca, ela vira o disco do obrigado. As barras
 * partem do zero; quem caiu vai para a esquerda. A frase diz de quem ela
 * ganhou — se ganhou de alguem —, e o pe diz o periodo, as fontes e que
 * rentabilidade passada nao garante a futura.
 */
function TelaDoComparativo({
  comparativo,
  taxaAnual,
  ano,
  reduzido,
}: {
  comparativo: ComparativoDoAno;
  taxaAnual: number;
  ano: number;
  reduzido: boolean;
}) {
  const linhas: LinhaDoComparativo[] = [
    { chave: "scp", nome: "Você na Amaan", variacao: taxaAnual, scp: true },
    ...comparativo.indices.map((indice) => ({ ...indice, scp: false })),
  ].sort((a, b) => b.variacao - a.variacao);
  const vencidos = comparativo.indices
    .filter((indice) => indice.variacao < taxaAnual)
    .sort((a, b) => b.variacao - a.variacao)
    .map((indice) => NA_FRASE[indice.chave]);

  const menor = Math.min(0, ...linhas.map((linha) => linha.variacao));
  const maior = Math.max(0, ...linhas.map((linha) => linha.variacao));
  const faixa = maior - menor || 1;
  const zero = -menor / faixa;

  /*
   * As casas saem do valor final, e nao do que esta contando: assim o numero
   * nao pula de "12%" para "12,3%" no meio da contagem. A SCP leva as mesmas
   * casas da tela do rendimento e do cartao (`percentual`); o mercado, uma.
   */
  const escritaDe = (linha: LinhaDoComparativo) => {
    const final = Math.abs(linha.variacao);
    const casas = linha.scp
      ? Math.round(final * 10000) % 100 === 0
        ? 0
        : Math.round(final * 10000) % 10 === 0
          ? 1
          : 2
      : Math.round(final * 1000) % 10 === 0
        ? 0
        : 1;
    return (v: number) =>
      `${v > 0 ? "+" : v < 0 ? "−" : ""}${formatarPercentual(Math.abs(v), casas)}`;
  };

  const inicioDaLista = ENTRADA + 1200;
  return (
    <Centro>
      <Titulo
        l1={vencidos.length ? "Seu dinheiro na Amaan rendeu mais que" : "Seu patrimônio ao lado dos"}
        l2={vencidos.length ? `${juntar(vencidos)}.` : `investimentos de ${ano}.`}
        inicio={ENTRADA}
      />
      <ol
        data-par="vidro"
        className="retro-vidro retro-mola mt-[calc(80*var(--u))] w-full p-[calc(22*var(--u))] text-left"
        style={{ "--raio": "calc(56 * var(--u))", ...atraso(inicioDaLista) } as CSSProperties}
      >
        {linhas.map((linha, i) => {
          const espera = inicioDaLista + 250 + i * 180;
          const sobe = linha.variacao >= 0;
          const largura = Math.abs(linha.variacao) / faixa;
          return (
            <li
              key={linha.chave}
              data-par={linha.scp ? "ouro" : undefined}
              data-ponte={linha.scp ? "forma" : undefined}
              className={`retro-peca rounded-[calc(28*var(--u))] px-[calc(26*var(--u))] py-[calc(20*var(--u))] ${
                linha.scp ? "bg-[image:var(--f-ouro)] shadow-[0_10px_24px_-6px_rgb(175_137_81/0.45)]" : ""
              }`}
              style={atraso(espera)}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[max(15px,calc(40*var(--u)))] font-semibold tracking-[-0.015em]">
                  {linha.nome}
                </span>
                <span
                  className={`text-[max(15px,calc(40*var(--u)))] font-semibold tabular-nums ${
                    linha.scp ? "text-[#111729]" : "text-[var(--f-apoio)]"
                  }`}
                >
                  <Contador valor={linha.variacao} atraso={espera + 150} reduzido={reduzido} escrever={escritaDe(linha)} />
                </span>
              </div>
              <div
                aria-hidden
                className={`relative mt-[calc(14*var(--u))] h-1.5 rounded-full ${
                  linha.scp ? "bg-[#111729]/15" : "bg-[var(--f-trilho)]"
                }`}
              >
                <span
                  className={`retro-barra-x absolute inset-y-0 rounded-full ${
                    linha.scp ? "bg-[#111729]" : sobe ? "bg-[#111729]/55" : "bg-[#111729]/25"
                  }`}
                  style={{
                    left: `${((sobe ? zero : zero - largura) * 100).toFixed(2)}%`,
                    width: `max(${(largura * 100).toFixed(2)}%, 3px)`,
                    transformOrigin: sobe ? "left" : "right",
                    ...atraso(espera + 150),
                  }}
                />
                {menor < 0 && (
                  <span
                    className="absolute -inset-y-1 w-px bg-[#111729]/40"
                    style={{ left: `${(zero * 100).toFixed(2)}%` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {/* O pe com o periodo, as fontes e o aviso de rentabilidade passada
          saiu a pedido (17/12/2026: "tira as estimativas que aparecem
          pequenas e em baixo no comparativo"). */}
    </Centro>
  );
}

/* ---------------------------------------------------------------- fim -- */

/**
 * A ultima tela do portal, no molde da tela final dos posts: o simbolo (que
 * chega voando do obrigado), a escrita (a unica vez que ela aparece), o
 * titulo com o brilho do enxame e o botao dourado, que baixa o video da
 * pessoa (pedido de 17/12/2026: "vai sair o baixar imagem e entra o baixar
 * video"). O cartao em imagem, a chave "Mostrar quanto rendeu" e o aviso
 * legal sairam no mesmo dia, tambem a pedido ("esse card nao gosto, bota no
 * lugar escrito 'sua retrospectiva amaan'").
 *
 * O video sai da rota `/portal/retrospectiva/video`, que confere a sessao e
 * redireciona para o Storage. Sem video gravado, a tela so leva à carteira.
 */
function TelaDoVideo({ ano, temVideo, aoFechar }: { ano: number; temVideo: boolean; aoFechar: () => void }) {
  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center">
      <span data-par="simbolo" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/retrospectiva/simbolo-dourado.webp"
          alt=""
          width={300}
          height={300}
          draggable={false}
          className="block h-[calc(150*var(--u))] w-[calc(150*var(--u))] select-none"
        />
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/retrospectiva/escrita-marinho.webp"
        alt="Amaan Incorporadora"
        width={760}
        height={190}
        draggable={false}
        className="retro-escrita mt-[calc(28*var(--u))] h-auto w-[calc(420*var(--u))] select-none [@media(max-height:700px)]:hidden"
        style={atraso(ENTRADA + 500)}
      />
      <div className="relative mt-[calc(120*var(--u))]">
        <Titulo l1="Sua retrospectiva" l2="Amaan." t={112} inicio={ENTRADA + 900} />
        <Pontos gerar={formacaoDaPoeira} className="absolute inset-0" />
      </div>

      {/* A mola vai no botao, e nao no bloco: opacidade animada num ancestral
          tira do vidro o que embaçar. O pulso é so `transform`. */}
      <div className="pointer-events-auto mt-[calc(96*var(--u))] w-full max-w-xs">
        <div className="retro-pulso flex" style={atraso(ENTRADA + 2500)}>
          {temVideo ? (
            <a
              href={`/portal/retrospectiva/video?ano=${ano}`}
              download={`retrospectiva-amaan-${ano}.mp4`}
              className="retro-vidro capsula ouro retro-botao retro-brilho retro-mola toque w-full"
              style={atraso(ENTRADA + 1800)}
            >
              <span aria-hidden className="retro-reflexo" />
              <IconeBaixar className="h-[1em] w-[1em]" />
              Baixar vídeo
            </a>
          ) : (
            <button
              type="button"
              onClick={aoFechar}
              className="retro-vidro capsula ouro retro-botao retro-brilho retro-mola toque w-full"
              style={atraso(ENTRADA + 1800)}
            >
              <span aria-hidden className="retro-reflexo" />
              Ver minha carteira
            </button>
          )}
        </div>
      </div>

      {temVideo && (
        <button
          type="button"
          onClick={aoFechar}
          className="retro-peca toque retro-corpo pointer-events-auto mt-[calc(16*var(--u))] rounded-full px-4 py-2 font-semibold text-[var(--f-texto)]"
          style={{ ...atraso(ENTRADA + 2100), animationFillMode: "backwards" }}
        >
          Ver minha carteira
        </button>
      )}
    </div>
  );
}

/**
 * O fecho do video, no lugar da tela final: o simbolo grande (que chega
 * voando do obrigado), a escrita e o ano. Fica `FIM_DO_VIDEO` e o video acaba.
 */
function TelaDoFim({ ano }: { ano: number }) {
  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center">
      <span data-par="simbolo" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/retrospectiva/simbolo-dourado.webp"
          alt=""
          width={300}
          height={300}
          draggable={false}
          className="block h-[calc(220*var(--u))] w-[calc(220*var(--u))] select-none"
        />
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/retrospectiva/escrita-marinho.webp"
        alt="Amaan Incorporadora"
        width={760}
        height={190}
        draggable={false}
        className="retro-escrita mt-[calc(28*var(--u))] h-auto w-[calc(560*var(--u))] select-none"
        style={atraso(ENTRADA + 500)}
      />
      <Chip espera={ENTRADA + 1100} className="mt-[calc(72*var(--u))]">
        Retrospectiva {ano}
      </Chip>
    </div>
  );
}
