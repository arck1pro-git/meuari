"use client";

import { useEffect, useMemo, useRef } from "react";
import { distanciaKm, ORIGEM, type Viagem } from "@/lib/portal/equivalencias";
import { pontosDeTerra } from "@/lib/portal/mapa-mundi";
import { tracoDoIcone } from "./icones";
import { soar } from "./retrospectiva-som";
import { RITMO, useAnimacao } from "./retrospectiva-tempo";

/**
 * O globo da tela da viagem: o mundo em pontos, girando enquanto o aviao sai
 * de Sao Paulo e vai ate o destino que o rendimento do ano pagaria, com a
 * rota em ouro se desenhando atras dele e a distancia contando embaixo. É a
 * cena do reel de referencia (16/12/2026) em que a pessoa "andou ate Paris".
 *
 * As cores sao as do fundo branco da retrospectiva (17/12/2026): o mar quase
 * branco, com a borda em azul-marinho bem leve, a terra em pontos
 * azul-marinho, a rota e os destinos no dourado da marca e um halo dourado
 * bem leve. O globo nasce do disco de pontos do enxame (`formacaoDoDisco`),
 * do mesmo raio: aparece por opacidade enquanto os pontos apagam.
 *
 * Num `<canvas>`, e nao em SVG: sao uns mil pontos reprojetados a cada quadro
 * enquanto o globo gira. A conta é a projecao ortografica — a esfera vista de
 * longe —, com a camera seguindo o aviao. A terra vem da mascara de
 * `lib/portal/mapa-mundi.ts`.
 *
 * Com movimento reduzido, desenha so o quadro final: a rota inteira, o globo
 * parado no ultimo destino e a distancia pronta.
 */

type Vetor = readonly [number, number, number];

const RAD = Math.PI / 180;

