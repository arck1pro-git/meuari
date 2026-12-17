"use client";

import { createContext, useContext, useLayoutEffect, useRef, type HTMLAttributes } from "react";
import { pontosDoAno } from "./retrospectiva-cartao";
import { soar } from "./retrospectiva-som";
import { RITMO } from "./retrospectiva-tempo";

/**
 * O enxame de pontos da retrospectiva: um `<canvas>` so, que atravessa a
 * retrospectiva inteira, com um ponto por dia do ano.
 *
 * É o fio do reel de referencia (16/12/2026), pedido em 17/12/2026 ("nao podem
 * ser slides separados, devem ser uma coisa so"): os mesmos pontos formam o
 * ano, viram um anel em volta da inicial, implodem e explodem nos dias do ano,
 * colapsam num ponto, viram poeira dourada em volta do rendimento, sobem em
 * colunas mes a mes, se fecham num disco que vira o globo, voltam num anel em
 * volta do simbolo e, no fim, entram no cartao.
 *
 * Cada tela diz onde os pontos ficam com um `<Pontos>`: uma caixa vazia no
 * lugar da formacao, medida pela cadeia de `offsetLeft`/`offsetTop`, que
 * ignora `transform` (a tela nova ainda esta assentando quando é medida). O
 * palco (`Retrospectiva`) pede a formacao da tela da vez e o enxame viaja ate
 * ela, de onde estiver — no meio de uma viagem, inclusive.
 *
 * O desenho é um laco so de `requestAnimationFrame`, com o tempo da
 * retrospectiva (para quando o dedo segura), e os pontos saem em poucos `fill`
 * por quadro: os do mesmo tom e da mesma faixa de opacidade vao no mesmo
 * caminho. Parado e sem nada girando, o laco dorme. Com movimento reduzido,
 * cada formacao aparece pronta.
 */

export type Caixa = { x: number; y: number; w: number; h: number };
type Ponto2 = { x: number; y: number };

/** Os tons: o fraco (a tinta bem clara), o ouro e a tinta (azul-marinho). */
export const FRACO = 0;
export const OURO = 1;
export const TINTA = 2;
const TONS = 3;
/** Em quantas faixas a opacidade é agrupada para desenhar. */
const FAIXAS = 5;

/** Onde cada ponto fica, e como chega la. */
export type Formacao = {
  x: Float32Array;
  y: Float32Array;
  r: Float32Array;
  a: Float32Array;
  tom: Uint8Array;
  /** De 0 a 1: a vez de cada ponto, espalhada em `cascata` ms. */
  ordem: Float32Array;
  cascata: number;
  /** Quanto cada ponto leva na viagem. */
  viagem: number;
  /** A formacao inteira gira em volta de um centro, em radianos por segundo. */
  giro?: { cx: number; cy: number; vel: number };
  /** Cada ponto flutua em volta do lugar, ate tantos px. */
  oscilar?: number;
  /** Depois de chegar, os pontos apagam: o globo toma o lugar deles. */
  sumir?: { em: number; dur: number };
  /**
   * Depois de chegar, os pontos andam juntos ate um segundo lugar, de outro
   * tamanho e opacidade, em `em` ms desde o inicio, por `dur` ms: as
   * bolinhas dos meses se juntam e viram as barras.
   */
  juntar?: { em: number; dur: number; x: Float32Array; y: Float32Array; r: Float32Array; a: Float32Array };
};

export type GeradorDeFormacao = (caixa: Caixa, u: number, n: number) => Formacao;

function nova(n: number, cascata: number, viagem: number): Formacao {
  return {
    x: new Float32Array(n),
    y: new Float32Array(n),
    r: new Float32Array(n),
    a: new Float32Array(n),
    tom: new Uint8Array(n),
    ordem: new Float32Array(n),
    cascata,
    viagem,
  };
}

