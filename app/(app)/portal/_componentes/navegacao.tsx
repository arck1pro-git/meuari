"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { abrirAba, cliqueSimples, lerAba } from "./abas";
import { IconeInvestimento, IconeObra, IconeSimulador } from "./icones";

/**
 * A barra de secoes do celular — uma pilula de vidro liquido flutuando no pé
 * da tela, no espirito do Liquid Glass do iOS 26.
 *
 * Era um componente de abas, com painel escondido e estado no cliente. Virou
 * navegacao de verdade quando as obras ganharam rota propria: agora cada secao
 * é um endereco, entao isto é `<Link>` e `aria-current`.
 *
 * A fila de abas do desktop saiu e nao foi substituida: la o /portal mostra as
 * secoes de uma vez — carteira, obra e simulador —, entao nao ha para onde
 * navegar. Esta barra existe para o celular, onde elas continuam sendo telas
 * separadas.
 *
 * **A lente é o material.** A Apple diz, na sessao 219 da WWDC25, que o que
 * identifica o Liquid Glass é o *lensing*: o material entorta e concentra a
 * luz, e o olho reconhece a forma pela distorcao do que esta atras. É isso que
 * a pilula faz: o conteudo que passa por baixo é puxado para dentro junto as
 * bordas — magnificado, como numa lupa convexa —, com uma leve separacao de
 * cores (aberracao cromatica), e o miolo fica desfocado para o rotulo ser
 * legivel. O mapa que guia a distorcao é desenhado num canvas, pixel a pixel,
 * a partir da distancia de cada ponto a borda da pilula (ver `gerarMapas`): o
 * modelo é o das bibliotecas que reproduzem o efeito na web — perfil de
 * espessura `(1 - (1 - t)^k)^(1/k)`, deslocamento apontando para dentro, tres
 * passagens com escalas levemente diferentes para as cores. Tudo isso vive num
 * filtro SVG (`#lente-liquida`) aplicado por `backdrop-filter: url()`.
 *
 * **Quem desenha a lente é o Chrome (e o Android).** O Safari do iPhone nao
 * aceita filtro SVG em `backdrop-filter`; ali a pilula fica com o vidro fosco,
 * a tinta, o anel de luz e a capsula — que ja sao a maior parte do efeito. A
 * troca é decidida por `CSS.supports`, uma vez, na montagem.
 *
 * **A luz.** Um anel fino de brilho em volta, mais forte no alto a esquerda e
 * no pé a direita — a luz vindo de cima, como nos materiais da Apple —, e um
 * lustro diagonal por cima do vidro.
 *
 * **A capsula desliza.** A secao aberta nao se marca mais por um ponto: uma
 * capsula de vidro mais claro fica atras do item e escorrega ate o proximo
 * quando a rota muda. A `Moldura` nao remonta na navegacao, entao a transicao
 * acontece de verdade — por `translate`, no compositor (ver a capsula).
 *
 * **Dois tons**, pela rota: sobre o branco a pilula é clara e o texto é
 * `tinta`; no simulador, que é preto, ela escurece e o texto é branco.
 */
const SECOES = [
  { href: "/portal", rotulo: "Aportes", Icone: IconeInvestimento },
  { href: "/simulador", rotulo: "Simular", Icone: IconeSimulador },
  // Predio, e nao o documento que estava aqui: a secao é a obra em si — fotos
  // e andamento —, e o papel é so uma parte dela. As etapas nao entram aqui:
  // sao tela propria, alcancada pelo "Ver etapas" do andamento, e enquanto a
  // pessoa esta nelas é Obras que fica aceso.
  { href: "/obras", rotulo: "Obras", Icone: IconeObra },
] as const;

/*
 * Os numeros da lente, calibrados sobre o modelo das bibliotecas de Liquid
 * Glass para a web (la o padrao é forca 46 numa borda de 40px, curvatura
 * 2,2, aberracao 0,1) e puxados para o lado da Central de Controle do iOS 26,
 * a referencia que o usuario mandou: borda larga e forte, miolo quase
 * transparente, cores se separando no contorno. A pilula tem 69px de altura,
 * entao a borda curva é proporcional a ela, e nao um numero fixo.
 */
