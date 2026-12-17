import "server-only";
import { consultar } from "@/lib/db";
import { contextoDaRequisicao } from "@/lib/dispositivo";
import type { Sessao } from "@/lib/sessao";

/**
 * Registra uma pagina aberta no portal.
 *
 * Vale para este arquivo a mesma regra de `lib/auditoria.ts`: **nunca derruba a
 * navegacao**. Se a gravacao falhar, o erro vai para o log do servidor e a
 * pessoa continua usando o app sem perceber. Medicao de uso que quebra a tela
 * que ela mede é desligada na primeira sexta-feira ruim.
 *
 * O que ele nao cobre, e é honesto dizer de uma vez:
 *
 * - **O /admin nao entra.** O gancho vive na moldura do grupo `(app)`, e o
 *   painel tem moldura propria. É de proposito: quem administra passa o dia
 *   nestas telas, e misturar isso afogaria o uso do investidor — que é o que a
 *   medicao existe para enxergar.
 * - **Sem JavaScript nao ha registro.** O gancho é um efeito de cliente. Um
 *   navegador com script desligado usa o portal e nao aparece aqui.
 * - **Robo nao é filtrado na entrada, é marcado.** `dispositivo` recebe o que o
 *   UA disser e `robo` fica no `detalhe` da auditoria; como tudo aqui esta atras
 *   de sessao, robo de busca nao chega. O que chega é monitoramento proprio, e
 *   esse convem ver.
 */

/** Tamanho maximo do caminho guardado. Rota real do app nao chega perto. */
const ROTA_MAX = 120;

/**
 * O que se aceita como caminho.
 *
 * A rota vem do navegador, entao é entrada de fora e nao se confia nela. O
 * estrago possivel é pequeno — a pessoa poluiria a propria linha —, mas o
 * campo vai para uma tela que outra pessoa le, e texto arbitrario de um usuario
 * exibido para outro é exatamente o caminho que nao se deixa aberto.
 */
const ROTA_VALIDA = /^\/[a-zA-Z0-9\-_/]*$/;