/** Um sorteio fixo de 0 a 1 por indice: sempre o mesmo, sem `Math.random`. */
const acaso = (i: number, semente = 1) => {
  const v = Math.sin(i * 12.9898 + semente * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const entrando = (t: number) => t ** 3;
const saindo = (t: number) => 1 - (1 - t) ** 3;
/** Passa um pouco do tamanho e volta, como um selo que estoura. */
const estourar = (t: number) => {
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

type Opcoes = {
  /** Os pontos passam por aqui antes de seguir: o mergulho num ponto. */
  via?: Ponto2;
  /** Todos nascem aqui, do tamanho zero: quando vinham apagados. */
  de?: Ponto2;
  /** Ponto a ponto, do tamanho zero no proprio lugar: a primeira entrada. */
  surgir?: boolean;
  /** Quanto esperar antes de sair, em ms. */
  espera?: number;
  /** Sem viagem: ja no lugar (movimento reduzido, tela que mudou de tamanho). */
  instantaneo?: boolean;
};

/** Quanto leva o colapso ate o ponto, e quando a explosao pode comecar. */
const COLAPSO = 480;
const NO_PONTO = 620;

export class Enxame {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly observador: ResizeObserver;
  private alvo: Formacao | null = null;
  private comVia = false;
  /** O estado de partida de cada ponto, na hora em que a formacao mudou. */
  private readonly ox: Float32Array;
  private readonly oy: Float32Array;
  private readonly or: Float32Array;
  private readonly oa: Float32Array;
  private readonly otom: Uint8Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  /** Os tempos de cada ponto: colapso (a0 → a1) e viagem (b0 → b1). */
  private readonly a0: Float32Array;
  private readonly a1: Float32Array;
  private readonly b0: Float32Array;
  private readonly b1: Float32Array;
  private inicio = 0;
  private fim = 0;
  private agora = 0;
  private antes = 0;
  private quadroPedido = 0;
  private largura = 0;
  private altura = 0;
  private vaiSumir = false;
  /** O ponto da vez, calculado por `calcular` (sem alocar a cada quadro). */
  private px = 0;
  private py = 0;
  private pr = 0;
  private pa = 0;
  private ptom = 0;
  /** A tela mudou de tamanho: quem montou refaz a formacao, ja no lugar. */
  aoMudarDeTamanho: (() => void) | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly n: number,
    private readonly pausa: { readonly current: boolean },
    private readonly reduzido: boolean,
  ) {
    this.ctx = canvas.getContext("2d");
    this.ox = new Float32Array(n);
    this.oy = new Float32Array(n);
    this.or = new Float32Array(n);
    this.oa = new Float32Array(n);
    this.otom = new Uint8Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.a0 = new Float32Array(n);
    this.a1 = new Float32Array(n);
    this.b0 = new Float32Array(n);
    this.b1 = new Float32Array(n);
    this.ajustar();
    this.observador = new ResizeObserver(() => {
      const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight];
      if (w === this.largura && h === this.altura) return;
      this.ajustar();
      this.aoMudarDeTamanho?.();
      this.desenhar();
    });
    this.observador.observe(canvas);
  }

  /** Se os pontos estao apagados (ou vao apagar): o proximo nasce da ponte. */
  get oculto() {
    return this.vaiSumir;
  }

  destruir() {
    cancelAnimationFrame(this.quadroPedido);
    this.quadroPedido = 0;
    this.observador.disconnect();
  }

  formar(f: Formacao, o: Opcoes = {}) {
    const t = this.agora;
    const n = this.n;
    const anterior = this.alvo;
    for (let i = 0; i < n; i++) {
      if (o.surgir || !anterior) {
        this.ox[i] = f.x[i];
        this.oy[i] = f.y[i];
        this.or[i] = 0;
        this.oa[i] = f.a[i];
        this.otom[i] = f.tom[i];
      } else if (o.de) {
        this.ox[i] = o.de.x;
        this.oy[i] = o.de.y;
        this.or[i] = 0;
        this.oa[i] = 1;
        this.otom[i] = f.tom[i];
      } else {
        this.calcular(i, t);
        this.ox[i] = this.px;
        this.oy[i] = this.py;
        this.or[i] = this.pr;
        this.oa[i] = this.pa;
        this.otom[i] = this.ptom;
      }
    }

    const espera = o.espera ?? 0;
    const ja = o.instantaneo || this.reduzido;
    this.alvo = f;
    this.inicio = t + espera;
    this.comVia = !!o.via && !ja;
    this.vaiSumir = !!f.sumir || f.a.every((a) => a === 0);
    let fim = t;
    for (let i = 0; i < n; i++) {
      if (ja) {
        this.b0[i] = t;
        this.b1[i] = t;
        continue;
      }
      if (this.comVia && o.via) {
        // Um ponto so, mas nao um pixel so: cada um cai perto do centro.
        const angulo = acaso(i, 7) * Math.PI * 2;
        const raio = acaso(i, 8) * 3.5;
        this.vx[i] = o.via.x + Math.cos(angulo) * raio;
        this.vy[i] = o.via.y + Math.sin(angulo) * raio;
        this.a0[i] = t + espera + acaso(i, 9) * 120;
        this.a1[i] = this.a0[i] + COLAPSO;
        this.b0[i] = t + espera + NO_PONTO + f.ordem[i] * f.cascata;
      } else {
        this.b0[i] = t + espera + f.ordem[i] * f.cascata;
      }
      this.b1[i] = this.b0[i] + f.viagem;
      if (this.b1[i] > fim) fim = this.b1[i];
    }
    if (f.sumir) fim = Math.max(fim, this.inicio + f.sumir.em + f.sumir.dur);
    if (f.juntar) fim = Math.max(fim, this.inicio + f.juntar.em + f.juntar.dur);
    this.fim = fim;
    // O som das bolinhas (`retrospectiva-som.ts`): cada pouso, no tempo de
    // verdade (o relogio daqui anda no RITMO). Apagar e assentar ja no lugar
    // nao soam.
    if (!ja && !this.vaiSumir) {
      const chegadas: number[] = [];
      for (let i = 0; i < n; i++) if (f.a[i] > 0) chegadas.push((this.b1[i] - t) / RITMO);
      soar({ tipo: "pontos", chegadas, mergulho: this.comVia ? (espera + NO_PONTO) / RITMO : undefined });
      if (f.juntar) soar({ tipo: "juntar", dur: f.juntar.dur / RITMO }, (espera + f.juntar.em) / RITMO);
    }
    // Desenha ja o primeiro quadro; o laco segue enquanto houver viagem, giro
    // ou flutuacao (com movimento reduzido, nao segue).
    this.desenhar();
    this.acordar();
  }

  /** Apaga os pontos onde estao: a tela da vez nao tem formacao. */
  esconder(dur = 420) {
    const atual = this.alvo;
    if (!atual) return;
    const n = this.n;
    const f = nova(n, 0, dur);
    for (let i = 0; i < n; i++) {
      this.calcular(i, this.agora);
      f.x[i] = this.px;
      f.y[i] = this.py;
      f.r[i] = this.pr;
      f.a[i] = 0;
      f.tom[i] = this.ptom;
    }
    this.formar(f);
  }

  private ajustar() {
    this.largura = this.canvas.clientWidth;
    this.altura = this.canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.largura * dpr);
    this.canvas.height = Math.round(this.altura * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private acordar() {
    if (this.quadroPedido || this.reduzido) return;
    this.antes = performance.now();
    this.quadroPedido = requestAnimationFrame(this.quadro);
  }

  private readonly quadro = (instante: number) => {
    this.quadroPedido = 0;
    const parado = this.pausa.current;
    if (!parado) this.agora += (instante - this.antes) * RITMO;
    this.antes = instante;
    if (!parado) this.desenhar();
    const f = this.alvo;
    const vivo = !!f && (this.agora < this.fim || !!f.giro || !!f.oscilar);
    if (vivo) this.quadroPedido = requestAnimationFrame(this.quadro);
  };

  /** Onde o ponto `i` esta no tempo `t`, em `px`, `py`, `pr`, `pa`, `ptom`. */
  private calcular(i: number, t: number) {
    const f = this.alvo;
    if (!f) {
      this.px = this.py = this.pr = this.pa = 0;
      this.ptom = FRACO;
      return;
    }
    const decorrido = t - this.inicio;
    let tx = f.x[i];
    let ty = f.y[i];
    if (f.giro && !this.reduzido) {
      const angulo = (f.giro.vel * Math.max(0, decorrido)) / 1000;
      const c = Math.cos(angulo);
      const s = Math.sin(angulo);
      const dx = tx - f.giro.cx;
      const dy = ty - f.giro.cy;
      tx = f.giro.cx + dx * c - dy * s;
      ty = f.giro.cy + dx * s + dy * c;
    }
    if (f.oscilar && !this.reduzido) {
      const fase = i * 2.39996;
      const w = 0.0007 + acaso(i, 4) * 0.0008;
      tx += Math.sin(t * w + fase) * f.oscilar;
      ty += Math.cos(t * w * 1.3 + fase) * f.oscilar;
    }
    let tr = f.r[i];
    let ta = f.a[i];
    if (f.juntar) {
      // Com movimento reduzido, ja junto: a tela aparece pronta.
      const j = f.juntar;
      const p = this.reduzido ? 1 : suave(limitar((decorrido - j.em) / j.dur, 0, 1));
      if (p > 0) {
        tx += (j.x[i] - tx) * p;
        ty += (j.y[i] - ty) * p;
        tr += (j.r[i] - tr) * p;
        ta += (j.a[i] - ta) * p;
      }
    }
    if (f.sumir) ta *= 1 - limitar((decorrido - f.sumir.em) / f.sumir.dur, 0, 1);
    const ttom = f.tom[i];

    if (this.comVia) {
      const a0 = this.a0[i];
      const a1 = this.a1[i];
      const b0 = this.b0[i];
      const b1 = this.b1[i];
      const rVia = Math.min(this.or[i], 1.8);
      if (t <= a0) {
        this.px = this.ox[i];
        this.py = this.oy[i];
        this.pr = this.or[i];
        this.pa = this.oa[i];
        this.ptom = this.otom[i];
      } else if (t < a1) {
        const p = (t - a0) / (a1 - a0);
        const e = entrando(p);
        this.px = this.ox[i] + (this.vx[i] - this.ox[i]) * e;
        this.py = this.oy[i] + (this.vy[i] - this.oy[i]) * e;
        this.pr = this.or[i] + (rVia - this.or[i]) * p;
        this.pa = this.oa[i] + (1 - this.oa[i]) * p;
        this.ptom = this.otom[i];
      } else if (t < b0) {
        this.px = this.vx[i];
        this.py = this.vy[i];
        this.pr = rVia;
        this.pa = 1;
        this.ptom = ttom;
      } else if (t < b1) {
        const p = (t - b0) / (b1 - b0);
        const e = saindo(p);
        this.px = this.vx[i] + (tx - this.vx[i]) * e;
        this.py = this.vy[i] + (ty - this.vy[i]) * e;
        this.pr = rVia + (tr - rVia) * estourar(p);
        this.pa = 1 + (ta - 1) * p;
        this.ptom = ttom;
      } else {
        this.px = tx;
        this.py = ty;
        this.pr = tr;
        this.pa = ta;
        this.ptom = ttom;
      }
      return;
    }

    const b0 = this.b0[i];
    const b1 = this.b1[i];
    if (t <= b0 && b1 > b0) {
      this.px = this.ox[i];
      this.py = this.oy[i];
      this.pr = this.or[i];
      this.pa = this.oa[i];
      this.ptom = this.otom[i];
    } else if (t < b1) {
      const p = (t - b0) / (b1 - b0);
      const e = suave(p);
      this.px = this.ox[i] + (tx - this.ox[i]) * e;
      this.py = this.oy[i] + (ty - this.oy[i]) * e;
      this.pr = this.or[i] + (tr - this.or[i]) * (tr > this.or[i] ? estourar(p) : e);
      this.pa = this.oa[i] + (ta - this.oa[i]) * p;
      this.ptom = p < 0.5 ? this.otom[i] : ttom;
    } else {
      this.px = tx;
      this.py = ty;
      this.pr = tr;
      this.pa = ta;
      this.ptom = ttom;
    }
  }

  private desenhar() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.largura, this.altura);
    if (!this.alvo) return;

    const caminhos: (Path2D | null)[] = Array.from({ length: TONS * (FAIXAS + 1) }, () => null);
    for (let i = 0; i < this.n; i++) {
      this.calcular(i, this.agora);
      const r = this.pr;
      if (r < 0.3 || this.pa < 0.04) continue;
      const faixa = Math.min(FAIXAS, Math.max(1, Math.round(this.pa * FAIXAS)));
      const k = this.ptom * (FAIXAS + 1) + faixa;
      const caminho = (caminhos[k] ??= new Path2D());
      caminho.moveTo(this.px + r, this.py);
      caminho.arc(this.px, this.py, r, 0, Math.PI * 2);
    }

    // O dourado da marca, da esquerda para a direita do palco.
    const ouro = ctx.createLinearGradient(this.largura * 0.12, 0, this.largura * 0.88, 0);
    ouro.addColorStop(0, "#e3bd83");
    ouro.addColorStop(0.48, "#caa063");
    ouro.addColorStop(1, "#af8951");
    const cores: (string | CanvasGradient)[] = ["rgba(17, 23, 41, 0.13)", ouro, "#111729"];
    caminhos.forEach((caminho, k) => {
      if (!caminho) return;
      ctx.globalAlpha = (k % (FAIXAS + 1)) / FAIXAS;
      ctx.fillStyle = cores[Math.floor(k / (FAIXAS + 1))];
      ctx.fill(caminho);
    });
    ctx.globalAlpha = 1;
  }
}

