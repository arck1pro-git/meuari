/**
 * O cartao da retrospectiva, para baixar e compartilhar (pedido de 16/12/2026:
 * "bota um botao pra baixar retrospectiva pro cara poder baixar/compartilhar").
 *
 * Uma imagem de 1080 × 1920, o tamanho dos stories, desenhada num `<canvas>`
 * no proprio aparelho: o servidor nao ve nem guarda nada, e nao ha pacote de
 * imagem. É o fecho do reel de referencia, que termina no cartao para postar.
 *
 * Por padrao o cartao nao leva valor em reais: quem compartilha mostra os
 * dias, a participacao, o melhor mes e o que o rendimento pagaria. O valor so
 * entra se a pessoa ligar a chave na tela (`comValor`, montado por quem chama).
 *
 * A cara é a da tela final dos posts da AMAAN no Instagram (a identidade do
 * Kevin, pedida em 16/12/2026), no fundo branco da retrospectiva (17/12/2026):
 * a luz suave com grao, o simbolo dourado e a escrita azul-marinho oficiais
 * (`public/retrospectiva/`), o titulo em duas linhas em azul-marinho, os
 * numeros em vidro branco, a participacao no degrade dourado, a viagem ou o
 * veiculo num bloco de ouro e o aviso fixo no pe. O ouro é a unica cor.
 *
 * `pontosDoAno` mora aqui por ter nascido com o cartao; hoje so a abertura
 * da retrospectiva o usa.
 */

/** Os algarismos em matriz de 5 × 7, linha a linha: `#` acende. */
const DIGITOS: Record<string, readonly string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
};

/**
 * O ano como matriz de pontos: quatro algarismos de 5 colunas com uma de
 * espaco entre eles, 7 linhas. `acesos` vem linha a linha, da esquerda para a
 * direita.
 */
export function pontosDoAno(ano: number): { colunas: number; linhas: number; acesos: boolean[] } {
  const algarismos = String(ano).split("");
  const colunas = algarismos.length * 6 - 1;
  const acesos: boolean[] = [];
  for (let linha = 0; linha < 7; linha++) {
    for (let coluna = 0; coluna < colunas; coluna++) {
      const qual = Math.floor(coluna / 6);
      const dentro = coluna % 6;
      acesos.push(dentro < 5 && DIGITOS[algarismos[qual]]?.[linha]?.[dentro] === "#");
    }
  }
  return { colunas, linhas: 7, acesos };
}

export type BlocoDoCartao = { rotulo: string; valor: string; ouro?: boolean };

export type DadosDoCartao = {
  ano: number;
  /** Os quatro numeros do meio, dois por linha. */
  blocos: BlocoDoCartao[];
  /** A viagem ou o veiculo, numa faixa larga; `null` tira a faixa. */
  destaque: BlocoDoCartao | null;
  /** A nota do pe: de onde vem cada numero. */
  nota: string;
};

/** O aviso fixo da tela final dos posts, que vai tambem no cartao. */
export const AVISO_LEGAL =
  "Participações em incorporações possuem prazos e condições específicos de cada operação.";

const LARGURA = 1080;
const ALTURA = 1920;
const MARGEM = 84;

const MARINHO = "#111729";
/** O ouro de texto: o tom do meio do degrade, mais escuro, para ler no branco. */
const OURO_TEXTO = "#a07a45";
const APOIO = "#6b7589";

/** O maior tamanho, ate `maximo`, em que o texto cabe em `largura`. */
function caber(ctx: CanvasRenderingContext2D, texto: string, peso: number, maximo: number, largura: number, familia: string) {
  let tamanho = maximo;
  ctx.font = `${peso} ${tamanho}px ${familia}`;
  while (ctx.measureText(texto).width > largura && tamanho > 24) {
    tamanho -= 2;
    ctx.font = `${peso} ${tamanho}px ${familia}`;
  }
  return tamanho;
}

/** Quebra o texto em linhas que cabem em `largura`, com a fonte ja posta. */
function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const linhas: string[] = [];
  let linha = "";
  for (const palavra of texto.split(" ")) {
    const tentativa = linha ? `${linha} ${palavra}` : palavra;
    if (ctx.measureText(tentativa).width > largura && linha) {
      linhas.push(linha);
      linha = palavra;
    } else {
      linha = tentativa;
    }
  }
  if (linha) linhas.push(linha);
  return linhas;
}

