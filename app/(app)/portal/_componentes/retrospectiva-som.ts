/*
 * O som da retrospectiva (pedido de 17/12/2026: "pode por um somzinho na
 * retrospectiva. quero algo bem dboa, efeitos de som no aviaozinho passando,
 * efeitos nas bolinhas se mexendo").
 *
 * Tudo é sintetizado com a Web Audio, sem arquivo de som e sem dependencia:
 * uma musica animada (pedido do mesmo dia: "bota uma musica junto do audio
 * dos efeitos... uma mais animada"; ver "a trilha", abaixo) e os efeitos,
 * cada um preso ao que a tela mostra:
 * - `pontos`: cada bolinha que pousa toca uma nota curta da escala
 *   pentatonica, na hora em que pousa (o enxame diz quando, `Enxame.formar`);
 *   com o mergulho num ponto, um sopro que suga antes;
 * - `juntar`: as bolinhas dos meses virando barras, um arpejo que sobe e um
 *   baque grave quando as barras assentam;
 * - `voo`: o aviaozinho, um sopro que passa de um lado ao outro a cada perna,
 *   com um zumbido que cai de tom (o Doppler), e um sino em cada pouso;
 * - `contar`: o rendimento contando, tiques que desaceleram junto com o
 *   numero, e `valor`, o sino quando ele para;
 * - `troca`, `abrir` e `fim`: o sopro da troca de tela, a entrada e o acorde
 *   do fim.
 *
 * As mesmas funcoes tocam ao vivo, num `AudioContext`, e no video, num
 * `OfflineAudioContext`. Na gravacao nada toca: cada deixa é anotada com a
 * hora da pagina (o tempo virtual do gravador), e o som inteiro é montado de
 * uma vez no fim (`renderizarSomDoVideo`). Assim o video soa como o portal, e
 * cada som cai no quadro certo.
 *
 * Quem chama passa o tempo de verdade, ja dividido pelo `RITMO`. Ao vivo,
 * segurar o dedo suspende o contexto, e o que estava agendado espera junto.
 * Sem o gesto que o navegador exige, o contexto nasce suspenso e as deixas
 * sao descartadas (agendadas, tocariam todas juntas no primeiro toque); o
 * primeiro toque na retrospectiva (`destravarSom`) liga o som dali em diante.
 */

export type Deixa =
  | { tipo: "abrir" }
  | { tipo: "troca" }
  /** `chegadas`: ms ate cada bolinha pousar; `mergulho`: ms do colapso num ponto. */
  | { tipo: "pontos"; chegadas: number[]; mergulho?: number }
  | { tipo: "juntar"; dur: number }
  /** ms ate a primeira perna, ms de cada perna e quantas. */
  | { tipo: "voo"; decolar: number; perna: number; pernas: number }
  | { tipo: "contar"; dur: number }
  | { tipo: "valor" }
  | { tipo: "fim" };

/* ------------------------------------------------------------ a mesa -- */

/** O volume geral, antes do limitador. */
const VOLUME = 1.4;
/**
 * Os efeitos sobre a trilha. Medido no primeiro video com som: com a trilha
 * no mesmo nivel, as bolinhas ficavam 13 dB abaixo dela e sumiam. A trilha é
 * fundo; quem aparece sao os efeitos.
 */
const EFEITOS = 2.8;
/**
 * A musica, por baixo dos efeitos. Medido sem normalizar, em janelas de 0,4 s:
 * os efeitos passam uns 9 dB por cima dela num alto-falante de celular (sem
 * o grave) e uns 2 dB num fone, contando o bumbo e o baixo, que nao cobrem
 * os sinos dos efeitos. A musica continua presente nos dois.
 */
const TRILHA = 0.16;

type Mesa = {
  ctx: BaseAudioContext;
  mestre: GainNode;
  seco: AudioNode;
  eco: AudioNode;
  /** A musica: um barramento so, para baixar no fim. */
  trilha: GainNode;
  /** O que a musica manda para a sala, no mesmo nivel dela; baixa junto. */
  salaDaTrilha: GainNode;
  /** O piano e o ar, que abaixam a cada bumbo (a "respiracao"). */
  harmonia: GainNode;
  /** A entrada do eco de colcheia pontuada, de um lado para o outro. */
  atraso: GainNode;
  ruido: AudioBuffer;
};

/** Um sorteio fixo, para a sala e o ruido sairem iguais em todo lugar. */
function sorteio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A sala: um eco de 2,4 s que cai devagar, mais escuro no fim. */
function respostaDaSala(ctx: BaseAudioContext): AudioBuffer {
  const duracao = 2.4;
  const tamanho = Math.round(ctx.sampleRate * duracao);
  const sala = ctx.createBuffer(2, tamanho, ctx.sampleRate);
  for (let canal = 0; canal < 2; canal++) {
    const dados = sala.getChannelData(canal);
    const acaso = sorteio(11 + canal);
    let escuro = 0;
    for (let i = 0; i < tamanho; i++) {
      const resto = 1 - i / tamanho;
      const branco = acaso() * 2 - 1;
      // Quanto mais tarde, mais o filtro fecha: o eco perde o brilho.
      escuro += (branco - escuro) * (0.08 + 0.6 * resto);
      dados[i] = escuro * resto ** 3.2;
    }
  }
  return sala;
}

function ruidoBranco(ctx: BaseAudioContext): AudioBuffer {
  const tamanho = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, tamanho, ctx.sampleRate);
  const dados = buffer.getChannelData(0);
  const acaso = sorteio(5);
  for (let i = 0; i < tamanho; i++) dados[i] = acaso() * 2 - 1;
  return buffer;
}