/* ------------------------------------------------------------ formacoes -- */

/** O ano em pontos: os algarismos em ouro, a grade em volta bem clara. */
export const formacaoDoAno =
  (ano: number): GeradorDeFormacao =>
  (c, _u, n) => {
    const { colunas, acesos } = pontosDoAno(ano);
    const f = nova(n, 1000, 900);
    const celula = c.w / colunas;
    const doAlgarismo = acesos.flatMap((aceso, i) => (aceso ? [i] : []));
    for (let i = 0; i < n; i++) {
      // Os pontos que sobram ficam apagados dentro dos algarismos: é de la
      // que eles saem na proxima formacao.
      const k = i < acesos.length ? i : doAlgarismo[i % doAlgarismo.length];
      f.x[i] = c.x + ((k % colunas) + 0.5) * celula;
      f.y[i] = c.y + (Math.floor(k / colunas) + 0.5) * celula;
      if (i < acesos.length) {
        f.r[i] = celula * (acesos[i] ? 0.4 : 0.14);
        f.tom[i] = acesos[i] ? OURO : FRACO;
        f.a[i] = 1;
      } else {
        f.tom[i] = OURO;
      }
      f.ordem[i] = acaso(i);
    }
    return f;
  };

/**
 * Um anel de pontos em volta de um circulo, como os ponteiros de um relogio:
 * um ponto de ouro maior a cada `marca`, os outros em tinta bem leve. Gira
 * devagar. Os pontos que sobram ficam apagados no proprio anel.
 */
