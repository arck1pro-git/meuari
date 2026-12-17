/**
 * Grava a retrospectiva do ano de cada investidor em video: MP4 de
 * 1080 × 1920, 30 quadros por segundo, H.264, com o som em AAC.
 *
 *   node db/videos-retrospectiva.mjs --saida=C:/videos                  banco de dev
 *   node db/videos-retrospectiva.mjs --prod --saida=C:/videos           investidores de producao
 *
 *   node db/videos-retrospectiva.mjs --prod --saida=C:/videos --enviar  e sobe cada um ao Storage
 *
 * Opcoes: --ano=2026 (padrao: o ano da retrospectiva em curso), --servidor=
 * http://localhost:3000 (o `npm run dev` desta pasta), --so=<id>,<id> (so
 * essas pessoas), --limite=3 (as tres primeiras), --qualidade=4 (Mbit/s),
 * --velocidade=1 (quanto o video corre mais que a animacao do portal, que ja
 * esta no `RITMO` de `retrospectiva-tempo.ts`),
 * --chrome=<caminho do chrome-headless-shell>.
 *
 * Pedido de 17/12/2026: "crie um video para cada investidor com essa
 * animacao, com os valores atualizados de quanto o dinheiro dele rendeu em
 * 2026". O video é a propria retrospectiva do portal, tocada em modo de
 * gravacao (`gravacao` em `retrospectiva.tsx`) e filmada quadro a quadro.
 *
 * **Como grava.** Um Chrome sem janela (o `chrome-headless-shell` que a
 * HyperFrames e o Puppeteer ja baixam em `~/.cache`) abre
 * `/retrospectiva-video` no servidor de desenvolvimento, que so existe em
 * dev. O tempo da pagina é virtual (`Emulation.setVirtualTimePolicy`) e cada
 * quadro é pedido a mao (`HeadlessExperimental.beginFrame`): os timers, o
 * `requestAnimationFrame` e as animacoes de CSS andam exatamente o mesmo
 * tanto por quadro (1/30 s vezes a `--velocidade`), por mais que a captura
 * demore. Nada engasga nem pula, e o video sai igual a animacao do celular.
 *
 * **Como vira MP4, sem ffmpeg.** Cada quadro vai para uma segunda aba, que
 * codifica em H.264 com o WebCodecs do proprio Chrome. O MP4 é montado aqui,
 * caixa a caixa (`montarMp4`), com o indice na frente (`moov` antes do
 * `mdat`), para tocar enquanto baixa.
 *
 * **O som** (pedido de 17/12/2026: "pode por um somzinho na retrospectiva").
 * É o mesmo do portal (`retrospectiva-som.ts`): durante a gravacao a pagina
 * so anota cada deixa com a hora dela, no tempo virtual. No fim, a pagina
 * monta o som inteiro num `OfflineAudioContext`, a partir da hora do
 * primeiro quadro, e o codifica em AAC (WebCodecs). O MP4 leva as duas
 * trilhas, intercaladas um segundo por vez.
 *
 * **Os dados.** Os contratos de cada pessoa saem do banco do alvo (dev por
 * padrao, producao so com `--prod`, ver `db/env.mjs`), pela mesma consulta
 * de `getContratosDaRetrospectiva`, e chegam a pagina por um evento do
 * navegador — nunca pela URL e nunca pelo banco de dev. A conta é a do portal
 * (`montarRetrospectiva`), feita na pagina. Quem ainda espera o credito de
 * dezembro, ou nao tem o que lembrar, fica sem video, como no portal.
 *
 * **O servidor de dev precisa estar de pé**, e o gravador entra nele com o
 * investidor de teste do banco de dev (so para passar pelo proxy; a pagina
 * nao le banco). Em outra conta: GRAVADOR_EMAIL e GRAVADOR_SENHA no
 * `.env.development.local`.
 *
 * **A saida tem dado de investidor**: fica fora do repositorio, sempre. Cada
 * video é `<saida>/<ano>/<nome> (<comeco do id>).mp4`, e
 * `<saida>/<ano>/indice.csv` lista todos, com o id inteiro.
 *
 * **`--enviar`** sobe cada video ao Storage do alvo, o mesmo que o portal le
 * (o Neon com `NEON_STORAGE_*`, senao o Supabase), em
 * `retrospectivas/<ano>/<id>.mp4`:
 * a pasta dos videos da retrospectiva (`BUCKETS.retrospectivas`), privada, onde a rota `/portal/retrospectiva/video`
 * procura (`lib/portal/video-da-retrospectiva.ts`). Com o video la, a tela
 * final da retrospectiva daquela pessoa mostra "Baixar vídeo". Gravar de novo
 * substitui o arquivo.
 */
import pg from "pg";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { alvo, anunciar, banco, variaveis } from "./env.mjs";
import { presignar } from "../lib/s3.ts";

/* -------------------------------------------------------------- opcoes -- */

const opcoes = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--") && a.includes("="))
    .map((a) => {
      const [k, ...v] = a.slice(2).split("=");
      return [k, v.join("=")];
    }),
);

const RAIZ = resolve(fileURLToPath(new URL("../", import.meta.url)));

/** Em janeiro a retrospectiva ainda é a do ano que fechou. */
function anoPadrao() {
  const agora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  return agora.getMonth() === 0 ? agora.getFullYear() - 1 : agora.getFullYear();
}

const ANO = Number(opcoes.ano ?? anoPadrao());
const SERVIDOR = (opcoes.servidor ?? "http://localhost:3000").replace(/\/$/, "");
/*
 * So o servidor desta maquina: com `--prod`, os contratos reais vao para a
 * pagina que ele serve. Outro endereco nao é o `npm run dev` daqui.
 */
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(SERVIDOR).hostname)) {
  console.error(`--servidor precisa ser o npm run dev desta maquina (localhost), e nao ${SERVIDOR}.`);
  process.exit(1);
}
const SO = opcoes.so ? new Set(opcoes.so.split(",").map((s) => s.trim())) : null;
const LIMITE = opcoes.limite ? Number(opcoes.limite) : Infinity;
const BITRATE = Math.round(Number(opcoes.qualidade ?? 4) * 1_000_000);
const ENVIAR = process.argv.includes("--enviar");
/** So diz o que o video de cada pessoa mostraria (`escolhas.csv`), sem gravar. */
const LISTAR = process.argv.includes("--listar");
if (LISTAR && ENVIAR) {
  console.error("--listar nao grava video: nao ha o que --enviar.");
  process.exit(1);
}

