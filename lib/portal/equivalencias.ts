/**
 * O que o rendimento do ano compraria: a viagem e a garagem da retrospectiva.
 * Pedido de 16/12/2026: "um carro, uma moto, uma viagem para algum lugar, use
 * dados e estimativas reais para bolar isso pra cada investidor".
 *
 * Os precos sao de dezembro de 2026 (`REFERENCIA_DOS_PRECOS`):
 * - **veiculos**: o preco 0 km de tabela, ou o promocional do mes, nas
 *   montadoras e concessionarias, conferido com a FIPE quando havia;
 * - **viagens**: uma viagem para duas pessoas saindo de Sao Paulo, calculada
 *   item a item (`ITENS_DA_VIAGEM`, `custoDaViagem`): todos os voos dos dois,
 *   a estadia (a diaria do hotel do padrao da viagem), a alimentacao e os
 *   passeios de cada dia. Sem compras. Cada valor é o custo medio de ficar la,
 *   o meio da faixa que guias e agencias dao, e nao o mais caro. A tela mostra
 *   os dias e os quatro itens, mas nao os valores.
 *
 * Atualize os dois catalogos todo ano, antes de 17/12, e a referencia junto.
 * Nada aqui é oferta nem cotacao, e os precos nao aparecem na tela: só
 * escolhem o que ela mostra.
 *
 * A escolha é por pessoa, pelo `total` que o dinheiro dela rendeu no ano:
 * - a viagem é a mais cara do catalogo que cabe no rendimento
 *   (`viagemDoRendimento`). O catalogo é uma escada de pacotes prontos, sem
 *   salto grande entre um degrau e o outro, para cada um cair perto do que o
 *   dinheiro paga (pedidos de 17/12/2026: "pelo menos 7 dias nele e para 2
 *   pessoas", "na vdd pelo menos 10 dias se for possivel", e depois "tem gente
 *   com grana pra 1 mes na europa" e "os outros tambem podem ir pra muito mais
 *   lugares"). Sempre fora do Brasil (no mesmo dia: "tira destinos no
 *   brasil, sempre destinos no exterior"): 7 dias na America do Sul ou no
 *   Caribe a partir de uns R$ 14 mil, 10 dias a partir de uns R$ 18 mil, e de
 *   15 a 30 dias, por um pais ou por varios, a partir de uns R$ 65 mil. Entre
 *   dois pacotes de preco quase igual, ficou um;
 * - a garagem é o veiculo mais caro que cabe nele (`veiculoDoRendimento`).
 * Abaixo do destino ou do veiculo mais barato, a tela sai do roteiro.
 *
 * Puro: a retrospectiva escolhe no cliente.
 */

export const REFERENCIA_DOS_PRECOS = "dezembro de 2026";

/**
 * O que entra na conta da viagem, na ordem da tela. A tela lista estes nomes,
 * e `custoDaViagem` soma estas chaves: o que aparece é o que foi somado.
 */
export const ITENS_DA_VIAGEM = [
  { chave: "passagem", nome: "Passagem" },
  { chave: "estadia", nome: "Estadia" },
  { chave: "alimentacao", nome: "Alimentação" },
  { chave: "passeios", nome: "Passeios" },
] as const;

/** Em reais, sempre para as duas pessoas. */
export type CustosDaViagem = {
  /** Ida e volta, em classe economica: o total dos dois. */
  passagem: number;
  /**
   * A diaria do hotel, em quarto duplo: uma por dia. No safari e no cruzeiro
   * da Antartida, o pacote do dia (o lodge ou a cabine, com as refeicoes). Num
   * pacote que junta os dois jeitos (os sete continentes),
   * cada item é a media dos dias.
   */
  estadia: number;
  /** Por dia. */
  alimentacao: number;
  /** Por dia: ingressos, passeios e o transporte de la. */
  passeios: number;
};

/** Uma cidade no globo. */
export type Lugar = { nome: string; lon: number; lat: number };

export type Destino = {
  chave: string;
  /** Como a viagem entra depois dos dias: "em Paris", "pela Europa". */
  em: string;
  /** Quantos dias de viagem. */
  dias: number;
  custos: CustosDaViagem;
  /**
   * Por onde o aviao passa, em ordem, saindo de Sao Paulo: uma cidade, ou o
   * roteiro de uma viagem por varios paises (a volta ao mundo termina em Sao
   * Paulo). O globo desenha cada perna.
   */
  paradas: readonly Lugar[];
};