const formacaoDeAnel =
  ({ folga, quantos, marca, vel }: { folga: number; quantos: number; marca: number; vel: number }): GeradorDeFormacao =>
  (c, u, n) => {
    const f = nova(n, 520, 1100);
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    const raio = c.w / 2 + folga * u;
    f.giro = { cx, cy, vel };
    for (let i = 0; i < n; i++) {
      const k = i % quantos;
      const angulo = i < quantos ? -Math.PI / 2 + (k / quantos) * Math.PI * 2 : acaso(i) * Math.PI * 2;
      f.x[i] = cx + Math.cos(angulo) * raio;
      f.y[i] = cy + Math.sin(angulo) * raio;
      if (i < quantos) {
        const grande = k % marca === 0;
        f.r[i] = grande ? Math.max(2.6, 8.5 * u) : Math.max(1.5, 4.5 * u);
        f.tom[i] = grande ? OURO : TINTA;
        f.a[i] = grande ? 1 : 0.28;
      } else {
        f.tom[i] = TINTA;
      }
      f.ordem[i] = i < quantos ? k / quantos : acaso(i);
    }
    return f;
  };

/** O anel em volta do simbolo, no obrigado: gira para o outro lado. */
export const formacaoDoAnelDoSimbolo = formacaoDeAnel({ folga: 56, quantos: 72, marca: 3, vel: -0.14 });