/** O quadro do celular em CSS (9:16) e a escala que o leva a 1080 × 1920. */
const LARGURA = 432;
const ALTURA = 768;
const ESCALA = 2.5;
const QPS = 30;
/**
 * Quanto o relogio da pagina anda a cada quadro: 1/30 s vezes a velocidade.
 * Tudo acelera junto (timers, `requestAnimationFrame` e CSS), e o video sai
 * mais curto, com os mesmos 30 quadros por segundo. O pedido de 17/12/2026
 * ("da uma leve acelerada em todos os videos") foi atendido aqui, com 1,15, e
 * logo depois passou para a propria animacao ("quando o cara acessar pode
 * deixar mais rapida tambem"), que corre no `RITMO` (1,3: "bota 1,3"). Por
 * isso o padrao é 1:
 * o video sai no ritmo do portal.
 */
const VELOCIDADE = Number(opcoes.velocidade ?? 1);
if (!(VELOCIDADE >= 0.5 && VELOCIDADE <= 2)) {
  console.error(`Velocidade invalida: ${opcoes.velocidade} (de 0.5 a 2).`);
  process.exit(1);
}
const PASSO = (1000 / QPS) * VELOCIDADE;
/** O limite de seguranca: nenhuma retrospectiva chega perto disso. */
const MAXIMO = 3 * 60 * 1000;

if (!opcoes.saida) {
  console.error("Diga onde gravar: --saida=<pasta fora do repositorio>.");
  process.exit(1);
}
const SAIDA = resolve(opcoes.saida, String(ANO));
// `relative` compara sem caixa no Windows: `c:/users/...` tambem é o repositorio.
const dentro = relative(RAIZ, SAIDA);
if (dentro !== ".." && !dentro.startsWith(`..${sep}`) && !isAbsolute(dentro)) {
  console.error("A saida tem dado de investidor e nao pode ficar dentro do repositorio.");
  process.exit(1);
}
if (!Number.isInteger(ANO) || ANO < 2025) {
  console.error(`Ano invalido: ${opcoes.ano}`);
  process.exit(1);
}

/* --------------------------------------------------------------- banco -- */

const b = banco();
anunciar(b);
console.log(`Retrospectiva ${ANO}, gravando em ${SAIDA}, servidor ${SERVIDOR}`);

/**
 * A pasta dos videos da retrospectiva (`BUCKETS.retrospectivas` em
 * `lib/storage.ts`). Existe no Neon; no Supabase nao ha bucket com este nome.
 */
const PASTA = "retrospectivas";

/**
 * Para onde `--enviar` sobe: o mesmo Storage que o portal le, pela mesma
 * regra de `lib/storage.ts` — o Neon quando o ambiente tem
 * `NEON_STORAGE_ENDPOINT`, senao o Supabase. Com o `.env` igual ao da Vercel,
 * o video fica onde a rota de download vai procurar.
 */
const destino = (() => {
  if (!ENVIAR) return null;
  const qual = alvo();
  const arquivos = variaveis(qual);
  const ler = (nome) => process.env[nome] ?? arquivos[nome]?.valor;
  const exigir = (nome) => {
    const valor = ler(nome);
    if (!valor) {
      console.error(`Falta ${nome} no ambiente de ${qual}: sem ele, --enviar nao tem para onde subir.`);
      process.exit(1);
    }
    /*
     * No alvo de dev, a ordem do Next termina no `.env`, que é producao: sem
     * as variaveis do Storage no arquivo de dev, uma rodada "de dev" subiria
     * ao Storage de producao. Producao so com `--prod`.
     */
    if (qual === "dev" && !process.env[nome] && arquivos[nome]?.origem === ".env") {
      console.error(`${nome} veio do .env, que é producao. Para enviar em dev, defina-a no .env.development.local; para producao, use --prod.`);
      process.exit(1);
    }
    return valor;
  };
  if (ler("NEON_STORAGE_ENDPOINT")) {
    const cred = {
      endpoint: exigir("NEON_STORAGE_ENDPOINT").replace(/\/+$/, ""),
      regiao: ler("NEON_STORAGE_REGION") || "us-east-2",
      chave: exigir("NEON_STORAGE_ACCESS_KEY_ID"),
      segredo: exigir("NEON_STORAGE_SECRET_ACCESS_KEY"),
      bucket: ler("NEON_STORAGE_BUCKET") || "portal",
    };
    console.log(`Enviando para o Neon ${new URL(cred.endpoint).host}, bucket "${cred.bucket}".`);
    return { tipo: "neon", cred };
  }
  const url = exigir("SUPABASE_URL").replace(/\/+$/, "");
  const chave = exigir("SUPABASE_SECRET_KEY");
  console.log(`Enviando para o Supabase ${new URL(url).host}, bucket "${PASTA}".`);
  return { tipo: "supabase", url, auth: { apikey: chave, Authorization: `Bearer ${chave}` } };
})();

/** Sobe o video da pessoa e confere o tamanho pelo que o Storage guardou. */
async function enviar(usuarioId, mp4) {
  const caminho = `${ANO}/${usuarioId}.mp4`;
  let sobe;
  let confere;
  if (destino.tipo === "neon") {
    const chave = `${PASTA}/${caminho}`;
    sobe = await fetch(presignar(destino.cred, { metodo: "PUT", chave, segundos: 900 }), {
      method: "PUT",
      headers: { "content-type": "video/mp4" },
      body: mp4,
    });
    if (sobe.ok) {
      confere = await fetch(presignar(destino.cred, { metodo: "HEAD", chave, segundos: 300 }), { method: "HEAD" });
    }
  } else {
    const objeto = `${destino.url}/storage/v1/object/${PASTA}/${caminho}`;
    // `x-upsert`: gravar de novo substitui o video.
    sobe = await fetch(objeto, {
      method: "POST",
      headers: { ...destino.auth, "content-type": "video/mp4", "x-upsert": "true" },
      body: mp4,
    });
    if (sobe.ok) {
      confere = await fetch(`${destino.url}/storage/v1/object/authenticated/${PASTA}/${caminho}`, {
        method: "HEAD",
        headers: destino.auth,
      });
    }
  }
  if (!sobe.ok) throw new Error(`enviar: ${sobe.status} ${(await sobe.text()).slice(0, 200)}`);
  const tamanho = Number(confere.headers.get("content-length"));
  if (!confere.ok || tamanho !== mp4.length) {
    throw new Error(`no Storage ficou com ${tamanho} bytes, esperado ${mp4.length}`);
  }
}

