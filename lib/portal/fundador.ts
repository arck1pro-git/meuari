/**
 * A mensagem do fundador (pedidos de 17/12/2026): o video do Fabricio sobre a
 * retrospectiva, num botao flutuante no canto de baixo, a direita, do
 * /portal. Na chegada, um balao "Temos uma mensagem pra você" aparece ao lado
 * dele por 4 s; o toque abre o video num painel por cima da pagina. Ver
 * `MensagemDoFundador`.
 *
 * So na epoca da retrospectiva (17/12 a 17/01). O balao aparece ate a pessoa
 * abrir o video. Quem lembra disso é um cookie com o ano: o servidor ja manda
 * a pagina sem o balao para quem abriu. Nao é dado sensivel, entao o cookie é
 * legivel pelo navegador — é ele quem o escreve, no toque do botao.
 *
 * O Safari (e o app instalado no iPhone) corta para 7 dias todo cookie escrito
 * por script, seja qual for o `max-age`. Por isso o aparelho tambem guarda no
 * `localStorage`, e a peça regrava o cookie quando o servidor manda o balao a
 * quem ja tinha aberto o video. Ver `MensagemDoFundador`.
 *
 * Sem `server-only`: a tela tambem importa o nome do cookie.
 */

export const COOKIE_DO_FUNDADOR = "amaan-fundador";

/**
 * O video mora no Storage, na pasta `videos` (pedido de 17/12/2026: 15 MB nao
 * entram no git), um por ano: `retrospectiva/<ano>/mensagem-do-fundador.mp4`.
 * Ja comprimido para a web: 720 x 1280, H.264 e AAC com faststart, e a legenda
 * gravada na imagem. Quem transforma o caminho em endereco é o servidor
 * (`comVideoDoFundador`, em `fundador-video.ts`): no Neon a URL sai assinada,
 * no Supabase a pasta é publica.
 *
 * Ano sem arquivo no Storage fica sem mensagem: o video novo sobe antes de
 * 17/12, junto da atualizacao dos catalogos da retrospectiva.
 */
export function caminhoDoVideoDoFundador(ano: number): string {
  return `retrospectiva/${ano}/mensagem-do-fundador.mp4`;
}

/** A capa e o rosto ficam em `public/retrospectiva/`: sao pequenos (53 KB e
    4 KB) e a capa aparece antes de o video carregar. O rosto, 128 x 128, é
    um recorte da capa: é ele o botao flutuante. */
export const CAPA_DO_FUNDADOR = "/retrospectiva/mensagem-do-fundador.jpg";
export const ROSTO_DO_FUNDADOR = "/retrospectiva/fundador-rosto.jpg";

/** Quanto tempo o balao fica ao lado do botao (pedido de 17/12/2026: "que sai
    em 4s"). */
export const MILISSEGUNDOS_DO_BALAO = 4000;

/** Quantos dias o cookie lembra que a pessoa ja abriu o video: a epoca
    inteira, com folga. No ano seguinte o valor é outro e o balao volta. */
export const DIAS_DO_COOKIE_DO_FUNDADOR = 90;

/** O que a pagina manda para a peça: o ano da mensagem, se o balao avisa que
    ela existe e o endereco do video no Storage. */
export interface EstadoDoFundador {
  ano: number;
  avisar: boolean;
  video: string;
}

/** A epoca e o cookie decididos, antes de o servidor achar o video. */
export type JanelaDoFundador = Omit<EstadoDoFundador, "video">;

/**
 * A mensagem do dia, ou `null` fora da epoca.
 *
 * `janela` é o `anoDaRetrospectiva` do dia: o ano entre 17/12 e 17/01, e
 * `null` fora disso. É só a janela, e nao o `pedidoDeRetrospectiva`: aquele
 * tambem responde ao `?retrospectiva` fora da epoca (rever em marco a de
 * dezembro), e o video nao deve voltar por um link desses.
 *
 * Dentro da janela o botao sempre existe. O balao avisa (`avisar`) enquanto o
 * cookie nao tiver o ano. O `?fundador` do endereco abre o video na chegada
 * (ver `MensagemDoFundador`), e por isso nao passa por aqui.
 */
export function estadoDoFundador(
  janela: number | null,
  cookie: string | undefined,
): JanelaDoFundador | null {
  if (janela === null) return null;
  return { ano: janela, avisar: cookie !== String(janela) };
}