export const COLUNAS_DOS_DIAS = 23;
/** Quanto a onda de pontos dos dias leva, e o contador junto. */
export const ONDA = 1900;

/**
 * Os dias do ano em grade, um ponto por dia: os que o dinheiro rendeu em ouro,
 * acendendo em onda, do primeiro ao ultimo; os de antes, bem claros.
 */
export const formacaoDosDias =
  (total: number, primeiro: number): GeradorDeFormacao =>
  (c, _u, n) => {
    const f = nova(n, ONDA, 700);
    const celula = c.w / COLUNAS_DOS_DIAS;
    const rendendo = Math.max(1, total - primeiro);
    for (let i = 0; i < n; i++) {
      const d = Math.min(i, total - 1);
      f.x[i] = c.x + ((d % COLUNAS_DOS_DIAS) + 0.5) * celula;
      f.y[i] = c.y + (Math.floor(d / COLUNAS_DOS_DIAS) + 0.5) * celula;
      if (i >= total) {
        f.tom[i] = OURO;
        continue;
      }
      const aceso = d >= primeiro;
      f.r[i] = celula * (aceso ? 0.36 : 0.22);
      f.tom[i] = aceso ? OURO : FRACO;
      f.a[i] = 1;
      f.ordem[i] = aceso ? (d - primeiro) / rendendo : acaso(i) * 0.08;
    }
    return f;
  };