/** Deslocamento maximo, em pixels, rente a borda. Acima disso vira caricatura. */
const FORCA = 64;
/** A faixa curva da lente, como fracao do raio da pilula (metade da altura). */
const PROFUNDIDADE = 0.8;
/** Expoente do perfil de espessura: ~2 é esferico, ~4 é "squircle". */
const CURVATURA = 2.6;
/** Separacao das cores: o vermelho e o azul entortam um pouco mais e menos. */
const CROMA = 0.12;
/** Desfoque do miolo, em pixels. Leve: o fundo continua se vendo, como no iOS. */
const DESFOQUE_DO_MIOLO = 4;

/**
 * Os dois mapas da lente, desenhados pixel a pixel no tamanho da pilula.
 *
 * O **mapa de deslocamento** diz ao `feDisplacementMap` de onde cada pixel
 * busca o conteudo: o vermelho codifica x, o verde y, e meio-tom (128) é
 * "fica parado". Para cada ponto, a distancia ate a borda da pilula (um
 * *stadium*: dois semicirculos e um retangulo) da a forca, e a normal da
 * borda da a direcao — sempre para dentro, que é o que faz a lente
 * magnificar em vez de encolher.
 *
 * O **mapa do miolo** é uma mascara: opaco no interior, transparente na
 * faixa da borda, com transicao suave. O filtro usa a mascara para desfocar
 * só o interior e deixar a borda nitida e entortada.
 *
 * `fator` dobra a resolucao do mapa para a borda nao sair serrilhada; o
 * `feImage` estica a imagem ao tamanho da pilula de qualquer jeito.
 */
function gerarMapas(
  largura: number,
  altura: number,
): { deslocamento: string; miolo: string } {
  const fator = 2;
  const w = Math.max(2, Math.round(largura * fator));
  const h = Math.max(2, Math.round(altura * fator));
  const raio = h / 2;
  const faixa = raio * PROFUNDIDADE;

  const tela = document.createElement("canvas");
  tela.width = w;
  tela.height = h;
  const ctx = tela.getContext("2d");
  if (!ctx) return { deslocamento: "", miolo: "" };

  const deslocamento = ctx.createImageData(w, h);
  const miolo = ctx.createImageData(w, h);
  const d = deslocamento.data;
  const m = miolo.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      // O ponto mais proximo do eixo central do stadium: nos dois extremos
      // ele é o centro do semicirculo; no meio, a projecao vertical.
      const ex = Math.min(Math.max(px, raio), w - raio);
      const dx = px - ex;
      const dy = py - raio;
      const dist = Math.hypot(dx, dy);
      const ateABorda = raio - dist;

      // A forca: 1 rente a borda, 0 no fim da faixa curva, com o perfil de
      // uma lente convexa entre os dois.
      let forca = 0;
      if (ateABorda < faixa) {
        const t = Math.max(0, ateABorda) / faixa;
        forca = 1 - Math.pow(1 - Math.pow(1 - t, CURVATURA), 1 / CURVATURA);
      }
      // A direcao: para dentro, rumo ao eixo.
      const nx = dist > 0 ? -dx / dist : 0;
      const ny = dist > 0 ? -dy / dist : 0;

      const i = (y * w + x) * 4;
      d[i] = 128 + 127 * nx * forca;
      d[i + 1] = 128 + 127 * ny * forca;
      d[i + 2] = 128;
      d[i + 3] = 255;

      // A mascara do miolo: comeca a abrir a um terco da faixa e fica cheia
      // pouco depois do fim dela.
      const interior = Math.min(
        1,
        Math.max(0, (ateABorda - faixa * 0.35) / (faixa * 0.85)),
      );
      const suave = interior * interior * (3 - 2 * interior);
      m[i] = 255;
      m[i + 1] = 255;
      m[i + 2] = 255;
      m[i + 3] = Math.round(255 * suave);
    }
  }

  ctx.putImageData(deslocamento, 0, 0);
  const urlDoDeslocamento = tela.toDataURL();
  ctx.putImageData(miolo, 0, 0);
  const urlDoMiolo = tela.toDataURL();

  return { deslocamento: urlDoDeslocamento, miolo: urlDoMiolo };
}