const vetor = (lon: number, lat: number): Vetor => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Do ponto `a` ao `b` pelo arco maximo, em `t` de 0 a 1. */
function slerp(a: Vetor, b: Vetor, t: number): Vetor {
  const cos = limitar(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const omega = Math.acos(cos);
  if (omega < 1e-6) return a;
  const s = Math.sin(omega);
  const ka = Math.sin((1 - t) * omega) / s;
  const kb = Math.sin(t * omega) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
}

const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Os tempos do voo, em ms depois do `inicio` que a tela passa. */
const SURGIR = 700;
const DECOLAR = 900;
const POUSO = 1200;

/**
 * Quanto dura cada perna: uma perna so tem tempo de sobra; num roteiro de
 * varias paradas, cada uma encurta, para o voo inteiro nao passar de uns 5 s.
 */
function tempoDaPerna(pernas: number): number {
  return pernas <= 1 ? 1700 : pernas === 2 ? 1400 : pernas === 3 ? 1200 : 1000;
}

/** Quanto o globo leva do surgir ao pouso na ultima parada. */
export function duracaoDoVoo(viagem: Viagem): number {
  const pernas = viagem.destino.paradas.length;
  return DECOLAR + pernas * tempoDaPerna(pernas) + POUSO;
}

type Perna = { de: Vetor; para: Vetor; omega: number; km: number; antes: number };
type Cena = { origem: Vetor; paradas: { nome: string; v: Vetor }[]; pernas: Perna[]; km: number; perna: number };

function montarCena(viagem: Viagem): Cena {
  const origem = vetor(ORIGEM.lon, ORIGEM.lat);
  const paradas = viagem.destino.paradas;
  const pernas: Perna[] = [];
  let de: { lon: number; lat: number } = ORIGEM;
  let antes = 0;
  for (const parada of paradas) {
    const a = vetor(de.lon, de.lat);
    const b = vetor(parada.lon, parada.lat);
    const km = distanciaKm(de, parada);
    pernas.push({ de: a, para: b, omega: Math.acos(limitar(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), km, antes });
    antes += km;
    de = parada;
  }
  return {
    origem,
    paradas: paradas.map((p) => ({ nome: p.nome, v: vetor(p.lon, p.lat) })),
    pernas,
    km: antes,
    perna: tempoDaPerna(pernas.length),
  };
}

/* A terra e o aviao sao os mesmos para todo globo: montados uma vez. */
let terra: Vetor[] | null = null;
const pontos = () => (terra ??= pontosDeTerra(2.5).map(([lon, lat]) => vetor(lon, lat)));

let aviao: Path2D | null = null;
const desenhoDoAviao = () => (aviao ??= new Path2D(tracoDoIcone("plane").d));

let fonte: string | null = null;
const familia = () => (fonte ??= getComputedStyle(document.body).fontFamily);

const kmFormatado = (km: number) => Math.round(km).toLocaleString("pt-BR");

function desenhar(canvas: HTMLCanvasElement | null, contador: HTMLSpanElement | null, cena: Cena, t: number) {
  if (!canvas) return;
  const lado = canvas.clientWidth;
  if (!lado) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.round(lado * dpr);
  if (canvas.width !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, lado, lado);
  // Antes do `inicio`, o lugar é do disco de pontos.
  if (t < 0) return;

  // Onde o aviao esta: a perna da vez e quanto dela ja voou.
  const n = cena.pernas.length;
  const passo = cena.perna;
  const voo = t - DECOLAR;
  const perna = voo <= 0 ? 0 : Math.min(n - 1, Math.floor(voo / passo));
  const u = voo <= 0 ? 0 : voo >= n * passo ? 1 : suave((voo - perna * passo) / passo);
  const atual = cena.pernas[perna];
  const kmAgora = voo <= 0 ? 0 : voo >= n * passo ? cena.km : atual.antes + atual.km * u;
  if (contador) contador.textContent = kmFormatado(kmAgora);

  // A camera segue o aviao. A latitude fica entre o tropico e o paralelo 35:
  // assim o globo nunca vira de cabeca para baixo nem mostra so o polo.
  const camera = slerp(atual.de, atual.para, u);
  const lon0 = Math.atan2(camera[1], camera[0]);
  const lat0 = limitar(Math.asin(limitar(camera[2], -1, 1)), -22 * RAD, 35 * RAD);
  const cl = Math.cos(lon0);
  const sl = Math.sin(lon0);
  const cp = Math.cos(lat0);
  const sp = Math.sin(lat0);

  const surgir = suave(limitar(t / SURGIR, 0, 1));
  const R = lado * 0.4 * (0.94 + 0.06 * surgir);
  ctx.globalAlpha = surgir;
  const cx = lado / 2;
  const cy = lado / 2;

  /** Gira o ponto para a vista: [x da tela, y da tela, profundidade]. */
  const projetar = (v: Vetor): [number, number, number] => {
    const x1 = v[0] * cl + v[1] * sl;
    const y1 = -v[0] * sl + v[1] * cl;
    const z1 = v[2];
    const frente = x1 * cp + z1 * sp;
    const alto = -x1 * sp + z1 * cp;
    return [y1, -alto, frente];
  };

  // O halo e o oceano.
  const halo = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.22);
  halo.addColorStop(0, "rgba(202, 160, 99, 0.2)");
  halo.addColorStop(1, "rgba(202, 160, 99, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.22, 0, Math.PI * 2);
  ctx.fill();

  const mar = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  mar.addColorStop(0, "#ffffff");
  mar.addColorStop(0.7, "#f4f2ed");
  mar.addColorStop(1, "#e6e2d9");
  ctx.fillStyle = mar;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // A terra em pontos, mais acesa no meio do globo e apagando na borda. Em
  // quatro camadas de brilho, cada uma num caminho so: mil `fill` por quadro
  // pesariam no celular.
  const raio = Math.max(0.9, lado / 300);
  const camadas: Path2D[] = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  for (const v of pontos()) {
    const [x, y, z] = projetar(v);
    if (z <= 0.02) continue;
    const camada = camadas[Math.min(3, Math.floor(z * 4))];
    const px2 = cx + x * R;
    const py2 = cy + y * R;
    camada.moveTo(px2 + raio, py2);
    camada.arc(px2, py2, raio, 0, Math.PI * 2);
  }
  camadas.forEach((camada, i) => {
    ctx.fillStyle = `rgba(17, 23, 41, ${0.1 + i * 0.16})`;
    ctx.fill(camada);
  });

  ctx.strokeStyle = "rgba(17, 23, 41, 0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  /*
   * A rota: cada perna é um arco maximo levantado do chao no meio, mais alto
   * quanto mais longe, como nos mapas de voo. Um ponto do arco aparece se
   * esta na frente do globo ou se, de tao alto, sai do disco.
   */
  const noArco = (p: Perna, s: number): [number, number, boolean] => {
    const v = slerp(p.de, p.para, s);
    const altura = 1 + (0.05 + 0.13 * (p.omega / Math.PI)) * Math.sin(Math.PI * s);
    const [x, y, z] = projetar(v);
    const visivel = z > 0 || (x * x + y * y) * altura * altura > 1;
    return [cx + x * altura * R, cy + y * altura * R, visivel];
  };

  ctx.save();
  ctx.strokeStyle = "#caa063";
  ctx.lineWidth = Math.max(2, lado / 150);
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(202, 160, 99, 0.45)";
  ctx.shadowBlur = 8;
  if (voo > 0) {
    for (let k = 0; k <= perna; k++) {
      const p = cena.pernas[k];
      const ate = k < perna ? 1 : u;
      const passos = Math.max(8, Math.ceil(48 * ate * (p.omega / Math.PI + 0.3)));
      ctx.beginPath();
      let antes = false;
      for (let i = 0; i <= passos; i++) {
        const [x, y, visivel] = noArco(p, (i / passos) * ate);
        if (visivel && antes) ctx.lineTo(x, y);
        else if (visivel) ctx.moveTo(x, y);
        antes = visivel;
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  // A saida, em azul-marinho.
  const [ox, oy, oz] = projetar(cena.origem);
  if (oz > 0) {
    ctx.fillStyle = "#111729";
    ctx.beginPath();
    ctx.arc(cx + ox * R, cy + oy * R, Math.max(3, lado / 90), 0, Math.PI * 2);
    ctx.fill();
  }

  // Os destinos: um ponto de ouro que pulsa quando o aviao chega, e o nome.
  // Num roteiro, o nome da parada apaga quando o aviao chega à seguinte: no
  // globo inteiro, cidades vizinhas (Paris e a Suica) quase se encostam, e os
  // nomes se atropelariam. Os pontos ficam.
  ctx.font = `600 ${Math.max(11, lado / 24)}px ${familia()}`;
  ctx.textBaseline = "middle";
  cena.paradas.forEach((parada, k) => {
    const chegada = DECOLAR + (k + 1) * passo;
    const idade = t - chegada;
    if (idade < 0) return;
    const [x, y, z] = projetar(parada.v);
    if (z <= 0) return;
    const px2 = cx + x * R;
    const py2 = cy + y * R;
    const pulso = limitar(idade / 900, 0, 1);
    if (pulso < 1) {
      ctx.strokeStyle = `rgba(202, 160, 99, ${1 - pulso})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px2, py2, 5 + pulso * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#caa063";
    ctx.beginPath();
    ctx.arc(px2, py2, Math.max(4, lado / 70), 0, Math.PI * 2);
    ctx.fill();
    const seguinte = k + 1 < cena.paradas.length ? t - (chegada + passo) : -1;
    const nitidez = limitar(idade / 400, 0, 1) * (1 - limitar(seguinte / 300, 0, 1));
    if (nitidez <= 0) return;
    ctx.fillStyle = `rgba(17, 23, 41, ${nitidez})`;
    const aDireita = px2 < cx + R * 0.45;
    ctx.textAlign = aDireita ? "left" : "right";
    ctx.fillText(parada.nome, px2 + (aDireita ? 12 : -12), py2);
  });

  // O aviao, na ponta da rota, apontando para onde vai.
  if (voo > 0 && voo < n * passo) {
    const [x, y, visivel] = noArco(atual, u);
    if (visivel) {
      const [x2, y2] = noArco(atual, Math.min(1, u + 0.01));
      const rumo = Math.atan2(y2 - y, x2 - x);
      const escala = Math.max(18, lado / 14) / 576;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rumo);
      ctx.scale(escala, escala);
      ctx.translate(-288, -256);
      ctx.fillStyle = "#111729";
      ctx.shadowColor = "rgba(17, 23, 41, 0.25)";
      ctx.shadowBlur = 10;
      ctx.fill(desenhoDoAviao());
      ctx.restore();
    }
  }
}

export function Globo({
  viagem,
  inicio,
  reduzido,
  className = "",
}: {
  viagem: Viagem;
  /** Quando o globo comeca a surgir, em ms desde que a tela entrou. */
  inicio: number;
  reduzido: boolean;
  className?: string;
}) {
  const tela = useRef<HTMLCanvasElement>(null);
  const contador = useRef<HTMLSpanElement>(null);
  const cena = useMemo(() => montarCena(viagem), [viagem]);
  const fim = duracaoDoVoo(viagem);

  useAnimacao((ms) => {
    desenhar(tela.current, contador.current, cena, ms - inicio);
    return ms - inicio < fim;
  }, !reduzido);

  useEffect(() => {
    if (reduzido) desenhar(tela.current, contador.current, cena, fim);
  }, [reduzido, cena, fim]);

  // O som do voo (`retrospectiva-som.ts`): cada perna e cada pouso, no RITMO.
  useEffect(() => {
    if (reduzido) return;
    soar(
      { tipo: "voo", decolar: (inicio + DECOLAR) / RITMO, perna: cena.perna / RITMO, pernas: cena.pernas.length },
    );
  }, [reduzido, inicio, cena]);

  return (
    <div className={className}>
      <canvas ref={tela} aria-hidden className="block aspect-square w-full" />
      <p className="retro-peca -mt-1 leading-none" style={{ animationDelay: `${inicio + DECOLAR}ms` }}>
        <span ref={contador} aria-hidden className="retro-numero inline-block text-[calc(96*var(--u))]">
          {reduzido ? kmFormatado(cena.km) : "0"}
        </span>
        <span aria-hidden className="ml-2 text-[max(14px,calc(36*var(--u)))] font-semibold text-[var(--f-apoio)]">
          km de voo
        </span>
        <span className="sr-only">{kmFormatado(viagem.km)} km de voo</span>
      </p>
    </div>
  );
}