/** Poeira dourada numa faixa em volta do numero do rendimento, flutuando. */
export const formacaoDaPoeira: GeradorDeFormacao = (c, u, n) => {
  const f = nova(n, 700, 1200);
  f.oscilar = 3;
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  // Uma faixa justa em volta do numero: alta demais, a poeira subiria na
  // legenda de cima e desceria nos chips de baixo.
  const rx = c.w / 2 + 24 * u;
  const ry = c.h / 2 + 22 * u;
  const visiveis = Math.min(n, 140);
  for (let i = 0; i < n; i++) {
    const angulo = acaso(i, 1) * Math.PI * 2;
    const longe = acaso(i, 2) ** 1.6;
    f.x[i] = cx + Math.cos(angulo) * rx * (1 + 0.6 * longe);
    f.y[i] = cy + Math.sin(angulo) * ry * (1 + 0.35 * longe);
    f.tom[i] = OURO;
    if (i < visiveis) {
      f.r[i] = 1 + 2.6 * acaso(i, 3);
      f.a[i] = 0.35 + 0.65 * acaso(i, 4);
    }
    f.ordem[i] = acaso(i, 5);
  }
  return f;
};

/**
 * Quantos pontos tem cada coluna dos meses, a mesma conta no enxame e na
 * ponte da tela. A coluna cheia usa os pontos que cabem em doze delas,
 * deixando uma folga: o ano todo igual (o caso comum) ainda enche as doze.
 */
export function geometriaDasColunas(valores: number[], n: number) {
  const linhas = Math.round(limitar((n * 0.85) / Math.max(1, valores.length), 8, 26));
  const maior = Math.max(0, ...valores) || 1;
  const pontos = valores.map((v) => (v > 0 ? Math.max(1, Math.round((v / maior) * linhas)) : 0));
  return { linhas, pontos };
}