/** O navegador desenha filtro SVG em `backdrop-filter`? Chrome sim; Safari nao. */
function suportaLente(): boolean {
  if (typeof CSS === "undefined" || !CSS.supports) return false;
  return (
    CSS.supports("backdrop-filter", "url(#lente-liquida)") ||
    CSS.supports("-webkit-backdrop-filter", "url(#lente-liquida)")
  );
}

/**
 * O filtro da lente. Tres passagens de deslocamento com escalas levemente
 * diferentes, uma por cor, somadas de volta — é a aberracao cromatica —, e
 * depois o miolo desfocado por cima da borda nitida.
 */
function FiltroDaLente({
  mapas,
}: {
  mapas: { deslocamento: string; miolo: string };
}) {
  const comum = {
    x: "0",
    y: "0",
    width: "100%",
    height: "100%",
    preserveAspectRatio: "none",
  } as const;
  /** `k2`/`k3` = 1 somam as duas entradas; é como as tres cores se juntam. */
  const soma = { operator: "arithmetic", k1: "0", k2: "1", k3: "1", k4: "0" } as const;

  return (
    <svg
      aria-hidden
      focusable="false"
      className="pointer-events-none absolute h-0 w-0"
    >
      <filter
        id="lente-liquida"
        x="0"
        y="0"
        width="100%"
        height="100%"
        filterUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage href={mapas.deslocamento} {...comum} result="mapa" />
        <feImage href={mapas.miolo} {...comum} result="miolo" />

        {/* O vermelho entorta um pouco mais, o azul um pouco menos. */}
        <feDisplacementMap
          in="SourceGraphic"
          in2="mapa"
          scale={FORCA * (1 + CROMA)}
          xChannelSelector="R"
          yChannelSelector="G"
          result="dr"
        />
        <feColorMatrix
          in="dr"
          type="matrix"
          values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
          result="r"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="mapa"
          scale={FORCA}
          xChannelSelector="R"
          yChannelSelector="G"
          result="dg"
        />
        <feColorMatrix
          in="dg"
          type="matrix"
          values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
          result="g"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="mapa"
          scale={FORCA * (1 - CROMA)}
          xChannelSelector="R"
          yChannelSelector="G"
          result="db"
        />
        <feColorMatrix
          in="db"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
          result="b"
        />
        <feComposite in="r" in2="g" {...soma} result="rg" />
        <feComposite in="rg" in2="b" {...soma} result="refratado" />

        {/* O miolo: a mesma imagem refratada, desfocada, recortada pela
            mascara e posta por cima. A borda que sobra em volta é nitida. */}
        <feGaussianBlur
          in="refratado"
          stdDeviation={DESFOQUE_DO_MIOLO}
          result="fosco"
        />
        <feComposite in="fosco" in2="miolo" operator="in" result="interior" />
        <feComposite in="interior" in2="refratado" operator="over" />
      </filter>
    </svg>
  );
}

/** A pele de cada tom. Vidro sobre branco é claro; sobre preto, escuro. */
const TONS = {
  claro: {
    sombra: "shadow-[0_18px_40px_-16px_rgba(0,20,73,0.4)]",
    fosco: "backdrop-blur-xl backdrop-saturate-150",
    tinta: "bg-white/20",
    lustro:
      "bg-[linear-gradient(118deg,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0)_38%,rgba(255,255,255,0)_68%,rgba(255,255,255,0.2)_100%)] shadow-[inset_0_12px_28px_-14px_rgba(255,255,255,0.75)]",
    anel:
      "conic-gradient(from 210deg, rgba(255,255,255,0.98), rgba(255,255,255,0.25) 20%, rgba(255,255,255,0.55) 42%, rgba(255,255,255,0.95) 55%, rgba(255,255,255,0.25) 78%, rgba(255,255,255,0.98))",
    capsula:
      "bg-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_4px_12px_-4px_rgba(0,20,73,0.25)]",
    ativo: "text-tinta",
    /* 65%, e nao 55: o rotulo de 11px a 55% da tinta dava uns 4:1 sobre o
       branco, abaixo dos 4,5:1 de texto pequeno; a 65% passa de 5:1. */
    inativo: "text-tinta/65 hover:text-tinta/85",
    /* O anel na cor de acao, como em todo controle claro do app. A tinta a
       40% mal se via sobre o vidro. */
    foco: "focus-visible:ring-azul",
  },
  escuro: {
    sombra: "shadow-[0_18px_40px_-14px_rgba(0,0,0,0.8)]",
    fosco: "backdrop-blur-xl backdrop-saturate-150",
    tinta: "bg-white/[0.05]",
    lustro:
      "bg-[linear-gradient(118deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0)_38%,rgba(255,255,255,0)_68%,rgba(255,255,255,0.07)_100%)] shadow-[inset_0_12px_28px_-14px_rgba(255,255,255,0.35)]",
    anel:
      "conic-gradient(from 210deg, rgba(255,255,255,0.7), rgba(255,255,255,0.1) 20%, rgba(255,255,255,0.3) 42%, rgba(255,255,255,0.65) 55%, rgba(255,255,255,0.1) 78%, rgba(255,255,255,0.7))",
    capsula: "bg-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]",
    ativo: "text-white",
    inativo: "text-white/55 hover:text-white/85",
    foco: "focus-visible:ring-white/70",
  },
} as const;