/** A viagem inteira, para as duas pessoas: a passagem e cada dia la. */
export function custoDaViagem(destino: Destino): number {
  const { passagem, estadia, alimentacao, passeios } = destino.custos;
  return passagem + (estadia + alimentacao + passeios) * destino.dias;
}

/** De onde a viagem sai: Guarulhos, por onde passa quase todo voo para fora. */
export const ORIGEM = { nome: "São Paulo", lon: -46.47, lat: -23.43 } as const;

/*
 * Pesquisado em 17/12/2026, para duas pessoas saindo de Sao Paulo, em classe
 * economica (salvo onde o pacote diz executiva) e temporada media, sem
 * promocao e sem o pico de Natal e reveillon, com o cambio de 14/12/2026
 * (US$ 1 = R$ 5,75; EUR 1 = R$ 6,20). Fontes: medias de 12 meses do Kayak, do
 * Mundi e do Momondo para as passagens; os "quanto custa" da Nomad, do Grupo
 * Dicas, do Melhores Destinos e do Viaje na Viagem, e as medias do Kayak, do
 * Booking e da Expedia para hotel, comida e passeios; operadoras de safari
 * (Go2Africa) e de cruzeiro polar (Quark, Oceanwide) e a AirTreks, para a
 * volta ao mundo. Ficam de fora seguro e compras. Notas:
 * - Maldivas: resort 4 estrelas, com a lancha do aeroporto;
 * - Dubai: 7 dias, e nao 10 (pedido de 17/12/2026: "o 10 dias em dubai ta
 *   meio duvidoso, bota 7 dias");
 * - Grecia: 14 dias, e nao 10 (pedido de 17/12/2026: "achei pouco 10 dias na
 *   grecia... uns 14"), por Atenas, Naxos e Santorini, com os ferries; Naxos,
 *   mais barata que Santorini, puxa a media do dia para baixo. Italia: Roma,
 *   Florenca e a Costa Amalfitana, com os trens e o barco a Capri;
 * - Europa: chega por Lisboa e volta de Roma, com o voo a Paris, o TGV e o
 *   Swiss Travel Pass; a de 22 dias é o mesmo roteiro, mais curto; a de
 *   executiva tem hoteis 5 estrelas e termina em Santorini;
 * - safari: lodges medios no Serengeti, Tarangire e Ngorongoro, com os game
 *   drives, as taxas do parque e o balao;
 * - Antartida: o cruzeiro de expedicao de 10 dias saindo de Ushuaia, em
 *   cabine media, com as refeicoes e os desembarques;
 * - China (pedido de 17/12/2026: "bota ele pra conhecer a china... por esse
 *   tempo ou mais", para quem rendeu uns R$ 108 mil): 18 dias por Pequim,
 *   Xi'an e Xangai, de classe executiva (uns US$ 5,5 mil por pessoa), em
 *   hoteis 5 estrelas e com o trem-bala. Na economica, 20 dias sairiam por uns
 *   R$ 47 mil, e o safari ganharia dela;
 * - volta ao mundo: o bilhete de volta ao mundo; a de executiva tem hoteis 5
 *   estrelas;
 * - sete continentes (pedido de 17/12/2026: "bota ele passando por todos os 7
 *   continentes"): o cruzeiro de 10 dias da Antartida, saindo de Ushuaia, e 16
 *   dias por Cidade do Cabo, Paris, Toquio, Sydney e Nova York, em classe
 *   economica, com o bilhete de volta ao mundo de seis continentes (uns
 *   US$ 6 mil por pessoa) e o voo a Ushuaia.
 * O globo desenha cada parada; num pais só (Grecia, Italia), uma parada, porque
 * no globo inteiro as cidades se encostam. Em ordem do total, de R$ 13,9 mil
 * (7 dias em Buenos Aires) a R$ 348 mil (a volta ao mundo de executiva).
 */