/** Quando as bolinhas dos meses se juntam em barras, e quanto leva. */
export const JUNTAR_AS_COLUNAS = { em: 2700, dur: 750 };

/**
 * Os meses em colunas de pontos, subindo da base: o melhor mes em ouro (ou
 * todos os que renderam, quando empatam), os outros em tinta leve. Depois que
 * chegam, as bolinhas de cada mes se juntam numa barra grossa, de ponta
 * redonda (pedido de 17/12/2026: "as bolinhas devem se juntar e formar barras
 * mais grossas").
 *
 * A barra é feita das proprias bolinhas: crescem ate a largura dela e se
 * sobrepoem. Os pontos do mesmo tom saem num caminho so (`desenhar`), entao a
 * sobra nao escurece: a barra fica de uma cor. Os pontos que sobram do ano
 * (os que nao cabem nas colunas) entram nas barras tambem, apagados ate a
 * hora de juntar, para elas ficarem densas e de borda lisa.
 */
export const formacaoDasColunas =
  (valores: number[], destaque: number | null): GeradorDeFormacao =>
  (c, u, n) => {
    const g = geometriaDasColunas(valores, n);
    const meses = Math.max(1, valores.length);
    const coluna = c.w / meses;
    const passo = c.h / g.linhas;
    const raio = Math.min(coluna * 0.3, passo * 0.38);
    const base = c.y + c.h;
    const f = nova(n, 1100, 900);
    const juntar = {
      ...JUNTAR_AS_COLUNAS,
      x: new Float32Array(n),
      y: new Float32Array(n),
      r: new Float32Array(n),
      a: new Float32Array(n),
    };
    const dourada = (m: number) => valores[m] > 0 && (destaque === null || m === destaque);
    const opacidade = (m: number) => (dourada(m) ? 1 : 0.2);

    // Os pontos que sobram, repartidos pelas barras na proporcao da altura.
    const usados = g.pontos.reduce((soma, p) => soma + p, 0);
    const sobra = Math.max(0, n - usados);
    const extras = g.pontos.map((p) => (usados ? Math.floor((sobra * p) / usados) : 0));

    // A barra: ate 62% da coluna, e nao mais que 76 px do quadro de 1080.
    const largura = Math.min(coluna * 0.62, 76 * u);
    let i = 0;
    let livre = usados;
    for (let m = 0; m < meses && i < n; m++) {
      const proprios = g.pontos[m];
      if (proprios === 0) continue;
      const altura = proprios * passo;
      const rb = Math.min(largura / 2, altura / 2);
      const cx = c.x + (m + 0.5) * coluna;
      // Os centros vao de uma ponta a outra da barra, por igual.
      const vagas = proprios + extras[m];
      const vao = vagas > 1 ? (altura - 2 * rb) / (vagas - 1) : 0;
      const yDaVaga = (s: number) => (vagas > 1 ? base - rb - s * vao : base - altura / 2);
      const ocupada = new Uint8Array(vagas);
      for (let j = 0; j < proprios && i < n; j++, i++) {
        const vaga = proprios === 1 ? Math.floor((vagas - 1) / 2) : Math.round((j * (vagas - 1)) / (proprios - 1));
        ocupada[vaga] = 1;
        f.x[i] = cx;
        f.y[i] = base - (j + 0.5) * passo;
        f.r[i] = raio;
        f.tom[i] = dourada(m) ? OURO : TINTA;
        f.a[i] = opacidade(m);
        f.ordem[i] = (m / meses) * 0.55 + (j / g.linhas) * 0.45;
        juntar.x[i] = cx;
        juntar.y[i] = yDaVaga(vaga);
        juntar.r[i] = rb;
        juntar.a[i] = opacidade(m);
      }
      // As sobras: apagadas na base da coluna, e acesas dentro da barra.
      for (let s = 0; s < vagas && livre < n; s++) {
        if (ocupada[s]) continue;
        const k = livre++;
        f.x[k] = cx;
        f.y[k] = base;
        f.r[k] = raio;
        f.tom[k] = dourada(m) ? OURO : TINTA;
        f.a[k] = 0;
        f.ordem[k] = acaso(k, 2);
        juntar.x[k] = cx;
        juntar.y[k] = yDaVaga(s);
        juntar.r[k] = rb;
        juntar.a[k] = opacidade(m);
      }
    }
    // O que ainda sobra (o arredondamento), apagado na base.
    for (; livre < n; livre++) {
      const x = c.x + (Math.floor(acaso(livre) * meses) + 0.5) * coluna;
      f.x[livre] = juntar.x[livre] = x;
      f.y[livre] = juntar.y[livre] = base;
      f.tom[livre] = TINTA;
      f.ordem[livre] = acaso(livre, 2);
    }
    f.juntar = juntar;
    return f;
  };