function limparRota(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;

  // Query e ancora fora: `?i=<id>` repetiria aqui dado que ja tem coluna
  // propria, e parte dele é identificador de outra pessoa.
  const rota = bruto.split(/[?#]/)[0];

  if (rota.length > ROTA_MAX || !ROTA_VALIDA.test(rota)) return null;
  return rota;
}

/**
 * A aba, a partir do caminho: `/obras/8f3c…` é `obras`.
 *
 * O primeiro segmento e nao a rota inteira porque sao duas perguntas: "quantas
 * vezes abriram Obras" se responde com a secao, "qual obra" com a rota. As duas
 * ficam guardadas, e cada uma serve a sua.
 */
function secaoDa(rota: string): string {
  return rota.split("/")[1] || "portal";
}

/**
 * Grava a visita e devolve o id dela — ou `null` quando nao houve o que gravar.
 *
 * O id volta para o navegador porque é ele que, ao sair da pagina, diz quanto
 * tempo ficou. Ver `encerrarAcesso`.
 */
export async function registrarAcesso(
  sessao: Sessao,
  dados: { rota: unknown; largura?: unknown; standalone?: unknown },
): Promise<string | null> {
  // Cookie emitido antes do `sid` existir. Nao é erro: a sessao vale, só nao
  // tem como ser agrupada. Ver a nota no tipo `Sessao`.
  if (!sessao.sid) return null;

  const rota = limparRota(dados.rota);
  if (!rota) return null;

  try {
    const contexto = await contextoDaRequisicao();

    /*
     * Insere, **menos** quando a mesma sessao ja registrou a mesma rota nos
     * ultimos segundos — nesse caso devolve a linha que ja existe.
     *
     * Nao é zelo excessivo. Em desenvolvimento o StrictMode do React monta o
     * efeito duas vezes de proposito, e sem esta guarda toda navegacao viraria
     * duas linhas na tela do painel. Em producao ela cobre o mesmo caso por
     * outra porta: duplo toque no item do rodape, e a remontagem que o Next faz
     * ao recuperar o foco.
     *
     * Numa consulta só, e nao um `select` seguido de `insert`: sao duas idas ao
     * banco por pagina aberta, e esta é a operacao mais frequente do app.
     *
     * As duas metades leem o mesmo instantaneo, entao `recente` nunca enxerga a
     * linha que `nova` acabou de escrever — que é justamente o que se quer.
     */
    const [linha] = await consultar<{ id: string | null }>(
      `with recente as (
         select id from acessos
          where sessao_id = $1
            and rota = $2
            and criado_em > now() - interval '3 seconds'
          order by criado_em desc
          limit 1
       ), nova as (
         insert into acessos
           (sessao_id, usuario_id, usuario_nome, rota, secao,
            dispositivo, sistema, navegador, largura, standalone,
            ip, cidade, regiao, pais)
         select $1, $3, $4, $2, $5,
                $6, $7, $8, $9, $10,
                $11, $12, $13, $14
          where not exists (select 1 from recente)
         returning id
       )
       select coalesce((select id from nova), (select id from recente)) as id`,
      [
        sessao.sid,
        rota,
        sessao.id,
        sessao.nome,
        secaoDa(rota),
        contexto.dispositivo,
        contexto.sistema,
        contexto.navegador,
        inteiro(dados.largura, 10_000),
        typeof dados.standalone === "boolean" ? dados.standalone : null,
        contexto.ip,
        contexto.cidade,
        contexto.regiao,
        contexto.pais,
      ],
    );

    return linha?.id ?? null;
  } catch (erro) {
    console.error("[acessos] nao registrou:", erro);
    return null;
  }
}

/**
 * Anota quanto tempo aquela pagina ficou a frente.
 *
 * Chega num segundo envio, quando a pessoa troca de aba ou fecha o app, e por
 * isso **pode nunca chegar** — celular que dorme, processo encerrado pelo iOS,
 * conexao que cai. O painel nao depende dele: a duracao da sessao tem como piso
 * o intervalo entre a primeira e a ultima pagina, e este numero só refina.
 *
 * `greatest` porque o mesmo id pode ser reportado mais de uma vez (a pagina
 * esconde, volta e esconde de novo) e os envios podem chegar fora de ordem —
 * sem ele, um relato antigo encolheria um tempo maior ja gravado.
 *
 * O `sessao_id` entra na condicao para o id nao bastar sozinho: ele viaja pelo
 * navegador, e sem isso alguem poderia carimbar tempo na linha de outra pessoa.
 *
 * A `rolagem` (ate onde a pessoa desceu, de 0 a 1) vem no mesmo envio e vai
 * num `update` à parte, depois do tempo: se `db/eventos.sql` ainda nao tiver
 * sido aplicado, a coluna nao existe, e o erro dela nao pode levar o tempo
 * junto.
 */
export async function encerrarAcesso(
  sessao: Sessao,
  dados: { id: unknown; ms: unknown; rolagem?: unknown },
): Promise<void> {
  if (!sessao.sid) return;
  if (typeof dados.id !== "string" || !UUID.test(dados.id)) return;

  // Teto de 12 horas: é a duracao do cookie, entao nenhuma pagina pode ter
  // ficado aberta mais que isso dentro da mesma sessao. Acima disso é relogio
  // do aparelho mexendo, e um numero absurdo estragaria a media da tela.
  const ms = inteiro(dados.ms, 12 * 3600_000);
  if (ms === null) return;

  try {
    await consultar(
      `update acessos
          set visivel_ms = greatest(coalesce(visivel_ms, 0), $1)
        where id = $2 and sessao_id = $3`,
      [ms, dados.id, sessao.sid],
    );
  } catch (erro) {
    console.error("[acessos] nao encerrou:", erro);
    return;
  }

  const rolagem = fracao(dados.rolagem);
  if (rolagem === null) return;

  try {
    await consultar(
      `update acessos
          set rolagem = greatest(coalesce(rolagem, 0), $1)
        where id = $2 and sessao_id = $3`,
      [rolagem, dados.id, sessao.sid],
    );
  } catch (erro) {
    console.error("[acessos] nao anotou a rolagem:", resumoDoErro(erro));
  }
}

// -----------------------------------------------------------------------------
// O que se fez dentro da tela: toques e video
// -----------------------------------------------------------------------------

/** Quantos eventos cabem num envio. O cliente manda em lotes deste tamanho. */
export const EVENTOS_POR_ENVIO = 40;

/*
 * Os freios de volume, contados no proprio `insert` (ver `registrarEventos`).
 *
 * Por sessao, para o laco de `fetch` de quem tem o cookie; por pessoa e por
 * dia, para quem entra de novo e ganha `sid` novo. Uso de verdade fica longe
 * dos dois: uma visita longa tem dezenas de toques, nao centenas.
 */
const TETO_POR_SESSAO = 600;
const TETO_POR_DIA = 5000;

/** Os videos que o painel conhece pelo nome. Fora desta lista, "video". */
const VIDEOS = new Set(["mensagem-do-fundador"]);

/** O papel do elemento, quando o rotulo nao pode ou nao deve ser lido. */
const PAPEIS = new Set(["link", "botao", "campo", "aba", "documento"]);

/** A chave `data-metrica`: um slug curto, e nada mais. */
const CHAVE = /^[a-z0-9-]{1,40}$/;

/** Teto do rotulo guardado. */
const ROTULO_MAX = 80;

/**
 * Rotulo curto, sem moeda nem separador de numero, guarda os digitos: "6M",
 * "12M", "7 d" sao o nome do botao, e nao um valor. O mesmo `CURTO` do
 * navegador (`telemetria.tsx`).
 */
const CURTO = /^(?=.*\p{L})[\p{L}\p{Nd} ]{1,4}$/u;

/**
 * O rotulo lido da tela, saneado de novo aqui.
 *
 * O navegador ja limpa, mas o corpo da requisicao é de quem a manda, e o
 * texto vai para uma tela que o administrador le. Entao, no servidor:
 * normalizacao Unicode, fora todo caractere de controle e de formato (o que
 * leva junto os de direcao de texto e os de largura zero, que disfarcariam um
 * texto como outro), digitos trocados por "#" para nunca guardar um valor, e o
 * corte no tamanho.
 */
function limparRotulo(bruto: unknown, nome: string): string | null {
  if (typeof bruto !== "string") return null;
  const texto = bruto
    .normalize("NFC")
    // Quebra de linha e tabulacao viram espaco; o resto do grupo some.
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/\p{C}/gu, "")
    // Acento empilhado (texto "zalgo") nao deixa a linha do painel ilegivel.
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  // O nome sai antes do `CURTO`: um nome de ate quatro letras ("Ana") passaria
  // inteiro como rotulo curto.
  const semNome = tirarNome(texto, nome);
  const final = (CURTO.test(semNome) ? semNome : semNumeros(semNome))
    .slice(0, ROTULO_MAX)
    .trim();
  return final || null;
}

/**
 * O rotulo sem numero. Cada numero vira um "#" só, e nao um por digito, para
 * nao guardar o tamanho do valor ("R$ #.###,##" diz que passa de mil); "R$ #
 * mil" vira "R$ #" pelo mesmo motivo.
 */
function semNumeros(texto: string): string {
  return texto
    .replace(/\p{Nd}(?:[.,\s]?\p{Nd})*/gu, "#")
    .replace(/R\$\s*#(?:\s*(?:mil|mi|milh\p{L}*|bi|bilh\p{L}*)(?!\p{L}))?/giu, "R$ #");
}

/** Particulas de nome que tambem sao palavras comuns ("Parque das Flores"). */
const PARTICULAS = new Set(["das", "dos", "des", "del", "der", "den", "van", "von"]);

/**
 * O rotulo sem o nome de quem tocou. Algumas pecas o levam ("Conta de Fulano",
 * a saudacao): ele nao diz nada sobre o botao e separaria em linhas o que é o
 * mesmo toque.
 */
function tirarNome(texto: string, nome: string): string {
  let limpo = texto;
  for (const parte of nome.normalize("NFC").split(/\s+/)) {
    if (parte.length < 3 || PARTICULAS.has(parte.toLowerCase())) continue;
    const escapada = parte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    limpo = limpo.replace(
      new RegExp(`(?<!\\p{L})${escapada}(?!\\p{L})`, "giu"),
      "[nome]",
    );
  }
  return limpo.replace(/\[nome\](?:\s+\[nome\])+/g, "[nome]");
}

/** O codigo e a frase de um erro, sem o `detail` do pg. */
function resumoDoErro(erro: unknown): string {
  const e = erro as { code?: unknown; message?: unknown } | null;
  return [e?.code, e?.message].filter((x) => typeof x === "string").join(" ") || "erro";
}

/** Fracao entre 0 e 1, ou `null`. */
function fracao(bruto: unknown): number | null {
  if (typeof bruto !== "number" || !Number.isFinite(bruto)) return null;
  if (bruto < 0 || bruto > 1) return null;
  return Math.round(bruto * 10_000) / 10_000;
}

type LinhaDeEvento = {
  acesso: string;
  tipo: "toque" | "video";
  alvo: string | null;
  origem: "chave" | "texto" | "papel" | null;
  x: number | null;
  y: number | null;
  largura: number | null;
  altura: number | null;
  videoMs: number | null;
  duracaoMs: number | null;
  fim: boolean | null;
};

/** Um evento vindo do navegador, conferido campo a campo. `null` se nao serve. */
function lerEvento(bruto: unknown, nome: string): LinhaDeEvento | null {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const e = bruto as Record<string, unknown>;

  if (typeof e.tela !== "string" || !UUID.test(e.tela)) return null;

  if (e.tipo === "toque") {
    let alvo: string | null = null;
    let origem: LinhaDeEvento["origem"] = null;

    if (e.origem === "chave") {
      if (typeof e.alvo === "string" && CHAVE.test(e.alvo)) {
        alvo = e.alvo;
        origem = "chave";
      }
    } else if (e.origem === "papel") {
      if (typeof e.alvo === "string" && PAPEIS.has(e.alvo)) {
        alvo = e.alvo;
        origem = "papel";
      }
    } else if (e.origem === "texto") {
      alvo = limparRotulo(e.alvo, nome);
      origem = alvo ? "texto" : null;
    }

    // Posicao só inteira: as duas fracoes juntas, ou nenhuma. Toque pelo
    // teclado e toque em peca presa na tela chegam sem posicao.
    const x = fracao(e.x);
    const y = fracao(e.y);
    const comPosicao = x !== null && y !== null;

    return {
      acesso: e.tela,
      tipo: "toque",
      alvo,
      origem,
      x: comPosicao ? x : null,
      y: comPosicao ? y : null,
      largura: comPosicao ? inteiro(e.largura, 10_000) : null,
      altura: comPosicao ? inteiro(e.altura, 200_000) : null,
      videoMs: null,
      duracaoMs: null,
      fim: null,
    };
  }

  if (e.tipo === "video") {
    const nome =
      typeof e.alvo === "string" && VIDEOS.has(e.alvo) ? e.alvo : "video";
    // Duas horas: nenhum video do portal chega perto, e o tempo visto nunca
    // passa da duracao.
    const duracaoMs = inteiro(e.duracao, 2 * 3600_000);
    let videoMs = inteiro(e.ms, 2 * 3600_000);
    if (videoMs === null) return null;
    if (duracaoMs !== null) videoMs = Math.min(videoMs, duracaoMs);

    return {
      acesso: e.tela,
      tipo: "video",
      alvo: nome,
      origem: null,
      x: null,
      y: null,
      largura: null,
      altura: null,
      videoMs,
      duracaoMs,
      fim: e.fim === true,
    };
  }

  return null;
}

/**
 * Grava um lote de toques e de tempo de video. Nunca derruba nada, como o
 * resto deste arquivo.
 *
 * O que o `insert` confere, todo na mesma ida ao banco:
 *
 * - **A tela é desta sessao.** O `acesso_id` viaja pelo navegador; o `join`
 *   com `acessos` pela `sessao_id` do cookie descarta o evento que aponte para
 *   a tela de outra pessoa.
 * - **A sessao nao foi revogada.** `lerSessao` só confere o cookie; aqui a
 *   `versao` é comparada com a do banco dentro do proprio `insert`, sem custar
 *   uma consulta a mais.
 * - **O freio de volume**, por sessao nos ultimos dez minutos e por pessoa no
 *   dia. Acima dele o lote inteiro é ignorado.
 *
 * Video é uma linha por tela: o navegador manda o acumulado, e o
 * `on conflict` guarda o maior.
 */
export async function registrarEventos(
  sessao: Sessao,
  brutos: unknown[],
): Promise<void> {
  if (!sessao.sid || sessao.tipo !== "investidor") return;
  if (brutos.length === 0 || brutos.length > EVENTOS_POR_ENVIO) return;

  const linhas: LinhaDeEvento[] = [];
  // Um video por tela e por nome dentro do lote: dois relatos do mesmo par no
  // mesmo `insert` fariam o `on conflict` tocar a mesma linha duas vezes, o
  // que o Postgres recusa.
  const videos = new Map<string, LinhaDeEvento>();

  for (const bruto of brutos) {
    const linha = lerEvento(bruto, sessao.nome);
    if (!linha) continue;
    if (linha.tipo === "toque") {
      linhas.push(linha);
      continue;
    }
    const chave = `${linha.acesso}|${linha.alvo}`;
    const antes = videos.get(chave);
    if (!antes || (linha.videoMs ?? 0) >= (antes.videoMs ?? 0)) {
      videos.set(chave, { ...linha, fim: linha.fim || Boolean(antes?.fim) });
    }
  }
  linhas.push(...videos.values());
  if (linhas.length === 0) return;

  const coluna = <K extends keyof LinhaDeEvento>(k: K) =>
    linhas.map((l) => l[k]);

  try {
    await consultar(
      `insert into eventos
         (acesso_id, sessao_id, usuario_id, tipo, alvo, origem,
          x, y, largura, altura, video_ms, video_duracao_ms, video_fim)
       select a.id, $1, $2, e.tipo, e.alvo, e.origem,
              e.x, e.y, e.largura, e.altura, e.video_ms, e.duracao, e.fim
         from unnest($4::uuid[], $5::text[], $6::text[], $7::text[],
                     $8::real[], $9::real[], $10::int[], $11::int[],
                     $12::int[], $13::int[], $14::bool[])
              as e(acesso, tipo, alvo, origem, x, y, largura, altura,
                   video_ms, duracao, fim)
         join acessos a on a.id = e.acesso and a.sessao_id = $1
        where exists (select 1 from usuarios u
                       where u.id = $2 and u.sessao_versao = $3)
          and (select count(*) from eventos
                where sessao_id = $1
                  and criado_em > now() - interval '10 minutes') < ${TETO_POR_SESSAO}
          and (select count(*) from eventos
                where usuario_id = $2
                  and criado_em > now() - interval '1 day') < ${TETO_POR_DIA}
       on conflict (acesso_id, alvo) where tipo = 'video'
       do update set
         video_ms = greatest(eventos.video_ms, excluded.video_ms),
         video_duracao_ms = coalesce(excluded.video_duracao_ms,
                                     eventos.video_duracao_ms),
         video_fim = eventos.video_fim or excluded.video_fim,
         atualizado_em = now()`,
      [
        sessao.sid,
        sessao.id,
        sessao.versao,
        coluna("acesso"),
        coluna("tipo"),
        coluna("alvo"),
        coluna("origem"),
        coluna("x"),
        coluna("y"),
        coluna("largura"),
        coluna("altura"),
        coluna("videoMs"),
        coluna("duracaoMs"),
        coluna("fim"),
      ],
    );
  } catch (erro) {
    // Só o codigo e a frase: o `detail` do pg repete a linha recusada, com o
    // id da pessoa e o rotulo.
    console.error("[acessos] nao registrou eventos:", resumoDoErro(erro));
  }
}

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Numero inteiro entre zero e um teto, ou `null`. Tudo aqui vem de fora. */
function inteiro(bruto: unknown, teto: number): number | null {
  if (typeof bruto !== "number" || !Number.isFinite(bruto)) return null;
  const valor = Math.round(bruto);
  if (valor < 0 || valor > teto) return null;
  return valor;
}