export const DESTINOS: readonly Destino[] = [
  {
    chave: "buenos-aires-7",
    em: "em Buenos Aires",
    dias: 7,
    custos: { passagem: 3_400, estadia: 550, alimentacao: 600, passeios: 350 },
    paradas: [{ nome: "Buenos Aires", lon: -58.38, lat: -34.6 }],
  },
  {
    chave: "santiago-7",
    em: "em Santiago do Chile",
    dias: 7,
    custos: { passagem: 3_700, estadia: 660, alimentacao: 460, passeios: 420 },
    paradas: [{ nome: "Santiago", lon: -70.67, lat: -33.45 }],
  },
  {
    chave: "cartagena-7",
    em: "em Cartagena",
    dias: 7,
    custos: { passagem: 5_600, estadia: 600, alimentacao: 300, passeios: 380 },
    paradas: [{ nome: "Cartagena", lon: -75.51, lat: 10.39 }],
  },
  {
    chave: "punta-del-este-7",
    em: "em Montevidéu e Punta del Este",
    dias: 7,
    custos: { passagem: 3_700, estadia: 690, alimentacao: 480, passeios: 420 },
    paradas: [{ nome: "Punta del Este", lon: -54.95, lat: -34.96 }],
  },
  {
    chave: "bariloche-7",
    em: "em Bariloche",
    dias: 7,
    custos: { passagem: 6_600, estadia: 650, alimentacao: 400, passeios: 400 },
    paradas: [{ nome: "Bariloche", lon: -71.31, lat: -41.13 }],
  },
  {
    chave: "buenos-aires",
    em: "em Buenos Aires",
    dias: 10,
    custos: { passagem: 3_400, estadia: 550, alimentacao: 600, passeios: 350 },
    paradas: [{ nome: "Buenos Aires", lon: -58.38, lat: -34.6 }],
  },
  {
    chave: "cartagena",
    em: "em Cartagena",
    dias: 10,
    custos: { passagem: 5_600, estadia: 600, alimentacao: 300, passeios: 380 },
    paradas: [{ nome: "Cartagena", lon: -75.51, lat: 10.39 }],
  },
  {
    chave: "santiago",
    em: "em Santiago do Chile",
    dias: 10,
    custos: { passagem: 3_700, estadia: 660, alimentacao: 460, passeios: 420 },
    paradas: [{ nome: "Santiago", lon: -70.67, lat: -33.45 }],
  },
  {
    chave: "punta-del-este",
    em: "em Montevidéu e Punta del Este",
    dias: 10,
    custos: { passagem: 3_700, estadia: 690, alimentacao: 480, passeios: 420 },
    paradas: [{ nome: "Punta del Este", lon: -54.95, lat: -34.96 }],
  },
  {
    chave: "bariloche",
    em: "em Bariloche",
    dias: 10,
    custos: { passagem: 6_600, estadia: 650, alimentacao: 400, passeios: 400 },
    paradas: [{ nome: "Bariloche", lon: -71.31, lat: -41.13 }],
  },
  {
    chave: "cancun",
    em: "em Cancún",
    dias: 10,
    custos: { passagem: 5_400, estadia: 900, alimentacao: 550, passeios: 650 },
    paradas: [{ nome: "Cancún", lon: -86.85, lat: 21.16 }],
  },
  {
    chave: "dubai",
    em: "em Dubai",
    dias: 7,
    custos: { passagem: 13_000, estadia: 750, alimentacao: 800, passeios: 550 },
    paradas: [{ nome: "Dubai", lon: 55.27, lat: 25.2 }],
  },
  {
    chave: "lisboa",
    em: "em Lisboa",
    dias: 10,
    custos: { passagem: 10_000, estadia: 850, alimentacao: 600, passeios: 330 },
    paradas: [{ nome: "Lisboa", lon: -9.14, lat: 38.72 }],
  },
  {
    chave: "toquio",
    em: "em Tóquio",
    dias: 10,
    custos: { passagem: 15_000, estadia: 800, alimentacao: 450, passeios: 280 },
    paradas: [{ nome: "Tóquio", lon: 139.69, lat: 35.69 }],
  },
  {
    chave: "paris",
    em: "em Paris",
    dias: 10,
    custos: { passagem: 10_000, estadia: 1_000, alimentacao: 800, passeios: 360 },
    paradas: [{ nome: "Paris", lon: 2.35, lat: 48.86 }],
  },
  {
    chave: "nova-york",
    em: "em Nova York",
    dias: 10,
    custos: { passagem: 8_400, estadia: 1_600, alimentacao: 1_000, passeios: 650 },
    paradas: [{ nome: "Nova York", lon: -74.01, lat: 40.71 }],
  },
  {
    chave: "grecia",
    em: "na Grécia",
    dias: 14,
    custos: { passagem: 11_000, estadia: 1_500, alimentacao: 800, passeios: 700 },
    paradas: [{ nome: "Grécia", lon: 25.43, lat: 36.39 }],
  },
  {
    chave: "maldivas",
    em: "nas Maldivas",
    dias: 10,
    custos: { passagem: 18_000, estadia: 2_300, alimentacao: 1_500, passeios: 770 },
    paradas: [{ nome: "Maldivas", lon: 73.5, lat: 4.17 }],
  },
  {
    chave: "asia",
    em: "pela Ásia",
    dias: 20,
    custos: { passagem: 19_600, estadia: 1_130, alimentacao: 630, passeios: 600 },
    paradas: [
      { nome: "Tóquio", lon: 139.69, lat: 35.69 },
      { nome: "Quioto", lon: 135.77, lat: 35.01 },
      { nome: "Bangkok", lon: 100.5, lat: 13.76 },
      { nome: "Phuket", lon: 98.39, lat: 7.88 },
    ],
  },
  {
    chave: "italia",
    em: "pela Itália",
    dias: 15,
    custos: { passagem: 10_000, estadia: 2_000, alimentacao: 1_100, passeios: 900 },
    paradas: [{ nome: "Itália", lon: 12.5, lat: 41.9 }],
  },
  {
    chave: "europa-22",
    em: "pela Europa",
    dias: 22,
    custos: { passagem: 11_000, estadia: 1_400, alimentacao: 870, passeios: 760 },
    paradas: [
      { nome: "Lisboa", lon: -9.14, lat: 38.72 },
      { nome: "Paris", lon: 2.35, lat: 48.86 },
      { nome: "Suíça", lon: 7.86, lat: 46.69 },
      { nome: "Roma", lon: 12.5, lat: 41.9 },
    ],
  },
  {
    chave: "australia",
    em: "pela Austrália e Nova Zelândia",
    dias: 21,
    custos: { passagem: 25_300, estadia: 1_040, alimentacao: 670, passeios: 860 },
    paradas: [
      { nome: "Sydney", lon: 151.21, lat: -33.87 },
      { nome: "Cairns", lon: 145.77, lat: -16.92 },
      { nome: "Queenstown", lon: 168.66, lat: -45.03 },
      { nome: "Auckland", lon: 174.76, lat: -36.85 },
    ],
  },
  {
    chave: "estados-unidos",
    em: "de costa a costa nos EUA",
    dias: 20,
    custos: { passagem: 17_000, estadia: 1_830, alimentacao: 860, passeios: 960 },
    paradas: [
      { nome: "Nova York", lon: -74.01, lat: 40.71 },
      { nome: "Las Vegas", lon: -115.14, lat: 36.17 },
      { nome: "São Francisco", lon: -122.42, lat: 37.77 },
      { nome: "Los Angeles", lon: -118.24, lat: 34.05 },
    ],
  },
  {
    chave: "europa",
    em: "pela Europa",
    dias: 30,
    custos: { passagem: 11_000, estadia: 1_400, alimentacao: 870, passeios: 760 },
    paradas: [
      { nome: "Lisboa", lon: -9.14, lat: 38.72 },
      { nome: "Paris", lon: 2.35, lat: 48.86 },
      { nome: "Suíça", lon: 7.86, lat: 46.69 },
      { nome: "Roma", lon: 12.5, lat: 41.9 },
    ],
  },
  {
    chave: "safari",
    em: "de safári na Tanzânia",
    dias: 10,
    custos: { passagem: 18_000, estadia: 7_480, alimentacao: 170, passeios: 1_120 },
    paradas: [{ nome: "Serengeti", lon: 34.83, lat: -2.33 }],
  },
  {
    chave: "china",
    em: "pela China, de classe executiva",
    dias: 18,
    custos: { passagem: 63_000, estadia: 1_150, alimentacao: 600, passeios: 700 },
    paradas: [{ nome: "China", lon: 116.4, lat: 39.9 }],
  },
  {
    chave: "volta-ao-mundo",
    em: "numa volta ao mundo",
    dias: 30,
    custos: { passagem: 40_300, estadia: 1_720, alimentacao: 810, passeios: 720 },
    paradas: [
      { nome: "Paris", lon: 2.35, lat: 48.86 },
      { nome: "Dubai", lon: 55.27, lat: 25.2 },
      { nome: "Tóquio", lon: 139.69, lat: 35.69 },
      { nome: "Nova York", lon: -74.01, lat: 40.71 },
      ORIGEM,
    ],
  },
  {
    chave: "antartida",
    em: "na Antártida",
    dias: 10,
    custos: { passagem: 6_400, estadia: 16_680, alimentacao: 150, passeios: 300 },
    paradas: [{ nome: "Ushuaia", lon: -68.3, lat: -54.8 }, { nome: "Antártida", lon: -62.87, lat: -64.85 }],
  },
  {
    chave: "europa-executiva",
    em: "pela Europa, de classe executiva",
    dias: 30,
    custos: { passagem: 45_400, estadia: 4_290, alimentacao: 1_500, passeios: 1_300 },
    paradas: [
      { nome: "Lisboa", lon: -9.14, lat: 38.72 },
      { nome: "Paris", lon: 2.35, lat: 48.86 },
      { nome: "Suíça", lon: 7.86, lat: 46.69 },
      { nome: "Roma", lon: 12.5, lat: 41.9 },
      { nome: "Santorini", lon: 25.43, lat: 36.39 },
    ],
  },
  {
    chave: "sete-continentes",
    em: "numa volta ao mundo pelos sete continentes",
    dias: 26,
    custos: { passagem: 75_400, estadia: 7_470, alimentacao: 560, passeios: 560 },
    paradas: [
      { nome: "Ushuaia", lon: -68.3, lat: -54.8 },
      { nome: "Antártida", lon: -62.87, lat: -64.85 },
      { nome: "Cidade do Cabo", lon: 18.42, lat: -33.92 },
      { nome: "Paris", lon: 2.35, lat: 48.86 },
      { nome: "Tóquio", lon: 139.69, lat: 35.69 },
      { nome: "Sydney", lon: 151.21, lat: -33.87 },
      { nome: "Nova York", lon: -74.01, lat: 40.71 },
      ORIGEM,
    ],
  },
  {
    chave: "volta-ao-mundo-executiva",
    em: "numa volta ao mundo, de classe executiva",
    dias: 30,
    custos: { passagem: 149_500, estadia: 3_830, alimentacao: 1_500, passeios: 1_300 },
    paradas: [
      { nome: "Paris", lon: 2.35, lat: 48.86 },
      { nome: "Dubai", lon: 55.27, lat: 25.2 },
      { nome: "Tóquio", lon: 139.69, lat: 35.69 },
      { nome: "Nova York", lon: -74.01, lat: 40.71 },
      ORIGEM,
    ],
  },
];

