"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { lerAba, ROTA_DA_ABA } from "./abas";

/**
 * Avisa o servidor de que uma tela foi aberta, e de quanto tempo ela ficou.
 *
 * **Por que no cliente, e nao no servidor.** Registrar dentro de cada `page.tsx`
 * parece mais direto e mede outra coisa: o Next faz *prefetch* dos links em
 * volta, entao a pagina roda no servidor sem ninguem ter aberto nada — e, na
 * volta, uma tela servida do cache do roteador nao roda de novo. Um caminho
 * conta visita a mais, o outro a menos. Aqui é o proprio navegador dizendo o que
 * apareceu na tela.
 *
 * **Por que dentro da `Moldura`.** Ela é o layout do grupo `(app)`, e layout
 * **nao remonta** na troca de rota — é o motivo de ela existir. Um efeito com
 * dependencia em `usePathname()` dispara entao exatamente uma vez por navegacao,
 * que é a contagem que se quer. No `layout.tsx`, que é de servidor, o efeito
 * veria só a primeira entrada.
 *
 * **O tempo é medido pela aba a frente, e nao pelo relogio.** Quem abre o
 * portal, troca para o WhatsApp e volta vinte minutos depois nao ficou vinte
 * minutos no portal. `visibilitychange` marca as duas pontas, e o que se soma é
 * só o intervalo visivel.
 *
 * O envio da saida é a parte fraca, e nao ha como nao ser: a aba pode ser
 * fechada sem aviso, o iOS encerra o processo quando quer, e `sendBeacon` nao
 * confirma entrega. Por isso o painel nao depende dele — ver a nota sobre a
 * duracao em `lib/admin/acessos.ts`.
 *
 * ---
 *
 * **O que se faz dentro da tela** (pedido de 17/12/2026: "quero que metrifique
 * tudo"). Alem de abrir e fechar, a tela relata:
 *
 * - **cada toque**, com a posicao (para o mapa de calor) e o rotulo do que foi
 *   tocado. O rotulo é a chave `data-metrica` quando a peca tem uma; senao, o
 *   texto curto que a pessoa leu nela, com os digitos trocados por "#". Nunca o
 *   valor de um campo, nunca o que estiver em `.valor-sensivel` ou dentro de
 *   `[data-sem-metrica]`, e link de documento vira só "documento";
 * - **ate onde rolou**, no mesmo envio do tempo;
 * - **quanto de cada video foi visto**, em trechos distintos (`video.played`).
 *
 * Toques e video vao numa fila e saem em lotes, a cada dez segundos e quando a
 * aba esconde, por `sendBeacon`. Cada evento leva o id da tela em que
 * aconteceu; o toque que chega antes de o id voltar espera por ele.
 */

const DESTINO = "/registro-de-acesso";

/** De quanto em quanto tempo a fila de eventos é descarregada. */
const INTERVALO_MS = 10_000;

/** Quantos eventos vao num envio. O mesmo `EVENTOS_POR_ENVIO` do servidor. */
const POR_ENVIO = 40;

/** Teto da fila: um laco de toques nao enche a memoria nem o banco. */
const TETO_DA_FILA = 200;

/** Os videos que o painel conhece pelo nome. O mesmo `VIDEOS` do servidor. */
const VIDEOS = new Set(["mensagem-do-fundador"]);

/** O que conta como "peca tocada" para dar nome ao toque. */
const INTERATIVO = [
  "a[href]",
  "button",
  "summary",
  "label",
  "input",
  "select",
  "textarea",
  '[role="button"]',
  '[role="tab"]',
  '[role="link"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  "[data-metrica]",
].join(",");

/** Onde o texto da tela nao é lido. */
const SEM_LEITURA =
  '.valor-sensivel, [data-sem-metrica], [aria-hidden="true"], script, style';

const CHAVE = /^[a-z0-9-]{1,40}$/;

/** Rotulo maior que isto é frase, e nao nome de botao: vira o papel da peca. */
const ROTULO_MAX = 40;

/** Uma tela aberta: o id chega depois, quando o servidor responde. */
type Tela = { id: string | null; encerrada: boolean; falhou: boolean };

type Evento = { tela: Tela; corpo: Record<string, unknown> };