/**
 * Quem tem aporte ate dezembro do ano, com os contratos montados como os de
 * `getContratosDaRetrospectiva` (a entrada e cada aditivo, com a taxa
 * herdada, e os creditos lancados).
 */
async function lerInvestidores() {
  const cliente = new pg.Client({ connectionString: b.url });
  await cliente.connect();
  try {
    const { rows: pessoas } = await cliente.query(
      `select u.id::text as id, u.nome
         from usuarios u
        where u.tipo = 'investidor'
          and exists (select 1 from contratos c where c.usuario_id = u.id and c.data <= $1::date)
        order by u.nome`,
      [`${ANO}-12-31`],
    );
    const escolhidas = pessoas.filter((p) => !SO || SO.has(p.id)).slice(0, LIMITE);
    const ids = escolhidas.map((p) => p.id);
    if (ids.length === 0) return [];

    const { rows: aportes } = await cliente.query(
      `select c.usuario_id::text as "usuarioId",
              c.id::text as "contratoId",
              c.prazo_meses as "prazoMeses",
              to_char(c.data, 'YYYY-MM-DD') as data,
              c.valor::float8 as valor,
              c.taxa::float8 as "taxaMensal",
              c.modalidade
         from contratos c
        where c.usuario_id = any($1::uuid[])
        union all
       select c.usuario_id::text,
              c.id::text,
              c.prazo_meses,
              to_char(a.data, 'YYYY-MM-DD'),
              a.valor::float8,
              coalesce(a.taxa, c.taxa)::float8,
              c.modalidade
         from aditivos a
         join contratos c on c.id = a.contrato_id
        where c.usuario_id = any($1::uuid[])
        order by data`,
      [ids],
    );
    const { rows: creditos } = await cliente.query(
      `select r.contrato_id::text as "contratoId",
              to_char(r.data, 'YYYY-MM-DD') as data,
              r.valor::float8 as valor
         from recebimentos r
         join contratos c on c.id = r.contrato_id
        where c.usuario_id = any($1::uuid[])
        order by r.data`,
      [ids],
    );

    const contratos = new Map();
    for (const { usuarioId, contratoId, prazoMeses, ...aporte } of aportes) {
      const contrato = contratos.get(contratoId) ?? {
        usuarioId,
        contrato: { id: contratoId, modalidade: aporte.modalidade, prazoMeses, aportes: [], creditos: [] },
      };
      contrato.contrato.aportes.push(aporte);
      contratos.set(contratoId, contrato);
    }
    for (const { contratoId, ...credito } of creditos) {
      contratos.get(contratoId)?.contrato.creditos.push(credito);
    }
    return escolhidas.map((p) => ({
      ...p,
      contratos: [...contratos.values()].filter((c) => c.usuarioId === p.id).map((c) => c.contrato),
    }));
  } finally {
    await cliente.end();
  }
}

/* -------------------------------------------------------------- chrome -- */