/** O espacamento entre letras, onde o navegador desenha com ele. */
function espacar(ctx: CanvasRenderingContext2D, em: number, tamanho: number) {
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${Math.round(em * tamanho)}px`;
}

async function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  const imagem = new Image();
  imagem.src = src;
  try {
    await imagem.decode();
    return imagem;
  } catch {
    return null;
  }
}

/** O grao dos fundos: ruido cinza num ladrilho de 240, de semente fixa. */
function grao(): HTMLCanvasElement {
  const ladrilho = document.createElement("canvas");
  ladrilho.width = 240;
  ladrilho.height = 240;
  const ctx = ladrilho.getContext("2d");
  if (!ctx) return ladrilho;
  const imagem = ctx.createImageData(240, 240);
  let semente = 20261216;
  for (let i = 0; i < imagem.data.length; i += 4) {
    semente = (semente * 1664525 + 1013904223) >>> 0;
    const v = semente >>> 24;
    imagem.data[i] = v;
    imagem.data[i + 1] = v;
    imagem.data[i + 2] = v;
    imagem.data[i + 3] = 255;
  }
  ctx.putImageData(imagem, 0, 0);
  return ladrilho;
}

/**
 * Um vidro desenhado: no papel nao ha o que embaçar por tras, entao ele é o
 * que o vidro dos posts parece sobre o fundo branco — um veu branco com a
 * sombra azul-marinho bem leve, a luz no alto a esquerda e um fio na borda.
 * Com `ouro`, o bloco de ouro do destaque.
 */
function vidro(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, raio: number, ouro = false) {
  ctx.save();
  ctx.shadowColor = ouro ? "rgba(175, 137, 81, 0.38)" : "rgba(17, 23, 41, 0.12)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 16;
  if (ouro) {
    const corpo = ctx.createLinearGradient(x, y, x + w, y + h);
    corpo.addColorStop(0, "rgba(240, 201, 145, 0.96)");
    corpo.addColorStop(0.5, "rgba(202, 160, 99, 0.92)");
    corpo.addColorStop(1, "rgba(175, 137, 81, 0.95)");
    ctx.fillStyle = corpo;
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, raio);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, raio);
  ctx.clip();
  const brilho = ctx.createRadialGradient(x + w * 0.26, y - h * 0.2, 0, x + w * 0.26, y - h * 0.2, Math.max(w, h) * 0.9);
  brilho.addColorStop(0, ouro ? "rgba(255, 246, 228, 0.5)" : "rgba(255, 255, 255, 0.6)");
  brilho.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.strokeStyle = ouro ? "rgba(255, 246, 228, 0.5)" : "rgba(17, 23, 41, 0.07)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1.25, y + 1.25, w - 2.5, h - 2.5, raio - 1.25);
  ctx.stroke();
}

/** Desenha o cartao e devolve o PNG. */
export async function gerarCartao(dados: DadosDoCartao): Promise<Blob> {
  // A Inter da pagina (o `next/font` da um nome proprio a ela). Sem esperar a
  // fonte carregar, o canvas desenharia na fonte do sistema.
  const familia = getComputedStyle(document.body).fontFamily;
  await Promise.all(
    [500, 600, 700, 800].map((peso) => document.fonts.load(`${peso} 64px ${familia}`).catch(() => [])),
  );
  const [simbolo, escrita] = await Promise.all([
    carregarImagem("/retrospectiva/simbolo-dourado.webp"),
    carregarImagem("/retrospectiva/escrita-marinho.webp"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sem canvas para desenhar o cartão.");

  // O fundo branco da retrospectiva: a luz suave a 38% da altura, uma elipse
  // de 120% × 80%, e o grao por cima em "overlay", a 9%.
  ctx.fillStyle = "#f1efea";
  ctx.fillRect(0, 0, LARGURA, ALTURA);
  ctx.save();
  ctx.translate(LARGURA / 2, ALTURA * 0.38);
  ctx.scale((LARGURA * 1.2) / (ALTURA * 0.8), 1);
  const luz = ctx.createRadialGradient(0, 0, 0, 0, 0, ALTURA * 0.8);
  luz.addColorStop(0, "#ffffff");
  luz.addColorStop(0.55, "#fbfaf7");
  luz.addColorStop(1, "#f1efea");
  ctx.fillStyle = luz;
  ctx.fillRect(-LARGURA * 2, -ALTURA, LARGURA * 4, ALTURA * 2);
  ctx.restore();
  const padrao = ctx.createPattern(grao(), "repeat");
  if (padrao) {
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = padrao;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const meio = LARGURA / 2;
  const util = LARGURA - 2 * MARGEM;

  // O simbolo e a escrita, como na tela final dos posts.
  let y = 120;
  if (simbolo) {
    ctx.drawImage(simbolo, meio - 75, y, 150, 150);
    y += 150;
  }
  if (escrita) {
    const largo = 380;
    const alto = (escrita.naturalHeight / escrita.naturalWidth) * largo;
    ctx.drawImage(escrita, meio - largo / 2, y + 32, largo, alto);
    y += 32 + alto;
  }

  // O titulo em duas linhas: a primeira prepara, no tom de apoio; a segunda é
  // o destaque, em azul-marinho.
  y += 120;
  ctx.fillStyle = APOIO;
  ctx.font = `600 60px ${familia}`;
  espacar(ctx, -0.02, 60);
  ctx.fillText("Minha retrospectiva", meio, y);
  const destaque = `${dados.ano} na Amaan.`;
  const tamanho = caber(ctx, destaque, 800, 124, util, familia);
  espacar(ctx, -0.05, tamanho);
  ctx.font = `800 ${tamanho}px ${familia}`;
  const base = y + 18 + tamanho * 0.92;
  ctx.fillStyle = MARINHO;
  ctx.fillText(destaque, meio, base);
  y = base + 84;

  // Os quatro numeros, dois por linha, em vidro.
  const vao = 24;
  const largo = (util - vao) / 2;
  const alto = 224;
  dados.blocos.slice(0, 4).forEach((bloco, i) => {
    const bx = MARGEM + (i % 2) * (largo + vao);
    const by = y + Math.floor(i / 2) * (alto + vao);
    vidro(ctx, bx, by, largo, alto, 48);
    const centro = bx + largo / 2;
    ctx.fillStyle = OURO_TEXTO;
    ctx.font = `600 24px ${familia}`;
    espacar(ctx, 0.14, 24);
    caber(ctx, bloco.rotulo.toUpperCase(), 600, 24, largo - 56, familia);
    ctx.fillText(bloco.rotulo.toUpperCase(), centro, by + 74);
    espacar(ctx, -0.05, 88);
    const t = caber(ctx, bloco.valor, 700, 88, largo - 64, familia);
    const vb = by + 172;
    const cor = ctx.createLinearGradient(0, vb - t * 0.75, 0, vb + t * 0.05);
    if (bloco.ouro) {
      cor.addColorStop(0, "#f0c991");
      cor.addColorStop(0.5, "#caa063");
      cor.addColorStop(1, "#af8951");
    } else {
      cor.addColorStop(0, MARINHO);
      cor.addColorStop(1, "#2b3d63");
    }
    ctx.fillStyle = cor;
    ctx.fillText(bloco.valor, centro, vb);
  });
  y += 2 * alto + vao;

  // A viagem ou o veiculo, no bloco de ouro, com a letra azul-marinho.
  if (dados.destaque) {
    y += vao + 8;
    ctx.font = `600 52px ${familia}`;
    espacar(ctx, -0.012, 52);
    const linhas = quebrar(ctx, dados.destaque.valor, util - 112).slice(0, 3);
    const altura = 122 + linhas.length * 64;
    vidro(ctx, MARGEM, y, util, altura, 48, true);
    ctx.fillStyle = "rgba(17, 23, 41, 0.72)";
    ctx.font = `600 24px ${familia}`;
    espacar(ctx, 0.14, 24);
    caber(ctx, dados.destaque.rotulo.toUpperCase(), 600, 24, util - 112, familia);
    ctx.fillText(dados.destaque.rotulo.toUpperCase(), meio, y + 70);
    ctx.fillStyle = MARINHO;
    ctx.font = `600 52px ${familia}`;
    espacar(ctx, -0.012, 52);
    linhas.forEach((linha, i) => ctx.fillText(linha, meio, y + 142 + i * 64));
    y += altura;
  }

  // O pe: de onde vem cada numero e o aviso fixo.
  ctx.fillStyle = APOIO;
  ctx.font = `500 25px ${familia}`;
  espacar(ctx, 0, 25);
  const nota = [...quebrar(ctx, dados.nota, util), ...quebrar(ctx, AVISO_LEGAL, util)];
  const baseDaNota = Math.max(y + 80, ALTURA - 96 - (nota.length - 1) * 36);
  nota.forEach((linha, i) => ctx.fillText(linha, meio, baseDaNota + i * 36));

  return new Promise<Blob>((resolver, recusar) =>
    canvas.toBlob(
      (blob) => (blob ? resolver(blob) : recusar(new Error("O cartão não virou imagem."))),
      "image/png",
    ),
  );
}