type EstadoDoVideo = {
  nome: string;
  ms: number;
  duracao: number | null;
  fim: boolean;
  /** As telas em que este video tocou, e o que ja foi mandado para cada uma. */
  enviado: Map<Tela, { ms: number; fim: boolean }>;
};

/*
 * Estado do modulo, e nao do componente: os ouvintes de toque e de video sao
 * do documento inteiro e vivem enquanto a `Moldura` vive; a tela atual é
 * trocada pelo efeito de cada rota.
 */
let telaAtual: Tela | null = null;
let fila: Evento[] = [];
const videos = new Map<HTMLVideoElement, EstadoDoVideo>();

function papelDe(peca: Element): string {
  if (peca instanceof HTMLAnchorElement) return "link";
  if (
    peca instanceof HTMLInputElement ||
    peca instanceof HTMLSelectElement ||
    peca instanceof HTMLTextAreaElement ||
    peca instanceof HTMLLabelElement
  ) {
    return "campo";
  }
  if (peca.getAttribute("role") === "tab") return "aba";
  return "botao";
}

/**
 * Rotulo curto, sem moeda nem separador de numero, guarda os digitos: "6M" e
 * "12M" sao o nome do botao, e nao um valor. O mesmo `CURTO` do servidor.
 */
const CURTO = /^(?=.*\p{L})[\p{L}\p{Nd} ]{1,4}$/u;

/**
 * Espacos juntos e cada numero trocado por um "#" só (fora o rotulo curto): um
 * "#" por digito guardaria o tamanho do valor. O servidor faz o mesmo, e tira
 * tambem o nome da pessoa.
 */
function limpar(texto: string | null | undefined): string {
  const junto = (texto ?? "").replace(/\s+/g, " ").trim();
  return CURTO.test(junto) ? junto : junto.replace(/\d(?:[.,\s]?\d)*/g, "#");
}