/** O `chrome-headless-shell` mais novo das pastas da HyperFrames e do Puppeteer. */
function acharChrome() {
  if (opcoes.chrome) return opcoes.chrome;
  const achados = [];
  for (const base of [
    join(homedir(), ".cache", "hyperframes", "chrome", "chrome-headless-shell"),
    join(homedir(), ".cache", "puppeteer", "chrome-headless-shell"),
  ]) {
    if (!existsSync(base)) continue;
    for (const versao of readdirSync(base)) {
      const pasta = join(base, versao);
      let subs = [];
      try {
        subs = readdirSync(pasta);
      } catch {
        continue;
      }
      for (const sub of subs) {
        for (const nome of ["chrome-headless-shell.exe", "chrome-headless-shell"]) {
          const caminho = join(pasta, sub, nome);
          if (existsSync(caminho)) achados.push({ versao: versao.replace(/^[a-z0-9]+-/, ""), caminho });
        }
      }
    }
  }
  const numero = (v) => v.split(".").map((n) => n.padStart(6, "0")).join(".");
  achados.sort((a, b) => (numero(a.versao) < numero(b.versao) ? 1 : -1));
  if (!achados[0]) throw new Error("Nao achei o chrome-headless-shell em ~/.cache; passe --chrome=<caminho>.");
  return achados[0].caminho;
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/** Um Chrome sem janela, com os quadros pedidos a mao, e a conversa por CDP. */
async function abrirChrome() {
  const perfil = mkdtempSync(join(tmpdir(), "amaan-retro-"));
  const processo = spawn(
    acharChrome(),
    [
      "--remote-debugging-port=0",
      `--user-data-dir=${perfil}`,
      "--deterministic-mode",
      "--enable-begin-frame-control",
      "--run-all-compositor-stages-before-draw",
      "--disable-threaded-animation",
      "--disable-threaded-scrolling",
      "--disable-checker-imaging",
      "--disable-new-content-rendering-timeout",
      "--disable-image-animation-resync",
      "--hide-scrollbars",
      "--mute-audio",
      "--font-render-hinting=none",
      `--window-size=${LARGURA},${ALTURA}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  const arquivo = join(perfil, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(arquivo); i++) await dormir(50);
  const [porta, caminho] = readFileSync(arquivo, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${porta}${caminho}`);
  await new Promise((ok, erro) => {
    ws.addEventListener("open", ok, { once: true });
    ws.addEventListener("error", erro, { once: true });
  });

  /*
   * Nada espera para sempre: cada pedido e cada evento tem prazo, e se o
   * Chrome cair (o socket fecha) tudo o que esperava falha na hora. Sem isso
   * o gravador ficaria parado, ou o Node sairia sem rodar o `finally`.
   */
  const PRAZO = 60_000;
  let seq = 0;
  const pendentes = new Map();
  const ouvintes = new Set();
  let caiu = null;
  ws.addEventListener("close", () => {
    caiu = new Error("O Chrome fechou a conexao (caiu?).");
    for (const { erro } of pendentes.values()) erro(caiu);
    pendentes.clear();
    for (const o of ouvintes) o({ method: "__caiu" });
  });
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pendentes.has(m.id)) {
      const { ok, erro, metodo } = pendentes.get(m.id);
      pendentes.delete(m.id);
      if (m.error) erro(new Error(`${metodo}: ${m.error.message}`));
      else ok(m.result);
    } else if (m.method) {
      for (const o of ouvintes) o(m);
    }
  });
  const cdp = (metodo, params = {}, sessionId) =>
    new Promise((ok, erro) => {
      if (caiu) return erro(caiu);
      const id = ++seq;
      const prazo = setTimeout(() => {
        pendentes.delete(id);
        erro(new Error(`${metodo}: sem resposta em ${PRAZO / 1000} s`));
      }, PRAZO);
      const fim = (f) => (v) => {
        clearTimeout(prazo);
        f(v);
      };
      pendentes.set(id, { ok: fim(ok), erro: fim(erro), metodo });
      ws.send(JSON.stringify({ id, method: metodo, params, sessionId }));
    });
  /** Espera um evento; falha se a aba cair, se o Chrome cair ou no prazo. */
  const evento = (metodo, sessionId) => {
    const p = new Promise((ok, erro) => {
      const prazo = setTimeout(() => {
        ouvintes.delete(o);
        erro(new Error(`${metodo}: nao chegou em ${PRAZO / 1000} s`));
      }, PRAZO);
      const o = (m) => {
        const daAba = !sessionId || m.sessionId === sessionId;
        let resultado = null;
        if (m.method === "__caiu") resultado = [erro, caiu];
        else if (daAba && m.method === "Inspector.targetCrashed") resultado = [erro, new Error("A aba caiu.")];
        else if (daAba && m.method === metodo) resultado = [ok, m.params];
        if (!resultado) return;
        clearTimeout(prazo);
        ouvintes.delete(o);
        resultado[0](resultado[1]);
      };
      ouvintes.add(o);
    });
    // Quem cria o evento antes do pedido pode nao chegar a esperar por ele.
    p.catch(() => {});
    return p;
  };

  /** Uma aba nova, ja com o tamanho do celular. */
  async function aba(url, quadrosAMao) {
    const { targetId } = await cdp("Target.createTarget", {
      url: "about:blank",
      enableBeginFrameControl: quadrosAMao,
    });
    const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
    const s = (metodo, params) => cdp(metodo, params, sessionId);
    await s("Page.enable");
    await s("Runtime.enable");
    // Para saber se a aba caiu (`Inspector.targetCrashed`).
    await s("Inspector.enable");
    await s("Emulation.setDeviceMetricsOverride", {
      width: LARGURA,
      height: ALTURA,
      deviceScaleFactor: ESCALA,
      mobile: true,
    });
    const avaliar = async (expressao, aguardar = false) => {
      const { result, exceptionDetails } = await s("Runtime.evaluate", {
        expression: expressao,
        returnByValue: true,
        awaitPromise: aguardar,
      });
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      }
      return result.value;
    };
    /** Quadros em tempo real ate a condicao valer: a pagina so pinta com eles. */
    const esperar = async (condicao, ms = 60_000, oQue = "a pagina") => {
      const fim = Date.now() + ms;
      while (Date.now() < fim) {
        if (quadrosAMao) await s("HeadlessExperimental.beginFrame", {}).catch(() => {});
        if (await avaliar(condicao).catch(() => false)) return;
        await dormir(40);
      }
      throw new Error(`Esperei ${ms / 1000} s por ${oQue}.`);
    };
    const fechar = () => cdp("Target.closeTarget", { targetId }).catch(() => {});
    if (url) await s("Page.navigate", { url });
    return { s, avaliar, esperar, fechar, sessionId };
  }

  /*
   * O perfil guarda o cookie da sessao de dev e o cache: sai junto. O Chrome
   * segura a pasta ate o processo terminar, entao espera a saida antes de
   * apagar.
   */
  const encerrar = async () => {
    try {
      ws.close();
    } catch {}
    const saiu = new Promise((ok) => processo.once("exit", ok));
    processo.kill();
    await Promise.race([saiu, dormir(5000)]);
    rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  };
  return { aba, evento, cdp, perfil, encerrar };
}

/* ----------------------------------------------------------- codificar -- */

/**
 * A aba que codifica: recebe JPEGs, devolve os pedacos H.264 (formato AVC,
 * com o tamanho na frente de cada NAL) e o `avcC` do inicio do arquivo.
 */
const PAGINA_DO_CODIFICADOR = `<!doctype html><meta charset="utf-8"><script>
// Uma sessao por pessoa: o codificador de quem falhou no meio é fechado, e
// uma saida atrasada dele cai na sessao velha, e nao na nova.
let sessao = null;
window.iniciar = (largura, altura, bitrate, qps) => {
  if (sessao && sessao.codificador.state !== "closed") {
    try { sessao.codificador.close(); } catch {}
  }
  const s = { pedacos: [], config: null, erro: null };
  s.codificador = new VideoEncoder({
    output(chunk, meta) {
      const dados = new Uint8Array(chunk.byteLength);
      chunk.copyTo(dados);
      s.pedacos.push({ dados, chave: chunk.type === "key", t: chunk.timestamp });
      const d = meta && meta.decoderConfig && meta.decoderConfig.description;
      if (d && !s.config) s.config = new Uint8Array(d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
    },
    error(e) { s.erro = String(e); },
  });
  sessao = s;
  const codificador = s.codificador;
  codificador.configure({
    codec: "avc1.640028", width: largura, height: altura, bitrate, framerate: qps,
    bitrateMode: "variable", latencyMode: "quality", avc: { format: "avc" },
  });
};
window.quadro = async (jpeg, i, qps, chave) => {
  const { codificador, erro } = sessao;
  if (erro) throw new Error(erro);
  const blob = await (await fetch("data:image/jpeg;base64," + jpeg)).blob();
  const imagem = await createImageBitmap(blob);
  const q = new VideoFrame(imagem, { timestamp: Math.round((i * 1e6) / qps), duration: Math.round(1e6 / qps) });
  codificador.encode(q, { keyFrame: chave });
  q.close(); imagem.close();
  while (codificador.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 2));
  return true;
};
const base64 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
window.terminar = async () => {
  const s = sessao;
  await s.codificador.flush();
  s.codificador.close();
  if (s.erro) throw new Error(s.erro);
  return { quantos: s.pedacos.length, config: s.config ? base64(s.config) : null };
};
window.pedaco = (de, ate) => sessao.pedacos.slice(de, ate).map((p) => [base64(p.dados), p.chave, p.t]);
</script>`;