function montarMesa(ctx: BaseAudioContext): Mesa {
  const mestre = ctx.createGain();
  mestre.gain.value = VOLUME;
  const limite = ctx.createDynamicsCompressor();
  limite.threshold.value = -14;
  limite.knee.value = 10;
  limite.ratio.value = 4;
  limite.attack.value = 0.004;
  limite.release.value = 0.25;
  mestre.connect(limite);
  limite.connect(ctx.destination);

  const sala = ctx.createConvolver();
  sala.buffer = respostaDaSala(ctx);
  const volta = ctx.createGain();
  volta.gain.value = 0.34;
  sala.connect(volta);
  volta.connect(mestre);

  // Os efeitos entram por `seco` e `eco`, ja somados no nivel deles; a
  // trilha entra depois desse ganho.
  const secoFinal = ctx.createGain();
  secoFinal.connect(mestre);
  const ecoFinal = ctx.createGain();
  ecoFinal.connect(sala);
  const seco = ctx.createGain();
  seco.gain.value = EFEITOS;
  seco.connect(secoFinal);
  const eco = ctx.createGain();
  eco.gain.value = EFEITOS;
  eco.connect(ecoFinal);

  const trilha = ctx.createGain();
  trilha.gain.value = TRILHA;
  trilha.connect(secoFinal);
  // A sala da musica passa pelo mesmo nivel e baixa com ela no fim. Cada som
  // da musica diz quanto manda para ela (`naTrilha`).
  const salaDaTrilha = ctx.createGain();
  salaDaTrilha.gain.value = TRILHA;
  salaDaTrilha.connect(ecoFinal);
  const harmonia = ctx.createGain();
  harmonia.connect(trilha);
  const envioDaHarmonia = ctx.createGain();
  envioDaHarmonia.gain.value = 0.5;
  harmonia.connect(envioDaHarmonia);
  envioDaHarmonia.connect(salaDaTrilha);

  return {
    ctx,
    mestre,
    seco,
    eco,
    trilha,
    salaDaTrilha,
    harmonia,
    atraso: montarAtraso(ctx, trilha),
    ruido: ruidoBranco(ctx),
  };
}

/**
 * O eco da marimba: colcheia pontuada, primeiro de um lado e depois do outro,
 * cada volta mais baixa e mais escura.
 */
function montarAtraso(ctx: BaseAudioContext, saida: AudioNode): GainNode {
  const entrada = ctx.createGain();
  const abafar = ctx.createBiquadFilter();
  abafar.type = "lowpass";
  abafar.frequency.value = 3000;
  const esquerda = ctx.createDelay(1);
  const direita = ctx.createDelay(1);
  esquerda.delayTime.value = 3 * SEMI;
  direita.delayTime.value = 3 * SEMI;
  const volta = ctx.createGain();
  volta.gain.value = 0.4;
  const escurecer = ctx.createBiquadFilter();
  escurecer.type = "lowpass";
  escurecer.frequency.value = 2200;
  const nivel = ctx.createGain();
  nivel.gain.value = 0.45;
  const [ladoE, ladoD] = [-0.75, 0.75].map((pan) => {
    const lado = ctx.createStereoPanner();
    lado.pan.value = pan;
    lado.connect(nivel);
    return lado;
  });
  entrada.connect(abafar);
  abafar.connect(esquerda);
  esquerda.connect(ladoE);
  esquerda.connect(direita);
  direita.connect(ladoD);
  direita.connect(volta);
  volta.connect(escurecer);
  escurecer.connect(esquerda);
  nivel.connect(saida);
  return entrada;
}