export function Navegacao({
  ativo,
  tom = "claro",
}: {
  ativo: "/portal" | "/obras" | "/simulador";
  /** O chao onde a pilula flutua: branco (`claro`) ou o preto do simulador. */
  tom?: keyof typeof TONS;
}) {
  const t = TONS[tom];
  const indice = SECOES.findIndex((secao) => secao.href === ativo);
  const params = useSearchParams();

  const pilula = useRef<HTMLDivElement>(null);
  /** Os mapas da lente — e, por tabela, "o navegador desenha a lente". */
  const [mapas, setMapas] = useState<{
    deslocamento: string;
    miolo: string;
  } | null>(null);

  /*
   * Os mapas dependem do tamanho real da pilula, que muda com a largura da
   * tela. `ResizeObserver` redesenha quando ela muda — e desenha a primeira
   * vez, porque ele dispara na observacao. Quem nao desenha a lente nem
   * gera mapa: é trabalho que ninguem veria — e sem mapa a pilula fica no
   * vidro fosco, que é o fallback.
   */
  useEffect(() => {
    if (!suportaLente()) return;

    const alvo = pilula.current;
    if (!alvo) return;
    let ultimo = "";

    /*
     * O primeiro mapa sai ja, pela medida atual. O `ResizeObserver` tambem
     * entregaria a primeira medida, mas só quando o documento ganha um quadro
     * — e numa aba em segundo plano isso pode levar segundos. Numa
     * microtarefa, e nao direto: `setState` sincrono dentro do efeito dispara
     * renderizacao em cascata, e o lint recusa.
     */
    const { width, height } = alvo.getBoundingClientRect();
    if (width && height) {
      ultimo = `${Math.round(width)}x${Math.round(height)}`;
      queueMicrotask(() => setMapas(gerarMapas(width, height)));
    }

    const observador = new ResizeObserver(([entrada]) => {
      const { width, height } = entrada.contentRect;
      const chave = `${Math.round(width)}x${Math.round(height)}`;
      if (!width || !height || chave === ultimo) return;
      ultimo = chave;
      setMapas(gerarMapas(width, height));
    });
    observador.observe(alvo);
    return () => observador.disconnect();
  }, []);

  const lenteAtiva = mapas !== null;

  return (
    /*
     * A margem de seguranca do aparelho entra como padding do involucro, e nao
     * como margem da pilula: assim ela sobe junto com a faixa do gesto, e o
     * `bottom-4` continua sendo o respiro visivel.
     */
    <nav
      aria-label="Seções do portal"
      className="fixed inset-x-4 bottom-4 z-40 animate-surgir md:hidden [animation-delay:240ms]"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {lenteAtiva && <FiltroDaLente mapas={mapas} />}

      {/* `isolate` + `overflow-hidden`: as camadas de vidro ficam presas a
          forma da pilula e empilham entre si, sem vazar para a tela. */}
      <div
        ref={pilula}
        className={`relative isolate mx-auto max-w-sm overflow-hidden rounded-full transition-shadow duration-300 ${t.sombra}`}
      >
        {/* 1. O vidro: a lente, quando o navegador a desenha; senao, o fosco.
            Inline, e nao por classe, para a referencia ao filtro nao passar
            pelo empacotador de CSS. */}
        {lenteAtiva ? (
          <span
            aria-hidden
            className="absolute inset-0"
            style={{
              backdropFilter: "url(#lente-liquida) saturate(1.5)",
              WebkitBackdropFilter: "url(#lente-liquida) saturate(1.5)",
            }}
          />
        ) : (
          <span aria-hidden className={`absolute inset-0 ${t.fosco}`} />
        )}

        {/* 2. A tinta: o veu que deixa o rotulo legivel sobre qualquer fundo. */}
        <span
          aria-hidden
          className={`absolute inset-0 transition-colors duration-300 ${t.tinta}`}
        />

        {/* 3. O lustro diagonal, como num vidro curvo. */}
        <span aria-hidden className={`absolute inset-0 ${t.lustro}`} />

        {/* 4. O anel de luz: um fio de 1,5px em volta, mais forte onde a luz
            bate — alto a esquerda, pé a direita. A mascara recorta o degrade
            conico ao contorno, deixando o meio vazio. */}
        <span
          aria-hidden
          className="absolute inset-0 rounded-full"
          style={{
            padding: "1.5px",
            background: t.anel,
            WebkitMask:
              "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
            WebkitMaskComposite: "xor",
            mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
            maskComposite: "exclude",
          }}
        />

        {/*
         * A capsula da secao aberta. Tres casas iguais dentro do `p-1.5`: a
         * largura desconta o recuo dos dois lados, e a capsula parte sempre da
         * primeira casa.
         *
         * **Desliza por `translate`, e nao por `left`.** Cada casa tem a
         * largura da propria capsula, entao andar `indice × 100%` dela é
         * chegar exatamente onde o `left` calculado chegava — mas `left` é
         * propriedade de layout, refeita a cada quadro, e `translate` roda no
         * compositor. O tempo é o da skill de taste para um indicador que
         * viaja: 240ms, na curva simetrica (`macia`), porque ele sai de uma
         * casa e chega em outra. Com movimento reduzido ele salta.
         */}
        <span
          aria-hidden
          className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem)/3)] rounded-full transition-[translate,background-color] duration-[240ms] ease-macia ${t.capsula}`}
          style={{ translate: `${indice * 100}% 0` }}
        />

        <div className="relative flex items-stretch p-1.5">
          {SECOES.map(({ href, rotulo, Icone }) => {
            const selecionada = href === ativo;
            return (
              /*
               * Icone e nome, um sobre o outro. Icone sozinho é adivinha — cada
               * app usa o seu para cada coisa —, e o nome de 11px embaixo
               * resolve sem pedir espaco que a pilula nao tenha.
               *
               * O tamanho do icone entra por `[&_svg]`, mirando o svg de dentro:
               * um seletor descendente vence a classe de tamanho do proprio
               * icone.
               *
               * Sem `toque`: aqui a resposta é a capsula que desliza, e o item
               * subindo no hover brigaria com ela. Fica so o press discreto
               * (98,5%, 90ms), e a cor no tempo de hover da casa.
               */
              <Link
                key={href}
                href={href}
                // "Aportes" com uma aba do /portal aberta: fecha a aba no
                // lugar e sobe ao topo, como o toque no item da secao atual
                // faz em qualquer app — sem ir ao servidor, e mantendo o
                // filtro de empreendimento, que o `href` puro perderia.
                onClick={(evento) => {
                  if (
                    href === "/portal" &&
                    ativo === "/portal" &&
                    lerAba(params.get("aba")) &&
                    cliqueSimples(evento)
                  ) {
                    evento.preventDefault();
                    abrirAba(null, { topo: true });
                  }
                }}
                aria-current={selecionada ? "page" : undefined}
                className={`relative flex flex-1 flex-col items-center justify-center gap-1 rounded-full py-2 transition-[color,scale] duration-150 ease-ui focus:outline-none focus-visible:ring-2 active:duration-[90ms] motion-safe:active:scale-[0.985] ${t.foco} ${
                  selecionada ? t.ativo : t.inativo
                }`}
              >
                <span className="flex h-6 items-center justify-center [&_svg]:h-[1.25rem] [&_svg]:w-[1.25rem]">
                  <Icone />
                </span>
                <span
                  className={`text-[0.6875rem] leading-none ${
                    selecionada ? "font-semibold" : "font-medium"
                  }`}
                >
                  {rotulo}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