/**
 * Um disco cheio no lugar do globo (o girassol: cada ponto no angulo de ouro),
 * que apaga quando o globo aparece por cima: o campo de pontos vira a esfera.
 */
export const formacaoDoDisco =
  (sumirEm: number): GeradorDeFormacao =>
  (c, _u, n) => {
    const f = nova(n, 450, 1000);
    f.sumir = { em: sumirEm, dur: 600 };
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    // O raio do globo no canvas dele (`retrospectiva-globo.tsx`): 40% do lado.
    const raio = c.w * 0.4;
    for (let i = 0; i < n; i++) {
      const longe = raio * Math.sqrt((i + 0.5) / n);
      const angulo = i * 2.399963;
      f.x[i] = cx + Math.cos(angulo) * longe;
      f.y[i] = cy + Math.sin(angulo) * longe;
      f.r[i] = Math.max(1.3, raio / 85);
      f.tom[i] = TINTA;
      f.a[i] = 0.5;
      f.ordem[i] = longe / raio;
    }
    return f;
  };

/* ------------------------------------------------------------ na tela -- */

/**
 * A caixa de um elemento no palco (o `<dialog>`), pela cadeia de
 * `offsetParent`: sem os `transform` do caminho, isto é, onde ele vai ficar
 * quando a tela assentar.
 */
export function caixaNoPalco(el: HTMLElement): Caixa {
  const palco = el.closest("dialog");
  let x = 0;
  let y = 0;
  let atual: HTMLElement | null = el;
  while (atual && atual !== palco) {
    x += atual.offsetLeft;
    y += atual.offsetTop;
    atual = atual.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/** Um pixel do quadro de 1080 dos posts, na tela de agora. */
function unidadeDe(el: HTMLElement): number {
  const quadro = el.closest<HTMLElement>(".retro-quadro");
  return (quadro?.clientWidth ?? 375) / 1080;
}

type RegistroDaTela = {
  /** Quantos pontos tem o enxame: os dias do ano. */
  n: number;
  registrar: (gerar: (() => Formacao | null) | null) => void;
};

/** Cada tela do palco diz por aqui onde os pontos dela ficam. */
export const TelaDoEnxame = createContext<RegistroDaTela | null>(null);

/**
 * O lugar de uma formacao na tela: uma caixa vazia, que o enxame mede quando
 * a tela chega. Aceita os `data-*` da coreografia (`data-ponte`).
 */
export function Pontos({ gerar, ...resto }: { gerar: GeradorDeFormacao } & HTMLAttributes<HTMLDivElement>) {
  const caixa = useRef<HTMLDivElement>(null);
  const registro = useContext(TelaDoEnxame);
  useLayoutEffect(() => {
    if (!registro) return;
    registro.registrar(() => {
      const el = caixa.current;
      return el ? gerar(caixaNoPalco(el), unidadeDe(el), registro.n) : null;
    });
    return () => registro.registrar(null);
  });
  return <div ref={caixa} aria-hidden {...resto} />;
}