/* ----------------------------------------------------------------- mp4 -- */

const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
};
const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(n);
  return b;
};
const ascii = (s) => Buffer.from(s, "ascii");
const caixa = (tipo, ...partes) => {
  const corpo = Buffer.concat(partes);
  return Buffer.concat([u32(8 + corpo.length), ascii(tipo), corpo]);
};
const caixaCheia = (tipo, versao, flags, ...partes) => caixa(tipo, u32((versao << 24) | flags), ...partes);
const MATRIZ = Buffer.concat([0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].map(u32));

/** Um descritor do MPEG-4 (`esds`): a etiqueta, o tamanho e o corpo. */
const descritor = (etiqueta, ...partes) => {
  const corpo = Buffer.concat(partes);
  if (corpo.length > 127) throw new Error("Descritor grande demais.");
  return Buffer.concat([Buffer.from([etiqueta, corpo.length]), corpo]);
};
const u24 = (n) => Buffer.from([(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);

/**
 * `stsc` e `stco` de uma trilha cortada em pedacos: os pedacos com o mesmo
 * numero de amostras em seguida viram uma linha so.
 */
function tabelaDosPedacos(pedacos) {
  const linhas = [];
  pedacos.forEach(({ quantas }, i) => {
    if (linhas.at(-1)?.quantas !== quantas) linhas.push({ primeiro: i + 1, quantas });
  });
  return [
    caixaCheia("stsc", 0, 0, u32(linhas.length), ...linhas.flatMap((l) => [u32(l.primeiro), u32(l.quantas), u32(1)])),
    (deslocamentos) => caixaCheia("stco", 0, 0, u32(deslocamentos.length), ...deslocamentos.map(u32)),
  ];
}

/**
 * Um MP4 com a trilha de video e, se houver, a de som (AAC), com o `moov`
 * antes do `mdat` (o video comeca a tocar antes de baixar inteiro). No
 * `mdat`, um segundo de video e o segundo de som que o acompanha, por vez:
 * quem toca enquanto baixa acha os dois juntos.
 */
function montarMp4({ amostras, avcC, largura, altura, qps, som = null }) {
  const escala = qps * 1000;
  const delta = 1000;
  const n = amostras.length;
  const duracao = n * delta;
  const chaves = amostras.flatMap((a, i) => (a.chave ? [i + 1] : []));

  // Os pedacos de cada segundo: `qps` quadros e os quadros de AAC (1024
  // amostras cada) que comecam naquele segundo.
  const segundos = Math.ceil(n / qps);
  const pedacosDoVideo = [];
  for (let c = 0; c < segundos; c++) {
    pedacosDoVideo.push({ segundo: c, de: c * qps, quantas: Math.min(qps, n - c * qps) });
  }
  const pedacosDoSom = [];
  if (som) {
    const m = som.amostras.length;
    for (let c = 0, de = 0; de < m; c++) {
      const ate = Math.min(m, Math.ceil(((c + 1) * som.taxa) / 1024));
      if (ate > de) pedacosDoSom.push({ segundo: c, de, quantas: ate - de });
      de = Math.max(ate, de);
    }
  }
  const duracaoDoSom = som ? som.amostras.length * 1024 : 0;
  const duracaoDoSomNoFilme = som ? Math.round((duracaoDoSom / som.taxa) * escala) : 0;
  const [stscDoVideo, stcoDoVideo] = tabelaDosPedacos(pedacosDoVideo);
  const [stscDoSom, stcoDoSom] = tabelaDosPedacos(pedacosDoSom);

  const trilhaDoSom = (deslocamentos) =>
    caixa(
      "trak",
      caixaCheia(
        "tkhd", 0, 3,
        u32(0), u32(0), u32(2), u32(0), u32(duracaoDoSomNoFilme), Buffer.alloc(8),
        u16(0), u16(1), u16(0x0100), u16(0), MATRIZ, u32(0), u32(0),
      ),
      caixa(
        "mdia",
        caixaCheia("mdhd", 0, 0, u32(0), u32(0), u32(som.taxa), u32(duracaoDoSom), u16(0x55c4), u16(0)),
        caixaCheia("hdlr", 0, 0, u32(0), ascii("soun"), Buffer.alloc(12), Buffer.from("SoundHandler\0")),
        caixa(
          "minf",
          caixaCheia("smhd", 0, 0, u16(0), u16(0)),
          caixa("dinf", caixaCheia("dref", 0, 0, u32(1), caixaCheia("url ", 0, 1))),
          caixa(
            "stbl",
            caixaCheia(
              "stsd", 0, 0, u32(1),
              caixa(
                "mp4a",
                Buffer.alloc(6), u16(1), Buffer.alloc(8), u16(som.canais), u16(16), u16(0), u16(0),
                u32(som.taxa << 16),
                caixaCheia(
                  "esds", 0, 0,
                  descritor(
                    0x03,
                    u16(2), Buffer.from([0]),
                    descritor(
                      0x04,
                      // MPEG-4 AAC, trilha de som; o buffer e as taxas sao so aviso.
                      Buffer.from([0x40, 0x15]), u24(0), u32(som.bitrate), u32(som.bitrate),
                      descritor(0x05, som.config),
                    ),
                    descritor(0x06, Buffer.from([0x02])),
                  ),
                ),
              ),
            ),
            caixaCheia("stts", 0, 0, u32(1), u32(som.amostras.length), u32(1024)),
            stscDoSom,
            caixaCheia("stsz", 0, 0, u32(0), u32(som.amostras.length), ...som.amostras.map((a) => u32(a.length))),
            stcoDoSom(deslocamentos),
          ),
        ),
      ),
    );

  const ftyp = caixa("ftyp", ascii("isom"), u32(0x200), ascii("isom"), ascii("iso2"), ascii("avc1"), ascii("mp41"));
  const moov = (deslocamento) =>
    caixa(
      "moov",
      caixaCheia(
        "mvhd", 0, 0,
        u32(0), u32(0), u32(escala), u32(Math.max(duracao, duracaoDoSomNoFilme)),
        u32(0x00010000), u16(0x0100), Buffer.alloc(10), MATRIZ, Buffer.alloc(24), u32(som ? 3 : 2),
      ),
      caixa(
        "trak",
        caixaCheia(
          "tkhd", 0, 3,
          u32(0), u32(0), u32(1), u32(0), u32(duracao), Buffer.alloc(8),
          u16(0), u16(0), u16(0), u16(0), MATRIZ, u32(largura << 16), u32(altura << 16),
        ),
        caixa(
          "mdia",
          caixaCheia("mdhd", 0, 0, u32(0), u32(0), u32(escala), u32(duracao), u16(0x55c4), u16(0)),
          caixaCheia("hdlr", 0, 0, u32(0), ascii("vide"), Buffer.alloc(12), Buffer.from("VideoHandler\0")),
          caixa(
            "minf",
            caixaCheia("vmhd", 0, 1, Buffer.alloc(8)),
            caixa("dinf", caixaCheia("dref", 0, 0, u32(1), caixaCheia("url ", 0, 1))),
            caixa(
              "stbl",
              caixaCheia(
                "stsd", 0, 0, u32(1),
                caixa(
                  "avc1",
                  Buffer.alloc(6), u16(1), Buffer.alloc(16), u16(largura), u16(altura),
                  u32(0x00480000), u32(0x00480000), u32(0), u16(1), Buffer.alloc(32), u16(0x0018), u16(0xffff),
                  caixa("avcC", avcC),
                  caixa("pasp", u32(1), u32(1)),
                ),
              ),
              caixaCheia("stts", 0, 0, u32(1), u32(n), u32(delta)),
              caixaCheia("stss", 0, 0, u32(chaves.length), ...chaves.map(u32)),
              stscDoVideo,
              caixaCheia("stsz", 0, 0, u32(0), u32(n), ...amostras.map((a) => u32(a.dados.length))),
              stcoDoVideo(deslocamento.video),
            ),
          ),
        ),
      ),
      ...(som ? [trilhaDoSom(deslocamento.som)] : []),
    );

  // O mdat, segundo a segundo; cada pedaco anota onde comeca, a partir do
  // inicio dos dados.
  const partes = [];
  const ondeVideo = [];
  const ondeSom = [];
  let tamanho = 0;
  for (let c = 0; c < Math.max(segundos, pedacosDoSom.at(-1)?.segundo + 1 || 0); c++) {
    const v = pedacosDoVideo[c];
    if (v) {
      ondeVideo.push(tamanho);
      for (let i = v.de; i < v.de + v.quantas; i++) {
        partes.push(amostras[i].dados);
        tamanho += amostras[i].dados.length;
      }
    }
    for (const a of pedacosDoSom.filter((p) => p.segundo === c)) {
      ondeSom.push(tamanho);
      for (let i = a.de; i < a.de + a.quantas; i++) {
        partes.push(som.amostras[i]);
        tamanho += som.amostras[i].length;
      }
    }
  }
  const tabelas = (inicio) => ({ video: ondeVideo.map((d) => inicio + d), som: ondeSom.map((d) => inicio + d) });
  // O tamanho do moov nao depende dos deslocamentos, so de quantos sao.
  const tamanhoDoMoov = moov(tabelas(0)).length;
  const inicioDosDados = ftyp.length + tamanhoDoMoov + 8;
  return Buffer.concat([ftyp, moov(tabelas(inicioDosDados)), u32(8 + tamanho), ascii("mdat"), ...partes]);
}

/* ------------------------------------------------------------- gravar -- */

const IMAGENS = ["simbolo-marinho", "simbolo-dourado", "simbolo-creme", "escrita-marinho"].map(
  (nome) => `/retrospectiva/${nome}.webp`,
);

/** Entra no servidor de dev com o investidor de teste, so para o proxy. */
async function entrar(chrome) {
  const env = variaveis("dev");
  const email = process.env.GRAVADOR_EMAIL ?? env.GRAVADOR_EMAIL?.valor ?? "investidor.teste@exemplo.com";
  const senha = process.env.GRAVADOR_SENHA ?? env.GRAVADOR_SENHA?.valor ?? "123456";
  const aba = await chrome.aba(`${SERVIDOR}/login`, true);
  await aba.esperar(`!!document.querySelector('form input[name=email]')`, 120_000, "o login");
  await aba.avaliar(`(() => {
    const form = document.querySelector('form input[name=email]').form;
    const valor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    for (const [nome, v] of [['email', ${JSON.stringify(email)}], ['senha', ${JSON.stringify(senha)}]]) {
      const campo = form.querySelector('[name=' + nome + ']');
      valor.call(campo, v);
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    }
    form.requestSubmit();
  })()`);
  await aba.esperar(`location.pathname !== '/login'`, 60_000, "a entrada no servidor de dev");
  await aba.fechar();
}

/** Grava uma pessoa. Devolve o video, ou o motivo de nao ter video. */
async function gravar(chrome, codificador, pessoa) {
  const aba = await chrome.aba(`${SERVIDOR}/retrospectiva-video?ano=${ANO}`, true);
  try {
    await aba.esperar(`document.documentElement.dataset.retrospectiva === 'pronta'`, 120_000, "a pagina de gravacao");
    // Quais indices entraram no comparativo desta pessoa (ver `gravacao.tsx`).
    const comparativo = await aba.avaliar(`document.documentElement.dataset.comparativo`);
    // Fontes e imagens antes do tempo parar: nada pode chegar atrasado no video.
    await aba.avaliar(`window.__carregado = false; Promise.all(${JSON.stringify(IMAGENS)}.map((src) => new Promise((r) => {
      const i = new Image(); i.onload = i.onerror = r; i.src = src; }))).then(() => document.fonts.ready).then(() => { window.__carregado = true; })`);
    await aba.esperar(`window.__carregado === true`, 30_000, "as imagens e as fontes");
    // O indicador do Next em desenvolvimento nao entra no video.
    await aba.avaliar(`(() => { const s = document.createElement('style');
      s.textContent = 'nextjs-portal{display:none!important}'; document.head.append(s); })()`);

    const { virtualTimeTicksBase: base } = LISTAR
      ? { virtualTimeTicksBase: 0 }
      : await aba.s("Emulation.setVirtualTimePolicy", { policy: "pause" });
    const primeiroNome = (pessoa.nome ?? "").trim().split(/\s+/)[0] ?? "";
    await aba.avaliar(
      `window.dispatchEvent(new CustomEvent('amaan:gravar-retrospectiva', { detail: ${JSON.stringify({
        contratos: pessoa.contratos,
        nome: primeiroNome,
      })} }))`,
    );
    // O que o video mostra: a pagina marca ao receber a pessoa.
    const escolha = await aba.avaliar(`(({ retrospectiva, rendeu, viagem, veiculo }) =>
      ({ situacao: retrospectiva, rendeu: rendeu ?? "", viagem: viagem ?? "", veiculo: veiculo ?? "" }))(document.documentElement.dataset)`);
    if (LISTAR) return { escolha, comparativo };

    let vt = 0;
    let inicio = null;
    /** A hora da pagina (`performance.now()`, tempo virtual) no primeiro quadro. */
    let origem = null;
    let quadros = 0;
    let anterior = null;
    let fila = Promise.resolve();
    await codificador.avaliar(`iniciar(${LARGURA * ESCALA}, ${ALTURA * ESCALA}, ${BITRATE}, ${QPS})`);

    while (vt < MAXIMO) {
      const expirou = chrome.evento("Emulation.virtualTimeBudgetExpired", aba.sessionId);
      await aba.s("Emulation.setVirtualTimePolicy", { policy: "advance", budget: PASSO });
      await expirou;
      vt += PASSO;
      const gravando = inicio !== null;
      const quadro = await aba.s("HeadlessExperimental.beginFrame", {
        frameTimeTicks: base + vt,
        interval: PASSO,
        screenshot: gravando ? { format: "jpeg", quality: 92 } : undefined,
      });

      const [situacao, duracao, fim, agora] = await aba.avaliar(
        `[document.documentElement.dataset.retrospectiva, document.documentElement.dataset.duracaoDoVideo, document.documentElement.dataset.fimDoVideo, performance.now()]`,
      );
      if (!gravando) {
        if (situacao === "pendente") return { motivo: "credito de dezembro por lancar", comparativo, escolha };
        if (situacao === "vazia") return { motivo: "nada a lembrar no ano", comparativo, escolha };
        if (duracao) {
          inicio = vt;
          // O primeiro quadro sai no passo seguinte.
          origem = agora + PASSO;
        }
        continue;
      }

      // Sem nada novo na tela, o Chrome nao tira a foto: repete a anterior.
      const jpeg = quadro.screenshotData ?? anterior;
      if (!jpeg) continue;
      anterior = jpeg;
      const i = quadros++;
      const chave = i % (QPS * 2) === 0;
      fila = fila.then(() => codificador.avaliar(`quadro(${JSON.stringify(jpeg)}, ${i}, ${QPS}, ${chave})`, true));
      // O erro aparece no proximo `await fila`; sem isto, uma falha entre um
      // `await` e outro derrubaria o processo sem passar pelo `finally`.
      fila.catch(() => {});
      // No maximo uns quadros em voo: a captura nao corre na frente do codificador.
      if (i % 4 === 3) await fila;
      // O fecho cumpriu o tempo dele: este é o ultimo quadro.
      if (fim) break;
    }
    if (vt >= MAXIMO) throw new Error("A retrospectiva nao chegou ao fim em 3 minutos.");
    await fila;

    const { quantos, config } = await codificador.avaliar(`terminar()`, true);
    if (!config) throw new Error("O codificador nao devolveu o avcC.");
    // O MP4 supoe um pedaco por quadro, na ordem: sem descarte e sem
    // reordenar. Se o codificador fizer diferente, melhor falhar que mentir.
    if (quantos !== quadros) throw new Error(`O codificador devolveu ${quantos} pedacos para ${quadros} quadros.`);
    const amostras = [];
    for (let de = 0; de < quantos; de += 120) {
      for (const [dados, chave, t] of await codificador.avaliar(`pedaco(${de}, ${de + 120})`)) {
        const k = amostras.length;
        if (t !== Math.round((k * 1e6) / QPS)) throw new Error(`O quadro ${k} saiu fora de ordem.`);
        amostras.push({ dados: Buffer.from(dados, "base64"), chave });
      }
    }
    // O som: o tempo da pagina volta a correr para ela montar e codificar.
    await aba.s("Emulation.setVirtualTimePolicy", { policy: "advance" });
    const antesDoSom = Date.now();
    const audio = await aba.avaliar(`window.__somDaRetrospectiva(${origem}, ${(quadros * 1000) / QPS})`, true);
    if (process.env.SOM_TEMPO) console.log(`som montado em ${Date.now() - antesDoSom} ms`);
    const som = {
      taxa: audio.taxa,
      canais: audio.canais,
      bitrate: audio.bitrate,
      config: Buffer.from(audio.config, "base64"),
      amostras: audio.amostras.map((a) => Buffer.from(a, "base64")),
    };
    const mp4 = montarMp4({
      amostras,
      avcC: Buffer.from(config, "base64"),
      largura: LARGURA * ESCALA,
      altura: ALTURA * ESCALA,
      qps: QPS,
      som,
    });
    return { mp4, segundos: quadros / QPS, comparativo, escolha };
  } finally {
    await aba.fechar();
  }
}

/* -------------------------------------------------------------- rodar -- */

/** Um nome que o Windows aceita como nome de arquivo. */
const nomeDeArquivo = (nome) =>
  String(nome ?? "sem nome").replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/[. ]+$/, "").trim() || "sem nome";

/** O que a pagina marcou como situacao, no texto do CSV. */
const MOTIVOS = { pendente: "credito de dezembro por lancar", vazia: "nada a lembrar no ano" };

/** "R$ 146.147", para o CSV. */
const reais = (texto) => (texto ? `R$ ${Number(texto).toLocaleString("pt-BR")}` : "");

/** Um campo do CSV: entre aspas, e sem virar formula ao abrir no Excel. */
const campo = (valor) => {
  const texto = String(valor ?? "").replace(/[\r\n]+/g, " ");
  return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replace(/"/g, '""')}"`;
};
const linha = (...campos) => `${campos.map(campo).join(";")}\n`;

let pessoas;
try {
  pessoas = await lerInvestidores();
} catch (erro) {
  // So a mensagem: o erro do pg pode carregar a URL do banco.
  console.error(`Nao li os investidores: ${erro.message}`);
  process.exit(1);
}
console.log(`${pessoas.length} investidor(es) com aporte ate dezembro de ${ANO}.`);
if (pessoas.length === 0) process.exit(0);

mkdirSync(SAIDA, { recursive: true });
/*
 * Com `--listar`, um `escolhas.csv` novo a cada vez; gravando, o
 * `indice.csv` acumula, para um `--so=<id>` depois somar ao lote.
 */
const indice = join(SAIDA, LISTAR ? "escolhas.csv" : "indice.csv");
const CABECALHO = LISTAR
  ? linha("id", "nome", "rendeu no ano", "viagem", "veiculo", "situacao")
  : linha("id", "nome", "arquivo", "segundos", "MB", "situacao", "comparativo", "rendeu no ano", "viagem", "veiculo");
if (LISTAR || !existsSync(indice)) writeFileSync(indice, `\ufeff${CABECALHO}`);

const chrome = await abrirChrome();
let feitos = 0;
/** O comparativo da primeira pessoa: o lote inteiro deve sair igual a ele. */
let comparativoDoLote = null;
/** Avisa quando o comparativo de alguem difere do resto do lote. */
const conferirComparativo = (rotulo, comparativo) => {
  if (!comparativo) return "";
  if (comparativoDoLote === null) {
    comparativoDoLote = comparativo;
    console.log(`Comparativo do lote: ${comparativo}.`);
    if (comparativo === "nenhum" || comparativo.split(" ate ")[0].split(",").length < 4) {
      console.warn("  Atencao: o comparativo nao tem os quatro indices; alguma fonte falhou. Vale gravar de novo mais tarde.");
    }
  } else if (comparativo !== comparativoDoLote) {
    console.warn(`${rotulo}: comparativo diferente do lote (${comparativo}). Grave de novo com --so=<id>.`);
  }
  return comparativo;
};
try {
  await entrar(chrome);
  const paginaDoCodificador = join(chrome.perfil, "codificador.html");
  writeFileSync(paginaDoCodificador, PAGINA_DO_CODIFICADOR);
  const codificador = await chrome.aba(pathToFileURL(paginaDoCodificador).href, false);
  await codificador.esperar(`typeof window.iniciar === 'function'`, 30_000, "o codificador");

  for (const [n, pessoa] of pessoas.entries()) {
    const comeco = Date.now();
    // No console, so o comeco do id: o nome fica no `indice.csv`, e nao no
    // terminal (que pode ir parar num chat ou num log).
    const rotulo = `[${n + 1}/${pessoas.length}] ${pessoa.id.slice(0, 8)}`;
    try {
      const r = await gravar(chrome, codificador, pessoa);
      const { rendeu = "", viagem = "", veiculo = "", situacao = "" } = r.escolha ?? {};
      if (LISTAR) {
        const motivo = MOTIVOS[situacao] ?? "";
        console.log(`${rotulo}: ${motivo || "ok"}`);
        appendFileSync(indice, linha(pessoa.id, pessoa.nome, reais(rendeu), viagem, veiculo, motivo || "com video"));
        feitos++;
        continue;
      }
      if (!r.mp4) {
        console.log(`${rotulo}: sem video (${r.motivo}).`);
        appendFileSync(indice, linha(pessoa.id, pessoa.nome, "", "", "", r.motivo, "", reais(rendeu), viagem, veiculo));
        continue;
      }
      // No computador, o nome da pessoa (com o comeco do id, para dois nomes
      // iguais nao se sobreporem); no Storage, o id.
      const arquivo = `${nomeDeArquivo(pessoa.nome)} (${pessoa.id.slice(0, 8)}).mp4`;
      writeFileSync(join(SAIDA, arquivo), r.mp4);
      const mb = (r.mp4.length / 1024 / 1024).toFixed(1);
      if (destino) await enviar(pessoa.id, r.mp4);
      const levou = ((Date.now() - comeco) / 1000).toFixed(0);
      const onde = destino ? ", enviado" : "";
      console.log(`${rotulo}: ${r.segundos.toFixed(1)} s de video, ${mb} MB, gravado em ${levou} s${onde}.`);
      const comparativo = conferirComparativo(rotulo, r.comparativo);
      appendFileSync(
        indice,
        linha(pessoa.id, pessoa.nome, arquivo, r.segundos.toFixed(1), mb, destino ? "enviado" : "ok", comparativo, reais(rendeu), viagem, veiculo),
      );
      feitos++;
    } catch (erro) {
      console.error(`${rotulo}: falhou — ${erro.message}`);
      appendFileSync(indice, linha(pessoa.id, pessoa.nome, "", "", "", `erro: ${erro.message}`, "", "", "", ""));
    }
  }
} finally {
  await chrome.encerrar();
}
console.log(LISTAR ? `${feitos} investidor(es) listados em ${indice}.` : `${feitos} video(s) em ${SAIDA}.`);