export type Viagem = {
  destino: Destino;
  /** A distancia voada, de Sao Paulo pelas paradas, em km (sem a volta). */
  km: number;
};

/** Os km do roteiro: de Sao Paulo a cada parada, em ordem. */
export function kmDoRoteiro(paradas: readonly Lugar[]): number {
  let km = 0;
  let de: { lon: number; lat: number } = ORIGEM;
  for (const parada of paradas) {
    km += distanciaKm(de, parada);
    de = parada;
  }
  return km;
}

/** A viagem que o rendimento pagaria: o destino mais caro que cabe nele. */
export function viagemDoRendimento(total: number): Viagem | null {
  let melhor: Destino | null = null;
  let custoDoMelhor = 0;
  for (const destino of DESTINOS) {
    const custo = custoDaViagem(destino);
    if (custo <= total && custo > custoDoMelhor) {
      melhor = destino;
      custoDoMelhor = custo;
    }
  }
  if (!melhor) return null;
  return { destino: melhor, km: Math.round(kmDoRoteiro(melhor.paradas)) };
}

/** A distancia entre dois pontos pela superficie da Terra (haversine), em km. */
export function distanciaKm(
  a: { lon: number; lat: number },
  b: { lon: number; lat: number },
): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** A silhueta que a garagem desenha (`retrospectiva-veiculos.tsx`). */
export type DesenhoDoVeiculo = "cub" | "rua" | "trail" | "hatch" | "seda" | "suv" | "esportivo";