/** O texto que a pessoa le na peca, sem o que nao se pode guardar. */
function textoVisivel(peca: Element): string {
  const andarilho = document.createTreeWalker(peca, NodeFilter.SHOW_TEXT, {
    acceptNode: (no) =>
      no.parentElement?.closest(SEM_LEITURA)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  let texto = "";
  while (andarilho.nextNode() && texto.length <= 120) {
    texto += " " + (andarilho.currentNode.textContent ?? "");
  }
  return limpar(texto);
}

function rotuloDe(peca: Element): { alvo: string; origem: string } {
  const papel = papelDe(peca);
  if (peca.closest("[data-sem-metrica]")) return { alvo: papel, origem: "papel" };

  const chave = peca.getAttribute("data-metrica");
  if (chave && CHAVE.test(chave)) return { alvo: chave, origem: "chave" };

  // O nome do documento costuma trazer o nome da pessoa: fica só o que é.
  if (
    peca instanceof HTMLAnchorElement &&
    peca.pathname.startsWith("/arquivo/")
  ) {
    return { alvo: "documento", origem: "papel" };
  }

  let texto = limpar(peca.getAttribute("aria-label"));
  if (
    !texto &&
    (peca instanceof HTMLInputElement ||
      peca instanceof HTMLSelectElement ||
      peca instanceof HTMLTextAreaElement)
  ) {
    // O rotulo do campo, nunca o valor.
    const rotulo = peca.labels?.[0];
    texto =
      (rotulo ? textoVisivel(rotulo) : "") ||
      limpar(peca.getAttribute("name")) ||
      limpar(peca.getAttribute("placeholder"));
  }
  if (!texto) texto = textoVisivel(peca);
  if (!texto) texto = limpar(peca.getAttribute("title"));

  if (!texto || texto.length > ROTULO_MAX) return { alvo: papel, origem: "papel" };
  return { alvo: texto, origem: "texto" };
}

/**
 * A peca esta presa na tela (cabecalho fixo, botao flutuante, dialogo)?
 *
 * O mapa de calor é da pagina: o toque guarda a posicao no documento. Peca
 * presa na janela aparece em qualquer altura da pagina conforme a rolagem, e
 * espalharia pontos onde nao ha nada. Essas entram só na lista de toques.
 */
function presaNaTela(elemento: Element): boolean {
  if (elemento.closest("dialog")) return true;
  for (
    let no: Element | null = elemento;
    no && no !== document.body;
    no = no.parentElement
  ) {
    const posicao = getComputedStyle(no).position;
    if (posicao === "fixed" || posicao === "sticky") return true;
  }
  return false;
}

function aoTocar(evento: MouseEvent) {
  const tela = telaAtual;
  if (!tela || fila.length >= TETO_DA_FILA) return;
  if (!(evento.target instanceof Element)) return;

  const peca = evento.target.closest(INTERATIVO);
  // Senha nao gera evento nenhum, nem a posicao.
  if (peca instanceof HTMLInputElement && peca.type === "password") return;

  const corpo: Record<string, unknown> = { tipo: "toque" };
  if (peca) Object.assign(corpo, rotuloDe(peca));

  // `detail` zero é o clique do teclado (Enter, espaco): nao tem posicao.
  if (evento.detail > 0 && !presaNaTela(evento.target)) {
    const pagina = document.documentElement;
    const largura = window.innerWidth;
    const altura = Math.max(pagina.scrollHeight, window.innerHeight);
    corpo.x = Math.min(1, Math.max(0, evento.clientX / largura));
    corpo.y = Math.min(
      1,
      Math.max(0, (evento.clientY + window.scrollY) / altura),
    );
    corpo.largura = largura;
    corpo.altura = altura;
  }

  fila.push({ tela, corpo });
}

/** O nome do video: a chave dele, ou o arquivo, se for um dos conhecidos. */
function nomeDoVideo(video: HTMLVideoElement): string {
  const chave = video.getAttribute("data-metrica");
  if (chave && VIDEOS.has(chave)) return chave;
  try {
    // Só o nome do arquivo, sem a query: o endereco é assinado.
    const arquivo = new URL(video.currentSrc, location.href).pathname
      .split("/")
      .pop()
      ?.replace(/\.[a-z0-9]+$/i, "");
    if (arquivo && VIDEOS.has(arquivo)) return arquivo;
  } catch {
    // Endereco que nao se le: fica o nome generico.
  }
  return "video";
}

/** Os trechos distintos ja vistos, em ms. Rever o mesmo trecho nao soma. */
function msVistos(video: HTMLVideoElement): number {
  let total = 0;
  for (let i = 0; i < video.played.length; i++) {
    total += video.played.end(i) - video.played.start(i);
  }
  return Math.round(total * 1000);
}

function anotarVideo(video: HTMLVideoElement, tela: Tela | null) {
  let estado = videos.get(video);
  if (!estado) {
    estado = { nome: "video", ms: 0, duracao: null, fim: false, enviado: new Map() };
    videos.set(video, estado);
  }
  estado.nome = nomeDoVideo(video);
  estado.ms = Math.max(estado.ms, msVistos(video));
  if (Number.isFinite(video.duration) && video.duration > 0) {
    estado.duracao = Math.round(video.duration * 1000);
  }
  if (video.ended) estado.fim = true;
  if (tela && !estado.enviado.has(tela)) {
    estado.enviado.set(tela, { ms: 0, fim: false });
  }
}

function aoMexerNoVideo(evento: Event) {
  if (!(evento.target instanceof HTMLVideoElement)) return;
  anotarVideo(evento.target, telaAtual);
  if (evento.type === "ended") videos.get(evento.target)!.fim = true;
}

/** Poe na fila o tempo de video que ainda nao foi mandado. */
function coletarVideos() {
  for (const [video, estado] of videos) {
    if (video.isConnected) anotarVideo(video, null);
    for (const [tela, enviado] of estado.enviado) {
      if (tela.falhou) {
        estado.enviado.delete(tela);
        continue;
      }
      if (!tela.id) continue;
      // Um segundo a mais, ou o fim, justificam outro relato.
      if (estado.ms - enviado.ms >= 1000 || (estado.fim && !enviado.fim)) {
        fila.push({
          tela,
          corpo: {
            tipo: "video",
            alvo: estado.nome,
            ms: estado.ms,
            duracao: estado.duracao,
            fim: estado.fim,
          },
        });
        estado.enviado.set(tela, { ms: estado.ms, fim: estado.fim });
      }
      if (tela.encerrada) estado.enviado.delete(tela);
    }
    if (!video.isConnected && estado.enviado.size === 0) videos.delete(video);
  }
}

/** Manda o que esta pronto. O que ainda espera o id da tela fica. */
function descarregar() {
  coletarVideos();

  const prontos: Record<string, unknown>[] = [];
  const resto: Evento[] = [];
  for (const evento of fila) {
    if (evento.tela.id) prontos.push({ tela: evento.tela.id, ...evento.corpo });
    else if (!evento.tela.falhou) resto.push(evento);
  }
  fila = resto;

  for (let i = 0; i < prontos.length; i += POR_ENVIO) {
    navigator.sendBeacon(
      DESTINO,
      new Blob([JSON.stringify({ eventos: prontos.slice(i, i + POR_ENVIO) })], {
        type: "application/json",
      }),
    );
  }
}

/**
 * Abaixo disso nao se manda nada.
 *
 * Meio segundo é o que separa "olhou a tela" de "passou por ela indo para
 * outra". Sem o piso, cada toque no rodape dispararia um envio de 80 ms que nao
 * muda numero nenhum do painel.
 */
const PISO_MS = 500;

/** O iOS antigo responde por `navigator.standalone`; o resto, por media query. */
function instalado(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

export function Telemetria() {
  const caminho = usePathname();
  const aba = lerAba(useSearchParams().get("aba"));

  /*
   * Os ouvintes do documento inteiro: toque e video. Em captura, porque os
   * eventos de midia nao borbulham, e porque o toque que leva a outra rota
   * precisa ser anotado na tela de onde partiu, antes da troca.
   */
  useEffect(() => {
    const deVideo = ["play", "pause", "ended", "timeupdate"] as const;
    function aoEsconder() {
      if (document.visibilityState === "hidden") descarregar();
    }

    document.addEventListener("click", aoTocar, true);
    for (const tipo of deVideo) {
      document.addEventListener(tipo, aoMexerNoVideo, true);
    }
    document.addEventListener("visibilitychange", aoEsconder);
    window.addEventListener("pagehide", descarregar);
    const relogio = window.setInterval(descarregar, INTERVALO_MS);

    return () => {
      document.removeEventListener("click", aoTocar, true);
      for (const tipo of deVideo) {
        document.removeEventListener(tipo, aoMexerNoVideo, true);
      }
      document.removeEventListener("visibilitychange", aoEsconder);
      window.removeEventListener("pagehide", descarregar);
      window.clearInterval(relogio);
      descarregar();
    };
  }, []);

  /*
   * As abas do /portal trocam de tela sem trocar de rota. Cada uma é gravada
   * com o nome da rota que ela substitui ("/obras", "/portal/historico"…),
   * para o /admin/acessos continuar contando Extrato, Obras e Perfil como
   * contava quando eram rotas — e para a troca de aba abrir uma linha nova,
   * com o tempo dela, como a troca de rota abre.
   */
  const rota = caminho === "/portal" && aba ? ROTA_DA_ABA[aba] : caminho;

  useEffect(() => {
    /*
     * O estado vive dentro do efeito, e nao num `useRef`: ele pertence a *esta*
     * rota, e a troca de rota tem de zerar tudo. Num ref, o tempo de uma tela
     * vazaria para a seguinte.
     */
    let id: string | null = null;
    const tela: Tela = { id: null, encerrada: false, falhou: false };
    telaAtual = tela;
    let somado = 0;
    /** Ate onde a pessoa rolou, de 0 a 1. */
    let rolagem = 0;
    /** Se houve ao menos uma medida. Sem ela, a rolagem nao vai. */
    let medida = false;
    let medindo = false;

    function medirRolagem() {
      medindo = false;
      // Depois da saida, o DOM ja é o da tela seguinte.
      if (tela.encerrada || saiu) return;
      medida = true;
      const altura = document.documentElement.scrollHeight;
      if (altura <= 0) return;
      const visto = (window.scrollY + window.innerHeight) / altura;
      rolagem = Math.max(rolagem, Math.min(1, visto));
    }
    // Uma medida por quadro, no maximo: o evento de rolagem dispara dezenas de
    // vezes por segundo.
    function aoRolar() {
      if (medindo) return;
      medindo = true;
      requestAnimationFrame(medirRolagem);
    }
    let desde: number | null =
      document.visibilityState === "visible" ? performance.now() : null;
    /** A rota ja foi deixada para tras, mas o id ainda nao tinha chegado. */
    let saiu = false;

    function acumular() {
      if (desde === null) return;
      somado += performance.now() - desde;
      desde = null;
    }

    function enviar() {
      if (!id) return;
      const ms = Math.round(
        somado + (desde === null ? 0 : performance.now() - desde),
      );
      if (ms < PISO_MS) return;

      /*
       * `sendBeacon` e nao `fetch`: ele entrega a requisicao ao navegador, que
       * a conclui mesmo depois de a pagina morrer. Um `fetch` disparado no
       * caminho da saida é cancelado junto com o documento.
       *
       * O `Blob` com tipo é o que faz o corpo chegar como JSON — sem ele o
       * beacon manda `text/plain` e o `request.json()` do outro lado recusa.
       */
      navigator.sendBeacon(
        DESTINO,
        new Blob(
          [
            JSON.stringify({
              id,
              ms,
              rolagem: medida ? Math.round(rolagem * 10_000) / 10_000 : undefined,
            }),
          ],
          { type: "application/json" },
        ),
      );
    }

    fetch(DESTINO, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        rota,
        // A largura da janela desmente o `user-agent` quando ele mente — ver a
        // nota da coluna `largura` em `db/acessos.sql`.
        largura: window.innerWidth,
        standalone: instalado(),
      }),
      // Se a navegacao acontecer antes de a resposta voltar, a requisicao ainda
      // completa: a visita aconteceu, e nao se perde por ter sido curta.
      keepalive: true,
    })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((corpo: { id: string | null } | null) => {
        id = corpo?.id ?? null;
        tela.id = id;
        // Sem id, os toques desta tela nao tem onde ser gravados.
        if (!id) tela.falhou = true;
        // A pessoa ja saiu desta rota enquanto o id vinha. O tempo dela esta
        // somado; só faltava para onde mandar. Os toques tambem esperavam.
        if (saiu) {
          enviar();
          descarregar();
        }
      })
      .catch(() => {
        // Rede caiu, sessao venceu, servidor recusou. Medicao de uso nao tem
        // nada a dizer para quem esta usando o app.
        tela.falhou = true;
      });

    /*
     * Manda ja, sem esperar a saida da rota. No celular, "escondeu" é muitas
     * vezes a ultima coisa que se ve antes de o sistema encerrar o processo —
     * esperar o fim da navegacao é apostar num evento que talvez nao venha.
     *
     * Reenviar depois nao estraga nada: o `update` guarda o maior valor.
     */
    function aoEsconder() {
      acumular();
      enviar();
    }

    function aoTrocarVisibilidade() {
      if (document.visibilityState === "hidden") aoEsconder();
      // `??=` e nao `=`: dois eventos seguidos de "voltou" — que acontece ao
      // desbloquear a tela — jogariam a marca para frente e perderiam o
      // intervalo entre eles.
      else desde ??= performance.now();
    }

    document.addEventListener("visibilitychange", aoTrocarVisibilidade);
    window.addEventListener("scroll", aoRolar, { passive: true });
    /*
     * A primeira medida, para a pagina mais curta que a janela, que ja esta
     * vista inteira sem rolar nada. Com espera: logo depois da troca de rota o
     * que esta na tela ainda é o esqueleto do `loading.tsx`, e nao a pagina.
     */
    const primeira = window.setTimeout(medirRolagem, 1500);
    /*
     * `pagehide` direto no `aoEsconder`, e nao no despachante acima: quando ele
     * dispara o `visibilityState` ainda pode estar `visible`, e o despachante
     * entenderia a saida da pagina como uma volta.
     *
     * E `pagehide` e nao `unload`: o `unload` nao dispara com bfcache, e o iOS
     * praticamente só usa bfcache.
     */
    window.addEventListener("pagehide", aoEsconder);

    return () => {
      document.removeEventListener("visibilitychange", aoTrocarVisibilidade);
      window.removeEventListener("pagehide", aoEsconder);
      window.removeEventListener("scroll", aoRolar);
      window.clearTimeout(primeira);

      // Sem medir de novo aqui: a limpeza roda depois de a tela nova entrar,
      // e a medida seria da pagina seguinte. O ouvinte ja guardou o maximo.
      acumular();
      saiu = true;
      enviar();
      tela.encerrada = true;
      if (telaAtual === tela) telaAtual = null;
      descarregar();
    };
  }, [rota]);

  return null;
}