/** Liga uma fonte a mesa: o panorama, o seco e quanto vai para a sala. */
function ligar(m: Mesa, no: AudioNode, envio: number, pan: number | StereoPannerNode, destino?: AudioNode) {
  const panorama = typeof pan === "number" ? m.ctx.createStereoPanner() : pan;
  if (typeof pan === "number") panorama.pan.value = pan;
  no.connect(panorama);
  panorama.connect(destino ?? m.seco);
  if (envio > 0 && !destino) {
    const g = m.ctx.createGain();
    g.gain.value = envio;
    panorama.connect(g);
    g.connect(m.eco);
  }
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const PISO = 0.0001;

/* ------------------------------------------------------------ os sons -- */

type OpcoesDaNota = {
  ganho?: number;
  queda?: number;
  pan?: number;
  envio?: number;
  /** O harmonico de cima, que da o brilho de sino. */
  brilho?: number;
  destino?: AudioNode;
};

/** Uma nota de sino curto: um seno, com um harmonico em cima. */
function nota(m: Mesa, t: number, hz: number, o: OpcoesDaNota = {}) {
  const { ctx } = m;
  const ganho = o.ganho ?? 0.03;
  const queda = o.queda ?? 0.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(ganho, t + 0.006);
  g.gain.exponentialRampToValueAtTime(PISO, t + 0.006 + queda);
  const a = ctx.createOscillator();
  a.frequency.value = hz;
  a.connect(g);
  a.start(t);
  a.stop(t + queda + 0.05);
  const brilho = o.brilho ?? 0.25;
  if (brilho > 0) {
    const b = ctx.createOscillator();
    b.frequency.value = hz * 2.005;
    const gb = ctx.createGain();
    gb.gain.value = brilho;
    b.connect(gb);
    gb.connect(g);
    b.start(t);
    b.stop(t + queda * 0.6 + 0.05);
  }
  ligar(m, g, o.envio ?? 0.5, o.pan ?? 0, o.destino);
}

type OpcoesDoSopro = {
  /** A frequencia do filtro no comeco, no meio e no fim. */
  de: number;
  pico: number;
  ate: number;
  ganho: number;
  q?: number;
  tipo?: BiquadFilterType;
  /** Onde o pico do volume cai, de 0 a 1. */
  meio?: number;
  pan0?: number;
  pan1?: number;
  envio?: number;
};

/**
 * Ruido filtrado que abre e fecha: o sopro, o vento, o aviao. O filtro deixa
 * passar so uma faixa do ruido, entao o `ganho` daqui é bem maior que o de
 * uma nota para soar no mesmo volume.
 */
function sopro(m: Mesa, t: number, dur: number, o: OpcoesDoSopro) {
  const { ctx } = m;
  const fonte = ctx.createBufferSource();
  fonte.buffer = m.ruido;
  fonte.loop = true;
  const filtro = ctx.createBiquadFilter();
  filtro.type = o.tipo ?? "bandpass";
  filtro.Q.value = o.q ?? 0.9;
  const meio = o.meio ?? 0.5;
  filtro.frequency.setValueAtTime(o.de, t);
  filtro.frequency.exponentialRampToValueAtTime(o.pico, t + dur * meio);
  filtro.frequency.exponentialRampToValueAtTime(o.ate, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(o.ganho, t + dur * meio);
  g.gain.exponentialRampToValueAtTime(PISO, t + dur);
  const panorama = ctx.createStereoPanner();
  panorama.pan.setValueAtTime(o.pan0 ?? 0, t);
  panorama.pan.linearRampToValueAtTime(o.pan1 ?? 0, t + dur);
  fonte.connect(filtro);
  filtro.connect(g);
  ligar(m, g, o.envio ?? 0.35, panorama);
  fonte.start(t, (t * 0.37) % 1.5);
  fonte.stop(t + dur + 0.05);
}

/** A escala das bolinhas: Fa maior pentatonica, de Fa5 a La6. */
const BRILHOS = [77, 79, 81, 84, 86, 89, 91, 93].map(freq);

function pontos(m: Mesa, t: number, chegadas: number[], mergulho?: number) {
  if (mergulho !== undefined) {
    // O colapso: um sopro que sobe e corta seco quando tudo vira um ponto.
    const dur = Math.max(mergulho / 1000, 0.25);
    sopro(m, t, dur, { de: 220, pico: 1400, ate: 2600, ganho: 0.12, tipo: "lowpass", q: 0.7, meio: 0.92, envio: 0.4 });
  }
  if (chegadas.length === 0) return;
  const ordenadas = [...chegadas].sort((a, b) => a - b);
  // No maximo 16 notas, espalhadas pelos pousos, e nunca duas coladas.
  const quantas = Math.min(16, ordenadas.length);
  const ganho = 0.04 / Math.sqrt(quantas / 6 + 1);
  let ultima = -Infinity;
  const acaso = sorteio(Math.round(ordenadas[0] * 7 + ordenadas.length));
  for (let k = 0; k < quantas; k++) {
    const ms = ordenadas[Math.floor(((k + 0.5) / quantas) * ordenadas.length)];
    if (ms - ultima < 40) continue;
    ultima = ms;
    const hz = BRILHOS[Math.floor(acaso() * BRILHOS.length)];
    nota(m, t + ms / 1000, hz, { ganho, queda: 0.42, brilho: 0.15, envio: 0.75, pan: acaso() * 1.2 - 0.6 });
  }
  // O ar das bolinhas andando, por baixo das notas.
  const de = ordenadas[0] / 1000;
  const ate = ordenadas[ordenadas.length - 1] / 1000;
  if (ate - de > 0.15) {
    sopro(m, t + de * 0.6, ate - de * 0.6 + 0.2, { de: 2200, pico: 5200, ate: 3000, ganho: 0.03, q: 0.6, envio: 0.5 });
  }
}

function juntar(m: Mesa, t: number, durMs: number) {
  const dur = durMs / 1000;
  // Um arpejo que sobe enquanto as bolinhas se juntam...
  const notas = [65, 69, 72, 77, 81, 84, 89].map(freq);
  const espaco = Math.min(dur * 0.8, 0.6) / notas.length;
  notas.forEach((hz, k) =>
    nota(m, t + k * espaco, hz, { ganho: 0.02, queda: 0.7, brilho: 0.2, envio: 0.6, pan: -0.5 + k / notas.length }),
  );
  // ...e o baque macio das barras assentando.
  const { ctx } = m;
  const baque = ctx.createOscillator();
  baque.frequency.setValueAtTime(140, t + dur);
  baque.frequency.exponentialRampToValueAtTime(52, t + dur + 0.28);
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t + dur);
  g.gain.exponentialRampToValueAtTime(0.11, t + dur + 0.012);
  g.gain.exponentialRampToValueAtTime(PISO, t + dur + 0.42);
  baque.connect(g);
  ligar(m, g, 0.15, 0);
  baque.start(t + dur);
  baque.stop(t + dur + 0.5);
}

function voo(m: Mesa, t: number, decolarMs: number, pernaMs: number, pernas: number) {
  const { ctx } = m;
  const perna = pernaMs / 1000;
  for (let k = 0; k < pernas; k++) {
    const t0 = t + decolarMs / 1000 + k * perna;
    // Cada perna passa para um lado: o aviao vai e vem pelo globo.
    const ida = k % 2 === 0 ? 1 : -1;
    sopro(m, t0, perna, {
      de: 420,
      pico: 1900,
      ate: 520,
      ganho: 0.3,
      q: 0.8,
      meio: 0.5,
      pan0: -0.75 * ida,
      pan1: 0.75 * ida,
      envio: 0.3,
    });
    // O zumbido do motor, caindo de tom ao passar.
    const motor = ctx.createOscillator();
    motor.type = "sawtooth";
    motor.frequency.setValueAtTime(100, t0);
    motor.frequency.exponentialRampToValueAtTime(78, t0 + perna);
    const filtro = ctx.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.value = 360;
    filtro.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(PISO, t0);
    g.gain.exponentialRampToValueAtTime(0.05, t0 + perna * 0.5);
    g.gain.exponentialRampToValueAtTime(PISO, t0 + perna);
    const panorama = ctx.createStereoPanner();
    panorama.pan.setValueAtTime(-0.6 * ida, t0);
    panorama.pan.linearRampToValueAtTime(0.6 * ida, t0 + perna);
    motor.connect(filtro);
    filtro.connect(g);
    ligar(m, g, 0.2, panorama);
    motor.start(t0);
    motor.stop(t0 + perna + 0.05);
    // O pouso: um sino pequeno onde a perna termina.
    nota(m, t0 + perna, freq(91), { ganho: 0.022, queda: 0.8, brilho: 0.3, envio: 0.7, pan: 0.5 * ida });
    nota(m, t0 + perna + 0.04, freq(96), { ganho: 0.01, queda: 0.6, brilho: 0, envio: 0.7, pan: 0.5 * ida });
  }
}

function contar(m: Mesa, t: number, durMs: number) {
  const dur = durMs / 1000;
  const n = Math.max(10, Math.min(36, Math.round(dur * 14)));
  // O numero desacelera (1 - (1 - p)^3): os tiques caem onde ele anda a
  // passos iguais, e espacam junto com ele.
  for (let k = 1; k <= n; k++) {
    const quando = dur * (1 - (1 - k / n) ** (1 / 3));
    nota(m, t + quando, 2300 + 700 * (k / n), {
      ganho: 0.014,
      queda: 0.035,
      brilho: 0,
      envio: 0.15,
      pan: k % 2 ? -0.15 : 0.15,
    });
  }
}

/** O acorde de sino: o valor que para, a entrada e o fim. */
function sinos(m: Mesa, t: number, notas: number[], o: { ganho: number; queda: number; espaco: number }) {
  notas.forEach((midi, k) =>
    nota(m, t + k * o.espaco, freq(midi), {
      ganho: o.ganho / (1 + k * 0.25),
      queda: o.queda,
      brilho: 0.3,
      envio: 0.8,
      pan: (k / Math.max(notas.length - 1, 1)) * 0.8 - 0.4,
    }),
  );
}

/** Um grave que floresce devagar por baixo de um momento. */
function florescer(m: Mesa, t: number, midi: number, ganho: number, dur: number) {
  const { ctx } = m;
  const o = ctx.createOscillator();
  o.frequency.value = freq(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(ganho, t + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(PISO, t + dur);
  o.connect(g);
  ligar(m, g, 0.4, 0);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function tocar(m: Mesa, deixa: Deixa, t: number) {
  switch (deixa.tipo) {
    case "abrir":
      sopro(m, t, 1.1, { de: 1800, pico: 4200, ate: 6000, ganho: 0.05, tipo: "highpass", q: 0.5, meio: 0.95, envio: 0.6 });
      florescer(m, t + 0.2, 53, 0.045, 3.2);
      break;
    case "troca":
      sopro(m, t, 0.55, { de: 350, pico: 2600, ate: 1800, ganho: 0.16, q: 0.9, meio: 0.4, pan0: -0.35, pan1: 0.35 });
      break;
    case "pontos":
      pontos(m, t, deixa.chegadas, deixa.mergulho);
      break;
    case "juntar":
      juntar(m, t, deixa.dur);
      break;
    case "voo":
      voo(m, t, deixa.decolar, deixa.perna, deixa.pernas);
      break;
    case "contar":
      contar(m, t, deixa.dur);
      break;
    case "valor":
      sinos(m, t, [77, 81, 84, 89], { ganho: 0.026, queda: 1.6, espaco: 0.03 });
      break;
    case "fim":
      sinos(m, t, [77, 81, 84, 88, 91], { ganho: 0.024, queda: 2.6, espaco: 0.07 });
      florescer(m, t, 41, 0.06, 4);
      break;
  }
}

/* ------------------------------------------------------------ a trilha -- */

/*
 * A musica (pedidos de 17/12/2026: "bota uma musica junto do audio dos
 * efeitos", "uma mais animada", "tem que ser uma musica animada e
 * eletronica" e, sobre a primeira versao, "ta com muita cara de 2012. deixa
 * mais atual e moderna"): um house melodico a 124 batidas por minuto, em Re
 * menor (as notas de Fa maior, a escala dos efeitos), feito aqui, sem arquivo
 * e sem licenca.
 *
 * A primeira versao era o house de festival de 2012: serras desafinadas no
 * contratempo, arpejo em semicolcheias, ruido subindo antes da bateria e
 * virada de palmas. Esta vai pelo house melodico de agora:
 * - piano eletrico (FM) em acordes de nona, sem a fundamental, num ritmo
 *   sincopado (3 + 3 + 4 + 3 + 3 semicolcheias), que respira com o bumbo;
 * - baixo redondo no contratempo, quase so o grave, com um corpo filtrado
 *   para o alto-falante do celular;
 * - uma marimba com eco de colcheia pontuada, de um lado para o outro;
 * - percussao com balanco (as semicolcheias pares atrasam): shaker, congas,
 *   aro, chimbal fechado e a palma com sala;
 * - um tapete de ar por cima.
 * O primeiro compasso é a entrada: o piano abafado, o ar e a percussao leve,
 * sem bumbo. Depois, frases de oito compassos: no ultimo, o bumbo e o baixo
 * somem nas duas ultimas batidas e um prato ao contrario puxa a volta; o
 * primeiro abre com um prato. Uma frase sim, outra nao, o ar e o piano abrem
 * o filtro e a marimba dobra uma oitava acima.
 */
const BPM = 124;
const BATIDA = 60 / BPM;
/** O compasso: quatro batidas, um acorde. */
const COMPASSO = 4 * BATIDA;
const SEMI = BATIDA / 4;
/** O balanco: cada semicolcheia par atrasa 14% dela (o swing de 57%). */
const BALANCO = SEMI * 0.14;

/** A hora da semicolcheia `passo` do compasso que comeca em `t`, com o balanco. */
const naHora = (t: number, passo: number) => t + passo * SEMI + (passo % 2 ? BALANCO : 0);

type Acorde = {
  /** A nota do baixo. */
  raiz: number;
  /** O acorde do piano, sem a fundamental. */
  notas: number[];
  /** A frase da marimba: a semicolcheia e a nota. */
  frase: [number, number][];
};

/** Rem9, Sibmaj9, Solm9 e Do6/9, um por compasso. */
const ACORDES: Acorde[] = [
  { raiz: 38, notas: [53, 57, 60, 64], frase: [[0, 69], [3, 72], [6, 74], [10, 72], [13, 69]] },
  { raiz: 34, notas: [53, 57, 60, 62], frase: [[2, 65], [5, 69], [8, 67], [11, 65], [14, 62]] },
  { raiz: 31, notas: [53, 57, 58, 62], frase: [[0, 69], [3, 72], [6, 74], [10, 77], [13, 74]] },
  { raiz: 36, notas: [52, 55, 57, 62], frase: [[2, 76], [5, 74], [8, 72], [11, 69], [14, 67]] },
];
/** O piano: a semicolcheia, quantas ele segura e a forca. */
const PIANO: [number, number, number][] = [
  [0, 2.5, 1],
  [3, 2.5, 0.8],
  [6, 3.5, 0.9],
  [10, 2.5, 0.8],
  [13, 2.5, 0.75],
];
/** O baixo: a semicolcheia, o intervalo sobre a raiz, quantas segura e a forca. */
const BAIXO: [number, number, number, number][] = [
  [2, 0, 1.6, 1],
  [6, 0, 1.2, 0.85],
  [7, 12, 0.8, 0.45],
  [10, 0, 1.6, 0.9],
  [13, 0, 0.9, 0.5],
  [14, 7, 1.4, 0.8],
];
/** As congas: a semicolcheia, se é a aguda e a forca. */
const CONGAS: [number, boolean, number][] = [
  [3, true, 1],
  [6, false, 0.8],
  [10, true, 0.7],
  [11, true, 1],
  [14, false, 1],
];
/** As congas a mais na frase aberta. */
const CONGAS_DA_FRASE_ABERTA: [number, boolean, number][] = [
  [7, false, 0.5],
  [15, true, 0.6],
];

/** Liga um som da musica: o panorama, a trilha e quanto vai para a sala. */
function naTrilha(m: Mesa, no: AudioNode, pan: number, sala = 0) {
  const panorama = m.ctx.createStereoPanner();
  panorama.pan.value = pan;
  no.connect(panorama);
  panorama.connect(m.trilha);
  if (sala > 0) {
    const g = m.ctx.createGain();
    g.gain.value = sala;
    panorama.connect(g);
    g.connect(m.salaDaTrilha);
  }
}

type Batida = {
  tipo: BiquadFilterType;
  hz: number;
  q: number;
  ganho: number;
  queda: number;
  pan?: number;
  /** Quanto leva para chegar ao pico: o shaker chega devagar. */
  ataque?: number;
  sala?: number;
};

/** Um toque de ruido filtrado: chimbal, shaker, palma, o estalo do bumbo. */
function batida(m: Mesa, t: number, o: Batida) {
  const { ctx } = m;
  const fonte = ctx.createBufferSource();
  fonte.buffer = m.ruido;
  const filtro = ctx.createBiquadFilter();
  filtro.type = o.tipo;
  filtro.frequency.value = o.hz;
  filtro.Q.value = o.q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(o.ganho, t + (o.ataque ?? 0.002));
  g.gain.exponentialRampToValueAtTime(PISO, t + o.queda);
  fonte.connect(filtro);
  filtro.connect(g);
  naTrilha(m, g, o.pan ?? 0, o.sala);
  fonte.start(t, (t * 0.61) % 1.7);
  fonte.stop(t + o.queda + 0.02);
}

/** O shaker em toda semicolcheia: mais forte no contratempo, nunca igual. */
function shaker(m: Mesa, t: number, passo: number, forca: number, acaso: () => number) {
  const base = passo % 4 === 2 ? 0.12 : passo % 2 ? 0.08 : 0.055;
  batida(m, t, {
    tipo: "highpass",
    hz: 5500,
    q: 0.6,
    ganho: base * forca * (0.85 + 0.3 * acaso()),
    queda: 0.055,
    ataque: 0.008,
    pan: 0.25,
  });
}

function bumbo(m: Mesa, t: number) {
  const { ctx } = m;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(125, t);
  o.frequency.exponentialRampToValueAtTime(47, t + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(0.45, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.12);
  g.gain.exponentialRampToValueAtTime(PISO, t + 0.42);
  o.connect(g);
  g.connect(m.trilha);
  o.start(t);
  o.stop(t + 0.44);
  // O estalo, que o alto-falante do celular toca (o grave ele nao alcanca).
  batida(m, t, { tipo: "highpass", hz: 3000, q: 0.7, ganho: 0.14, queda: 0.014 });
  // A respiracao: o piano e o ar abaixam no bumbo e voltam antes do proximo.
  m.harmonia.gain.setValueAtTime(0.45, t);
  m.harmonia.gain.linearRampToValueAtTime(1, t + BATIDA * 0.75);
}

/** A palma no 2 e no 4: tres estalos, a cauda com sala e um corpo de caixa. */
function palma(m: Mesa, t: number) {
  batida(m, t, { tipo: "bandpass", hz: 1600, q: 1.2, ganho: 0.7, queda: 0.025, sala: 0.3 });
  batida(m, t + 0.01, { tipo: "bandpass", hz: 1450, q: 1.2, ganho: 0.63, queda: 0.025, sala: 0.3 });
  batida(m, t + 0.021, { tipo: "bandpass", hz: 1300, q: 0.9, ganho: 0.77, queda: 0.16, sala: 0.45 });
  const { ctx } = m;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(240, t);
  o.frequency.exponentialRampToValueAtTime(170, t + 0.06);
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(0.17, t + 0.003);
  g.gain.exponentialRampToValueAtTime(PISO, t + 0.09);
  o.connect(g);
  naTrilha(m, g, 0, 0.2);
  o.start(t);
  o.stop(t + 0.1);
}

/** A conga: um tom que cai um pouco no ataque, e o tapa da mao. */
function conga(m: Mesa, t: number, aguda: boolean, forca: number) {
  const { ctx } = m;
  const hz = aguda ? 330 : 220;
  const queda = aguda ? 0.15 : 0.2;
  const pan = aguda ? 0.35 : -0.3;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(hz * 1.3, t);
  o.frequency.exponentialRampToValueAtTime(hz, t + 0.025);
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(0.22 * forca, t + 0.002);
  g.gain.exponentialRampToValueAtTime(PISO, t + queda);
  o.connect(g);
  naTrilha(m, g, pan, 0.12);
  o.start(t);
  o.stop(t + queda + 0.02);
  batida(m, t, { tipo: "bandpass", hz: aguda ? 2600 : 1700, q: 1.4, ganho: 0.07 * forca, queda: 0.014, pan });
}

/** O aro: um estalo de madeira. */
function aro(m: Mesa, t: number, forca: number) {
  const { ctx } = m;
  const o = ctx.createOscillator();
  o.type = "triangle";
  o.frequency.value = 1650;
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(0.08 * forca, t + 0.001);
  g.gain.exponentialRampToValueAtTime(PISO, t + 0.035);
  o.connect(g);
  naTrilha(m, g, -0.4, 0.2);
  o.start(t);
  o.stop(t + 0.05);
}

/** O prato: aberto, que cai em `dur`, ou ao contrario, que sobe ate `t + dur`. */
function prato(m: Mesa, t: number, dur: number, aoContrario: boolean) {
  const { ctx } = m;
  const fonte = ctx.createBufferSource();
  fonte.buffer = m.ruido;
  fonte.loop = true;
  const filtro = ctx.createBiquadFilter();
  filtro.type = "highpass";
  filtro.frequency.value = 6000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  if (aoContrario) {
    g.gain.exponentialRampToValueAtTime(0.1, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.01);
  } else {
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(PISO, t + dur);
  }
  fonte.connect(filtro);
  filtro.connect(g);
  naTrilha(m, g, 0, 0.4);
  fonte.start(t, (t * 0.37) % 1.5);
  fonte.stop(t + dur + 0.05);
}

/** O baixo: um seno no grave e o corpo de uma serra bem fechada. */
function baixo(m: Mesa, t: number, midi: number, dur: number, forca: number) {
  const { ctx } = m;
  const f = freq(midi);
  const fim = t + dur;
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(0.22 * forca, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.13 * forca, fim);
  g.gain.exponentialRampToValueAtTime(PISO, fim + 0.05);
  const sub = ctx.createOscillator();
  sub.frequency.value = f;
  sub.connect(g);
  // O corpo, para o celular, que nao toca o grave.
  const serra = ctx.createOscillator();
  serra.type = "sawtooth";
  serra.frequency.value = f;
  const filtro = ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.Q.value = 0.7;
  filtro.frequency.setValueAtTime(900, t);
  filtro.frequency.exponentialRampToValueAtTime(240, t + Math.min(dur, 0.2));
  const corpo = ctx.createGain();
  corpo.gain.value = 0.35;
  serra.connect(filtro);
  filtro.connect(corpo);
  corpo.connect(g);
  g.connect(m.trilha);
  for (const o of [sub, serra]) {
    o.start(t);
    o.stop(fim + 0.07);
  }
}

/**
 * O piano eletrico: cada nota é um seno modulado por outro (FM), o que da o
 * ataque de martelo que some e deixa o tom redondo, com um brilho de sino
 * duas oitavas acima no primeiro instante. `dur` passa de 0,25 s.
 */
function piano(m: Mesa, t: number, notas: number[], dur: number, forca: number, corte: number) {
  const { ctx } = m;
  const fim = t + dur;
  const filtro = ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = corte;
  filtro.Q.value = 0.5;
  const saida = ctx.createGain();
  saida.gain.value = forca;
  filtro.connect(saida);
  saida.connect(m.harmonia);
  const lados = [-0.25, 0.25].map((pan) => {
    const lado = ctx.createStereoPanner();
    lado.pan.value = pan;
    lado.connect(filtro);
    return lado;
  });
  notas.forEach((midi, i) => {
    const f = freq(midi);
    const lado = lados[i % 2];
    const portadora = ctx.createOscillator();
    portadora.frequency.value = f;
    const moduladora = ctx.createOscillator();
    moduladora.frequency.value = f;
    const indice = ctx.createGain();
    indice.gain.setValueAtTime(f * 2.2, t);
    indice.gain.exponentialRampToValueAtTime(f * 0.45, t + 0.4);
    moduladora.connect(indice);
    indice.connect(portadora.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(PISO, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.045, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.036, fim);
    g.gain.exponentialRampToValueAtTime(PISO, fim + 0.16);
    portadora.connect(g);
    g.connect(lado);
    const sino = ctx.createOscillator();
    sino.frequency.value = f * 4;
    const gs = ctx.createGain();
    gs.gain.setValueAtTime(PISO, t);
    gs.gain.exponentialRampToValueAtTime(0.015, t + 0.002);
    gs.gain.exponentialRampToValueAtTime(PISO, t + 0.12);
    sino.connect(gs);
    gs.connect(lado);
    for (const o of [portadora, moduladora]) {
      o.start(t);
      o.stop(fim + 0.2);
    }
    sino.start(t);
    sino.stop(t + 0.13);
  });
}

/** O tapete de ar, uma oitava acima do piano, que entra devagar. */
function ar(m: Mesa, t: number, notas: number[], corte: number) {
  const { ctx } = m;
  const fim = t + COMPASSO;
  const filtro = ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = corte;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + 0.5);
  g.gain.setValueAtTime(1, fim);
  g.gain.linearRampToValueAtTime(0, fim + 0.6);
  filtro.connect(g);
  g.connect(m.harmonia);
  for (const midi of notas) {
    for (const desvio of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = freq(midi + 12);
      o.detune.value = desvio;
      const v = ctx.createGain();
      v.gain.value = 0.01;
      o.connect(v);
      v.connect(filtro);
      o.start(t);
      o.stop(fim + 0.65);
    }
  }
}

/** A marimba: o tom e um harmonico curto quase quatro vezes acima, com eco. */
function marimba(m: Mesa, t: number, midi: number, forca: number) {
  const { ctx } = m;
  const f = freq(midi);
  const soma = ctx.createGain();
  const g = ctx.createGain();
  g.gain.setValueAtTime(PISO, t);
  g.gain.exponentialRampToValueAtTime(0.19 * forca, t + 0.003);
  g.gain.exponentialRampToValueAtTime(PISO, t + 0.4);
  const o = ctx.createOscillator();
  o.frequency.value = f;
  o.connect(g);
  g.connect(soma);
  const h = ctx.createOscillator();
  h.frequency.value = f * 3.93;
  const gh = ctx.createGain();
  gh.gain.setValueAtTime(PISO, t);
  gh.gain.exponentialRampToValueAtTime(0.06 * forca, t + 0.002);
  gh.gain.exponentialRampToValueAtTime(PISO, t + 0.05);
  h.connect(gh);
  gh.connect(soma);
  naTrilha(m, soma, 0.1, 0.15);
  soma.connect(m.atraso);
  o.start(t);
  o.stop(t + 0.42);
  h.start(t);
  h.stop(t + 0.07);
}

/** Um compasso da musica, o `k`-esimo desde o comeco, a partir de `t`. */
function tocarCompasso(m: Mesa, t: number, k: number) {
  const { raiz, notas, frase } = ACORDES[k % ACORDES.length];
  const acaso = sorteio(k * 31 + 7);
  if (k === 0) {
    // A entrada: o piano abafado, o ar, o shaker e as congas, sem bumbo.
    ar(m, t, notas, 1200);
    for (const [passo, dur, forca] of PIANO) piano(m, naHora(t, passo), notas, dur * SEMI, 0.75 * forca, 1000);
    for (let passo = 0; passo < 16; passo++) shaker(m, naHora(t, passo), passo, 0.6, acaso);
    for (const [passo, aguda, forca] of CONGAS) conga(m, naHora(t, passo), aguda, 0.6 * forca);
    prato(m, t + 3 * BATIDA, BATIDA, true);
    return;
  }
  // Frases de oito compassos a partir do segundo; uma sim, outra nao, aberta.
  const aberta = Math.floor((k - 1) / 8) % 2 === 1;
  const respiro = k % 8 === 0;
  if (k % 8 === 1) prato(m, t, 1.6, false);
  ar(m, t, notas, aberta ? 3200 : 1700);
  for (const [passo, dur, forca] of PIANO) {
    piano(m, naHora(t, passo), notas, dur * SEMI, forca, aberta ? 3400 : 2600);
  }
  for (const [passo, midi] of frase) {
    marimba(m, naHora(t, passo), midi, 1);
    if (aberta) marimba(m, naHora(t, passo), midi + 12, 0.35);
  }
  for (let passo = 0; passo < 16; passo++) {
    const quando = naHora(t, passo);
    if (passo % 4 === 0 && !(respiro && passo >= 8)) bumbo(m, quando);
    if (passo === 4 || passo === 12) palma(m, quando);
    if (passo % 4 === 2) batida(m, quando, { tipo: "highpass", hz: 8000, q: 0.7, ganho: 0.15, queda: 0.045, pan: -0.15 });
    shaker(m, quando, passo, 1, acaso);
  }
  for (const [passo, aguda, forca] of CONGAS) conga(m, naHora(t, passo), aguda, aberta ? forca : 0.8 * forca);
  if (aberta) for (const [passo, aguda, forca] of CONGAS_DA_FRASE_ABERTA) conga(m, naHora(t, passo), aguda, forca);
  aro(m, naHora(t, 7), 1);
  for (const [passo, intervalo, dur, forca] of BAIXO) {
    if (respiro && passo >= 8) continue;
    baixo(m, naHora(t, passo), raiz + intervalo, dur * SEMI, forca);
  }
  if (respiro) prato(m, t + 3 * BATIDA, BATIDA, true);
}

/* ------------------------------------------------------------ o palco -- */

type AoVivo = {
  tipo: "vivo";
  ctx: AudioContext;
  mesa: Mesa;
  /** O proximo compasso da trilha e ate quando ela vai (`null`, sem fim). */
  proximo: number | null;
  compasso: number;
  ate: number | null;
  relogio: number;
  pausado: boolean;
  escondido: boolean;
  vistas: Map<string, number>;
  /** O que chegou antes do navegador deixar tocar, com a hora em que tocaria. */
  pendentes: { deixa: Deixa; t: number }[];
};
type Gravando = { tipo: "gravacao"; deixas: { deixa: Deixa; t: number }[]; vistas: Map<string, number> };

let palco: AoVivo | Gravando | null = null;
/** Um contexto so, reaproveitado: o iOS limita quantos a pagina abre. */
let contexto: AudioContext | null = null;

const PREFERENCIA = "amaan:retrospectiva:som";

/** O som esta ligado? Fica no aparelho; ligado por padrao. */
export function somLigado(): boolean {
  try {
    return localStorage.getItem(PREFERENCIA) !== "desligado";
  } catch {
    return true;
  }
}

function aplicarEstado(p: AoVivo) {
  const quieto = p.pausado || p.escondido || !somLigado();
  if (quieto && p.ctx.state === "running") void p.ctx.suspend().catch(() => {});
  if (!quieto && p.ctx.state === "suspended") void p.ctx.resume().catch(() => {});
}

function programarTrilha(p: AoVivo) {
  if (p.ctx.state !== "running") return;
  if (p.proximo === null) p.proximo = p.ctx.currentTime + 0.05;
  while (p.proximo < p.ctx.currentTime + 2.5 && (p.ate === null || p.proximo < p.ate)) {
    tocarCompasso(p.mesa, p.proximo, p.compasso++);
    p.proximo += COMPASSO;
  }
}

/** Abre o som com a retrospectiva. Na gravacao, so anota. */
export function abrirSom(gravacao: boolean) {
  fecharSom();
  if (gravacao) {
    palco = { tipo: "gravacao", deixas: [], vistas: new Map() };
    return;
  }
  if (typeof window === "undefined" || typeof AudioContext === "undefined") return;
  try {
    contexto ??= new AudioContext({ latencyHint: "interactive" });
  } catch {
    return;
  }
  const ctx = contexto;
  const p: AoVivo = {
    tipo: "vivo",
    ctx,
    mesa: montarMesa(ctx),
    proximo: null,
    compasso: 0,
    ate: null,
    relogio: 0,
    pausado: false,
    escondido: document.hidden,
    vistas: new Map(),
    pendentes: [],
  };
  p.relogio = window.setInterval(() => programarTrilha(p), 400);
  ctx.onstatechange = () => {
    if (ctx.state === "running") tocarPendentes(p);
    programarTrilha(p);
  };
  palco = p;
  aplicarEstado(p);
}

/**
 * O navegador destravou o som: toca o que ainda nao passou (o "Ver
 * retrospectiva" abre antes do `resume` terminar). O que ja passou fica.
 */
function tocarPendentes(p: AoVivo) {
  const agora = performance.now();
  const fila = p.pendentes;
  p.pendentes = [];
  if (!somLigado()) return;
  for (const { deixa, t } of fila) {
    if (t < agora - 250) continue;
    tocar(p.mesa, deixa, p.ctx.currentTime + Math.max(t - agora, 0) / 1000);
  }
}

/** Fecha o som: baixa em 0,3 s, para a trilha e solta a mesa. */
export function fecharSom() {
  const p = palco;
  palco = null;
  if (!p || p.tipo !== "vivo") return;
  window.clearInterval(p.relogio);
  p.ctx.onstatechange = null;
  const agora = p.ctx.currentTime;
  p.mesa.mestre.gain.cancelScheduledValues(agora);
  p.mesa.mestre.gain.setValueAtTime(p.mesa.mestre.gain.value, agora);
  p.mesa.mestre.gain.linearRampToValueAtTime(0, agora + 0.3);
  window.setTimeout(() => {
    p.mesa.mestre.disconnect();
    if (palco === null && contexto?.state === "running") void contexto.suspend().catch(() => {});
  }, 400);
}

/**
 * Toca (ou, na gravacao, anota) uma deixa daqui a `depois` ms. A mesma deixa
 * duas vezes em 80 ms toca uma so: no modo estrito do React (o `npm run dev`,
 * onde o gravador roda), os efeitos rodam duas vezes seguidas.
 */
export function soar(deixa: Deixa, depois = 0) {
  const p = palco;
  if (!p) return;
  const agora = performance.now();
  const chave = `${JSON.stringify(deixa)}@${Math.round(depois)}`;
  const ultima = p.vistas.get(chave);
  if (ultima !== undefined && agora - ultima < 80) return;
  p.vistas.set(chave, agora);
  if (p.tipo === "gravacao") {
    p.deixas.push({ deixa, t: agora + depois });
    return;
  }
  if (!somLigado()) return;
  // Suspenso sem pausa é som que o navegador ainda nao deixou tocar: espera.
  if (p.ctx.state !== "running" && !p.pausado && !p.escondido) {
    p.pendentes.push({ deixa, t: agora + depois });
    return;
  }
  tocar(p.mesa, deixa, p.ctx.currentTime + Math.max(depois, 0) / 1000);
  if (deixa.tipo === "fim") {
    // A ultima tela nao fecha sozinha: a trilha segue um pouco e se despede.
    const t = p.ctx.currentTime + depois / 1000;
    p.ate = t + 8;
    for (const nivel of [p.mesa.trilha, p.mesa.salaDaTrilha]) {
      nivel.gain.setValueAtTime(nivel.gain.value, t + 7);
      nivel.gain.linearRampToValueAtTime(0, t + 11);
    }
  }
}

/** Segurar o dedo (ou a aba escondida) suspende tudo, no ponto em que esta. */
export function pausarSom(pausado: boolean) {
  const p = palco;
  if (!p || p.tipo !== "vivo") return;
  p.pausado = pausado;
  aplicarEstado(p);
}

export function esconderSom(escondido: boolean) {
  const p = palco;
  if (!p || p.tipo !== "vivo") return;
  p.escondido = escondido;
  aplicarEstado(p);
}

/**
 * No toque do "Ver retrospectiva": cria e destrava o contexto ainda dentro do
 * gesto. O iOS so deixa tocar assim; a retrospectiva abre logo depois, fora
 * dele.
 */
export function prepararSom() {
  if (typeof AudioContext === "undefined" || !somLigado()) return;
  try {
    contexto ??= new AudioContext({ latencyHint: "interactive" });
    void contexto.resume().catch(() => {});
  } catch {}
}

/** Dentro de um toque ou tecla: o gesto que o navegador pede para tocar. */
export function destravarSom() {
  const p = palco;
  if (!p || p.tipo !== "vivo" || !somLigado() || p.pausado) return;
  if (p.ctx.state !== "running") void p.ctx.resume().catch(() => {});
}

/** O botao do som: liga ou desliga, e lembra no aparelho. */
export function alternarSom(): boolean {
  const ligado = !somLigado();
  try {
    localStorage.setItem(PREFERENCIA, ligado ? "ligado" : "desligado");
  } catch {}
  const p = palco;
  if (p?.tipo === "vivo") {
    if (ligado) void p.ctx.resume().catch(() => {});
    aplicarEstado(p);
  }
  return ligado;
}

/**
 * O som do video: as deixas anotadas na gravacao, a partir de `origem` (a
 * hora da pagina no primeiro quadro), em `duracao` ms. A trilha comeca no
 * `abrir` e baixa no ultimo 1,6 s.
 */
export async function renderizarSomDoVideo(origem: number, duracao: number): Promise<AudioBuffer> {
  const p = palco;
  if (!p || p.tipo !== "gravacao") throw new Error("Nao ha gravacao em curso.");
  const taxa = 48_000;
  const segundos = duracao / 1000;
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(segundos * taxa), sampleRate: taxa });
  const mesa = montarMesa(ctx);
  /*
   * Cada nota nasce pouco antes de tocar, como ao vivo: a montagem para a
   * cada segundo (`suspend`) e cria so o que comeca no segundo seguinte.
   * Criadas todas de uma vez, as notas do video inteiro ficavam no grafo
   * desde o comeco, e a montagem de 32 s levava 31 s (o Chrome passa por
   * todas a cada pedaco de som); a de um video inteiro passava de um minuto.
   */
  const eventos: { t: number; tocar: () => void }[] = [];
  for (const { deixa, t } of p.deixas) {
    const quando = Math.max((t - origem) / 1000, 0);
    if (quando > segundos) continue;
    if (deixa.tipo === "abrir") {
      let k = 0;
      for (let s = quando; s < segundos; s += COMPASSO) {
        const [inicio, n] = [s, k++];
        eventos.push({ t: inicio, tocar: () => tocarCompasso(mesa, inicio, n) });
      }
    }
    eventos.push({ t: quando, tocar: () => tocar(mesa, deixa, quando) });
  }
  const ANTES = 0.5;
  for (let bloco = 0; bloco < segundos; bloco++) {
    const doBloco = eventos.filter((e) => e.t >= bloco && e.t < bloco + 1);
    if (bloco === 0) doBloco.forEach((e) => e.tocar());
    else if (doBloco.length) {
      void ctx.suspend(bloco - ANTES).then(() => {
        doBloco.forEach((e) => e.tocar());
        return ctx.resume();
      });
    }
  }
  const queda = Math.max(segundos - 1.6, 0);
  mesa.mestre.gain.setValueAtTime(VOLUME, queda);
  mesa.mestre.gain.linearRampToValueAtTime(0, segundos);
  const som = await ctx.startRendering();
  // O video sai no volume dos outros videos: o pico em -1 dBFS (no maximo
  // 12 dB a mais). No portal quem regula é o volume do aparelho.
  let pico = 0;
  for (let c = 0; c < som.numberOfChannels; c++) {
    for (const v of som.getChannelData(c)) pico = Math.max(pico, Math.abs(v));
  }
  if (pico > 0) {
    const ganho = Math.min(10 ** (-1 / 20) / pico, 4);
    for (let c = 0; c < som.numberOfChannels; c++) {
      const dados = som.getChannelData(c);
      for (let i = 0; i < dados.length; i++) dados[i] *= ganho;
    }
  }
  return som;
}