export type Veiculo = {
  chave: string;
  tipo: "carro" | "moto";
  desenho: DesenhoDoVeiculo;
  nome: string;
  /** O artigo do nome: "um" Corolla, "uma" Biz. */
  artigo: "um" | "uma";
  /** Em reais, 0 km. */
  preco: number;
};

/*
 * Os precos 0 km de dezembro de 2026: o publico sugerido da montadora (o
 * configurador da Porsche em 17/12/2026; a imprensa especializada, Motorshow,
 * Vrum, AutoPapo, Autoo, Autodata e Webmotors, para os outros), conferidos com a
 * FIPE quando havia. Pedido de 17/12/2026 ("tem gente ai que tem dinheiro pra
 * fazer muito mais coisa"): a escada vai da Biz ao 911 GTS, sem salto grande
 * entre um degrau e o outro, para cada rendimento cair perto do que pagaria.
 */
export const VEICULOS: readonly Veiculo[] = [
  { chave: "biz", tipo: "moto", desenho: "cub", nome: "Honda Biz 125", artigo: "uma", preco: 13_240 },
  { chave: "cg", tipo: "moto", desenho: "rua", nome: "Honda CG 160 Start", artigo: "uma", preco: 18_990 },
  { chave: "fazer", tipo: "moto", desenho: "rua", nome: "Yamaha Fazer FZ25", artigo: "uma", preco: 25_190 },
  { chave: "sahara", tipo: "moto", desenho: "trail", nome: "Honda XRE 300 Sahara", artigo: "uma", preco: 36_990 },
  { chave: "kwid", tipo: "carro", desenho: "hatch", nome: "Renault Kwid", artigo: "um", preco: 69_990 },
  { chave: "polo", tipo: "carro", desenho: "hatch", nome: "Volkswagen Polo", artigo: "um", preco: 97_990 },
  { chave: "gs", tipo: "moto", desenho: "trail", nome: "BMW R 1300 GS", artigo: "uma", preco: 107_990 },
  { chave: "dolphin-mini", tipo: "carro", desenho: "hatch", nome: "BYD Dolphin Mini", artigo: "um", preco: 119_990 },
  { chave: "dolphin", tipo: "carro", desenho: "hatch", nome: "BYD Dolphin", artigo: "um", preco: 149_990 },
  { chave: "compass", tipo: "carro", desenho: "suv", nome: "Jeep Compass", artigo: "um", preco: 174_990 },
  { chave: "corolla", tipo: "carro", desenho: "seda", nome: "Toyota Corolla Altis Hybrid", artigo: "um", preco: 199_990 },
  { chave: "ex30", tipo: "carro", desenho: "suv", nome: "Volvo EX30", artigo: "um", preco: 249_950 },
  { chave: "seal", tipo: "carro", desenho: "seda", nome: "BYD Seal", artigo: "um", preco: 299_990 },
  { chave: "320i", tipo: "carro", desenho: "seda", nome: "BMW 320i M Sport", artigo: "um", preco: 390_950 },
  { chave: "xc60", tipo: "carro", desenho: "suv", nome: "Volvo XC60 híbrido", artigo: "um", preco: 469_950 },
  { chave: "macan", tipo: "carro", desenho: "suv", nome: "Porsche Macan elétrico", artigo: "um", preco: 690_000 },
  { chave: "defender", tipo: "carro", desenho: "suv", nome: "Land Rover Defender", artigo: "um", preco: 799_490 },
  { chave: "x5", tipo: "carro", desenho: "suv", nome: "BMW X5 híbrido", artigo: "um", preco: 861_150 },
  { chave: "911", tipo: "carro", desenho: "esportivo", nome: "Porsche 911 Carrera", artigo: "um", preco: 990_000 },
  { chave: "range-rover-sport", tipo: "carro", desenho: "suv", nome: "Range Rover Sport", artigo: "um", preco: 1_063_950 },
  { chave: "911-gts", tipo: "carro", desenho: "esportivo", nome: "Porsche 911 Carrera GTS", artigo: "um", preco: 1_270_000 },
];

/** O veiculo mais caro que o rendimento pagaria a vista, ou `null`. */
export function veiculoDoRendimento(total: number): Veiculo | null {
  let escolhido: Veiculo | null = null;
  for (const veiculo of VEICULOS) {
    if (veiculo.preco <= total && (!escolhido || veiculo.preco > escolhido.preco)) {
      escolhido = veiculo;
    }
  }
  return escolhido;
}
