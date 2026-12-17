/**
 * O mapa-mundi da retrospectiva: a terra do globo de pontos da tela da viagem
 * (pedido de 16/12/2026, no formato do reel de referencia, que leva a pessoa
 * "ate Paris" num globo pontilhado).
 *
 * É uma mascara: o mundo em celulas de 2 graus, 180 colunas (longitude de -180
 * a 180) por 90 linhas (latitude de 90 a -90), um bit por celula, linha a
 * linha de cima para baixo, em base64.
 *
 * Saiu de contornos grosseiros dos continentes, desenhados a mao com algumas
 * dezenas de pontos de longitude e latitude cada (o mar Negro e o Caspio
 * entram como furos) e rasterizados uma vez. Serve a um globo de pontos de 2
 * a 3 graus, e só: nao use para nada que precise de costa de verdade. Sem
 * pacote de geografia, como o resto do projeto evita dependencia (CLAUDE.md
 * §1).
 *
 * Puro: o globo (`retrospectiva-globo.tsx`) importa no cliente.
 */

const MASCARA =
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAD///wAAAAAAAAAAAAAAAAAAAAAAAAAf///4AAAAAAAAAAAAAAAAAAAAAAAAAf///4AAAAAAAAAHAAAAAAAAAAB/+AAB///4AAAAAAAAf/wAAAAAAAAAD/8DwAP//wAAAAAAAD//+AAAAAABgAAAAA/gH//wAAAAAAB//////8AAAf///gADP4H//AAAP/AAD/////////AP//////h+H/gAAAf/9///////////A///////H8D+A+AA+f////////////Af/////4AMB8AAAD5////////////+Af/////wHgA4AAAP5///////////PwAD4H///gH8AAAAAP4/////////+AcAADgB///wH+AAAAGCx/////////4A4AAAAAf///n/AAAACCD/////////wAwAAAAAf///n/gAAAbv//////////+AgAAAAAP/////gAAADf//////////+AAAAAAAD/////AAAAB///////////8AAAAAAAD////8AAAAB///////////4AAAAAAAD////4AAAAB/f7fP//////wAAAAAAAD////gAAAAfwvwPP//////hAAAAAAAD////AAAAAfgT//n/////+CAAAAAAAD///+AAAAAfACf/n////+ECAAAAAAAB///8AAAAAOHAP/v/////mMAAAAAAAA///8AAAAAH+AA///////E8AAAAAAAAf//4AAAAAP/AA///////BgAAAAAAAAP//wAAAAAf/71///////gAAAAAAAAAD/AwAAAAAf//8/f/////gAAAAAAAAAF+AQAAAAB///+/n/////AAAAAAAAAAA+AAAAAAD///+f2H///+gAAAAAAAAAAeAAAAAAD////f/D///8gAAAAAAAAAAeEMAAAAH////v+B/j/AAAAAAAAAAAAPMBgAAAD////v+A/B+AAAAAAAAAAAAD8AAAAAD////n4AeB/AgAAAAAAAAAAAPAAAAAH////3gAcAfAgAAAAAAAAAAADAAAAAD////6AAcAXgAAAAAAAAAAAABDYAAAD////9wAMATAAAAAAAAAAAAAA7/AAAB/////gAIAQAIAAAAAAAAAAAAH/gAAA/////gACAIAYAAAAAAAAAAAAH/8AAAKH///AAAAsGAAAAAAAAAAAAAH/+AAAAB///AAAAcOAAAAAAAAAAAAAP/+AAAAB//8AAAAIeQAAAAAAAAAAAAP//AAAAB//4AAAAMewAAAAAAAAAAAAP//8AAAB//wAAAAGcg+AAAAAAAAAAAf///AAAA//wAAAACAAPgAAAAAAAAAAP///AAAA//wAAAABwAHwAAAAAAAAAAH///AAAAf/wAAAAAAACQAAAAAAAAAAH///AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAA//wgAAAAABxAAAAAAAAAAAB//8AAAA//xgAAAAAHxgAAAAAAAAAAA//8AAAA//jgAAAAAP7gAAAAAAAAAAAf/8AAAA//DgAAAAAf/gAAAAAAAAAAAf/8AAAAf/DAAAAAD//4AAAAAAAAAAAf/4AAAAf/DAAAAAH//8AAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAAf/AAAAAP8AAAAAAH//+AAAAAAAAAAA/+AAAAAH8AAAAAAH//+AAAAAAAAAAA/+AAAAAH4AAAAAAD//+AAAAAAAAAAA/8AAAAAHwAAAAAADwf8AAAAAAAAAAA/gAAAAAAAAAAAAAAAH4AAAAAAAAAAB/gAAAAAAAAAAAAAAAD4AEAAAAAAAAB+AAAAAAAAAAAAAAAAAAAGAAAAAAAAB+AAAAAAAAAAAAAAAAAAAMAAAAAAAAB8AAAAAAAAAAAAAAAAAAAYAAAAAAAAB4AAAAAAAAAAAAAAAAAAAwAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAAP/4AAAAAAAAA//////gAAAAAAAAAAf///AAAAAD///////////8A/8AAAAf////wAAD//////////////////////////8AA////////////////////////////gf//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////";

const PASSO = 2;
const COLUNAS = 360 / PASSO;
const LINHAS = 180 / PASSO;

let bits: Uint8Array | null = null;

function mascara(): Uint8Array {
  if (!bits) {
    const binario = atob(MASCARA);
    bits = Uint8Array.from(binario, (letra) => letra.charCodeAt(0));
  }
  return bits;
}

/** O ponto cai em terra? Longitude e latitude em graus. */
export function ehTerra(lon: number, lat: number): boolean {
  const coluna = Math.min(COLUNAS - 1, Math.max(0, Math.floor((lon + 180) / PASSO)));
  const linha = Math.min(LINHAS - 1, Math.max(0, Math.floor((90 - lat) / PASSO)));
  const indice = linha * COLUNAS + coluna;
  return (mascara()[indice >> 3] & (1 << (7 - (indice & 7)))) !== 0;
}

/**
 * Os pontos de terra de um globo, em `[lon, lat]`, a `passo` graus uns dos
 * outros. Em cada paralelo cabem menos pontos quanto mais perto do polo, para
 * a distancia entre eles ficar igual na esfera — senao os polos viravam uma
 * mancha.
 */
export function pontosDeTerra(passo = 2.5): [number, number][] {
  const pontos: [number, number][] = [];
  for (let lat = -84; lat <= 84; lat += passo) {
    const voltas = Math.max(1, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / passo));
    for (let i = 0; i < voltas; i++) {
      const lon = -180 + ((i + 0.5) * 360) / voltas;
      if (ehTerra(lon, lat)) pontos.push([lon, lat]);
    }
  }
  return pontos;
}
