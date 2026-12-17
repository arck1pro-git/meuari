import Link from "next/link";
import { redirect } from "next/navigation";
import {
  pessoasComAcesso,
  porAparelho,
  porHora,
  resumoDeAcessos,
  paginasAbertas,
  sessoesDeAcesso,
  usuarioDaUrl,
  TETO_DE_PAGINAS,
  TETO_DE_SESSOES,
  type PaginaAberta,
  type SessaoDeAcesso,
} from "@/lib/admin/acessos";
import { resolverPeriodo } from "@/lib/admin/periodo";
import { porValor, resumoDeSimulacoes } from "@/lib/admin/simulacoes";
import {
  calendarioDoMes,
  downloads,
  interesseDaPessoa,
  mapaDeCalor,
  mesDaUrl,
  opcional,
  TETO_DE_DOWNLOADS,
  toquesMaisFeitos,
  usoDasTelas,
  videosAssistidos,
} from "@/lib/admin/telemetria";
import { sessaoValida } from "@/lib/auth";
import { dataDeReferencia } from "@/lib/portal/dados";
import {
  formatarDataCurta,
  formatarMoeda,
  formatarMoedaCurta,
} from "@/lib/portal/formato";
import {
  Bloco,
  Cabeca,
  Indicador,
  LinhaComBarra,
} from "../_componentes/blocos";
import { CabecalhoDaSecao } from "../_componentes/cabecalho";
import { GraficoDeHoras } from "../_componentes/graficos";
import {
  AvisoDeMigracao,
  BlocoDeVideos,
  formatarDuracao,
  Interesses,
  ListaDeDownloads,
  ListaDeToques,
  TabelaDeTelas,
} from "./blocos-de-telemetria";
import { CalendarioDoMes } from "./calendario";
import { FiltrosDeAcesso } from "./filtros";
import { MapaDeCalor } from "./mapa-de-calor";

/**
 * Como o portal esta sendo usado: quem entrou, quando, por quanto tempo, por
 * quais abas e de que aparelho.
 *
 * É a contraparte do Dashboard. Aquele responde sobre o dinheiro; este responde
 * sobre as pessoas — e as duas perguntas viviam sem tela: ate aqui o banco
 * guardava `audit_logs`, que registra **escrita** ("quem mudou esta taxa"), e
 * nada dizia que o investidor abriu o app terca de manha pelo celular.
 *
 * O que aparece vem de `acessos`, uma linha por tela aberta. A sessao é
 * derivada no `group by` — ver `lib/admin/acessos.ts`, que explica em detalhe
 * como a duracao é apurada e por que ela é **um piso**, e nunca um numero
 * exato.
 *
 * **A telemetria (pedido de 17/12/2026: "quero que metrifique tudo").** Por
 * cima disso: o calendario do mes, o tempo e a rolagem de cada tela e aba, os
 * botoes mais tocados, o mapa de calor, o tempo de video, quem baixou o que, as
 * simulacoes e, com uma pessoa no filtro, o que interessa a ela. Os toques e o
 * video vem de `eventos`; os downloads, de `audit_logs`; as consultas estao
 * em `lib/admin/telemetria.ts`.
 *
 * ---
 *
 * **O que esta tela nao mostra, e convem saber antes de tirar conclusao:**
 *
 * - **O /admin nao é medido.** Quem administra passa o dia nestas telas, e
 *   contar isso junto afogaria o uso do investidor, que é o que se quer ver.
 * - **Sem JavaScript nao ha linha.** O registro parte do navegador.
 * - **Cidade e aparelho sao palpite informado.** O `user-agent` é declarado
 *   pelo proprio navegador e a cidade vem do IP, que erra e some atras de VPN.
 *   Serve para ler tendencia, nunca como prova de quem estava onde.
 *
 * **E uma nota que nao é tecnica:** IP, cidade e trilha de navegacao amarrados
 * a uma pessoa nomeada sao dado pessoal na LGPD. Vale definir por quanto tempo
 * `acessos` guarda linha — um `delete` por `criado_em` mais velho que doze
 * meses resolve — e dizer isso na politica de privacidade.
 */
export const dynamic = "force-dynamic";

/** O nome de cada aba, como a pessoa a ve no portal. */
const NOME_DA_SECAO: Record<string, string> = {
  portal: "Meus aportes",
  obras: "Obras",
  etapas: "Etapas",
  simulador: "Simulador",
  perfil: "Perfil",
  galeria: "Galeria",
};

const NOME_DO_APARELHO: Record<string, string> = {
  mobile: "Celular",
  tablet: "Tablet",
  desktop: "Computador",
  desconhecido: "Não identificado",
};

function nomeDaSecao(slug: string): string {
  // A rota nova que ninguem lembrou de nomear aparece pelo slug, e nao some.
  return NOME_DA_SECAO[slug] ?? slug;
}

function nomeDoAparelho(slug: string | null): string {
  if (!slug) return NOME_DO_APARELHO.desconhecido;
  return NOME_DO_APARELHO[slug] ?? slug;
}

/** "Goiânia · GO", ou o que houver. */
function lugarDe(sessao: SessaoDeAcesso): string | null {
  const partes = [sessao.cidade, sessao.regiao ?? sessao.pais].filter(Boolean);
  return partes.length > 0 ? partes.join(" · ") : null;
}

export default async function AcessosPage({
  searchParams,
}: {
  /** `d` = periodo ou dia, `u` = pessoa, `m` = mes do calendario. */
  searchParams: Promise<{ d?: string; u?: string; m?: string }>;
}) {
  /*
   * A guarda aqui tambem, e nao só no layout do painel: o layout nao roda de
   * novo na navegacao e nao impede o segmento de renderizar (guia do Next,
   * `01-app/02-guides/authentication.md`). Esta tela mostra o comportamento de
   * cada investidor pelo nome, e confere o papel por conta propria.
   */
  const admin = await sessaoValida();
  if (admin?.tipo !== "administrador") redirect("/admin/login");

  const { d, u, m } = await searchParams;
  // O "hoje" vem do banco, no fuso de Brasilia — o mesmo `dataDeReferencia` que
  // o Dashboard usa. `resolverPeriodo` é pura e o recebe pronto.
  const periodo = resolverPeriodo(d, await dataDeReferencia());
  const usuario = usuarioDaUrl(u);
  const mes = mesDaUrl(m, periodo.hoje);

  /*
   * Todas de uma vez: nenhuma depende do resultado da outra, e em serie a
   * tela pagaria cada ida ao banco somada. O `Pool` tem cinco conexoes, entao
   * elas entram em fila ali, e nao aqui. O `loading.tsx` ao lado cobre a
   * espera.
   */
  const [
    resumo,
    aparelhos,
    horas,
    sessoes,
    paginas,
    pessoas,
    calendario,
    telas,
    toques,
    mapa,
    videos,
    baixados,
    simulacoesOuNada,
    valoresOuNada,
    interesse,
  ] = await Promise.all([
    resumoDeAcessos(periodo, usuario),
    porAparelho(periodo, usuario),
    porHora(periodo, usuario),
    sessoesDeAcesso(periodo, usuario),
    paginasAbertas(periodo, usuario),
    pessoasComAcesso(),
    calendarioDoMes(mes, usuario),
    usoDasTelas(periodo, usuario),
    toquesMaisFeitos(periodo, usuario),
    mapaDeCalor(periodo, usuario),
    videosAssistidos(periodo, usuario),
    downloads(periodo, usuario),
    // `db/simulacoes.sql` pode faltar no banco, como o `eventos.sql`.
    opcional(resumoDeSimulacoes(periodo, usuario), {
      simulacoes: 0,
      pessoas: 0,
      aporteMedio: 0,
      aporteTotal: 0,
      comInteresse: 0,
    }),
    opcional(porValor(periodo, usuario), []),
    usuario ? interesseDaPessoa(periodo, usuario) : Promise.resolve(null),
  ]);

  const filtros = (
    <FiltrosDeAcesso
      periodo={periodo}
      pessoas={pessoas}
      usuario={usuario}
      hoje={periodo.hoje}
    />
  );

  // Os filtros da URL, para os links desta tela nao apagarem o que foi escolhido.
  const busca = {
    d: periodo.chave !== "hoje" ? periodo.chave : undefined,
    u: usuario ?? undefined,
  };

  const blocoDoCalendario = (
    <Bloco
      titulo="Atividade do mês"
      apoio="Sessões por dia. Quanto mais escuro o dia, mais acesso teve."
    >
      <CalendarioDoMes
        mes={mes}
        dias={calendario}
        hoje={periodo.hoje}
        busca={busca}
      />
    </Bloco>
  );

  // Algum bloco ficou vazio porque `db/eventos.sql` ainda nao entrou aqui.
  const simulacoes = simulacoesOuNada.dado;
  const valoresSimulados = valoresOuNada.dado;
  const semMigracao = [telas, toques, mapa, videos, simulacoesOuNada].some(
    (c) => c.semTabela,
  );

  if (resumo.paginas === 0) {
    return (
      <>
        <CabecalhoDaSecao titulo="Acessos" />
        {filtros}
        <p className="mt-4 animate-surgir rounded-xl border border-zinc-200 bg-white px-5 py-12 text-center text-sm text-neutral-500">
          {/* Duas ausencias diferentes, e a diferenca importa: "ninguem entrou
              terca" é um dado, "nada foi registrado ainda" é uma tela que
              acabou de nascer. Uma frase só para as duas faria quem acabou de
              ligar a medicao achar que ela nao funciona. */}
          {pessoas.length === 0 ? (
            <>
              Nenhum acesso registrado ainda. As visitas ao portal aparecem aqui
              a partir do próximo login — cada tela aberta vira uma linha.
            </>
          ) : (
            <>
              Nenhum acesso em <strong>{periodo.rotulo.toLowerCase()}</strong>
              {usuario && " para esta pessoa"}. Experimente um período maior.
            </>
          )}
        </p>
        {/* O calendario continua: ele tem o proprio recorte, o mes, e é
            justamente onde se ve em que dia houve movimento. */}
        {pessoas.length > 0 && (
          <div className="escalonar mt-4">{blocoDoCalendario}</div>
        )}
      </>
    );
  }

  // Para as barras proporcionais.
  const maiorAparelho = Math.max(...aparelhos.map((a) => a.sessoes));
  const maiorValor = Math.max(1, ...valoresSimulados.map((v) => v.simulacoes));
  const nomeDaPessoa =
    interesse?.nome ?? pessoas.find((p) => p.id === usuario)?.nome ?? "esta pessoa";
  const linkDeSimulacoes = `/admin/simulacoes${
    busca.d || busca.u
      ? `?${new URLSearchParams(
          Object.entries(busca).filter((e): e is [string, string] => Boolean(e[1])),
        ).toString()}`
      : ""
  }`;

  return (
    <>
      <CabecalhoDaSecao titulo="Acessos" />
      {filtros}
      {semMigracao && <AvisoDeMigracao />}

      {/*
       * Com uma pessoa no filtro, o resumo dela vem primeiro: é a pergunta de
       * quem filtrou ("o que interessa a fulano"), e os blocos abaixo sao o
       * detalhe de cada linha dele.
       */}
      {interesse && (
        <div className="escalonar mt-4">
          <Bloco
            titulo={`O que interessa a ${nomeDaPessoa}`}
            apoio={`Em ${periodo.rotulo.toLowerCase()}, pelo que a pessoa abriu, tocou, assistiu, simulou e baixou.`}
          >
            <Interesses
              interesse={interesse}
              telas={telas.dado}
              toques={toques.dado.lista}
              videos={videos.semTabela ? null : videos.dado.pessoas}
              downloads={baixados.dado}
            />
          </Bloco>
        </div>
      )}

      {/* A faixa: larga, baixa e dividida por filetes — a mesma do Dashboard, e
          pelo mesmo motivo. Os quatro numeros se leem numa passada horizontal. */}
      <dl className="mt-4 grid animate-surgir grid-cols-2 divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white sm:grid-cols-4 sm:divide-x">
        <Indicador
          rotulo="Sessões"
          valor={String(resumo.sessoes)}
          apoio={`${resumo.pessoas} ${
            resumo.pessoas === 1 ? "pessoa diferente" : "pessoas diferentes"
          }`}
          destaque
        />
        <Indicador
          rotulo="Tempo médio"
          valor={formatarDuracao(resumo.mediaMs)}
          apoio="por sessão, no mínimo"
        />
        <Indicador
          rotulo="Telas abertas"
          valor={String(resumo.paginas)}
          apoio={
            resumo.sessoes > 0
              ? `${(resumo.paginas / resumo.sessoes).toFixed(1)} por sessão`
              : "—"
          }
        />
        <Indicador
          rotulo="Pelo app instalado"
          valor={String(resumo.instaladas)}
          apoio={`de ${resumo.sessoes} ${
            resumo.sessoes === 1 ? "sessão" : "sessões"
          }`}
        />
      </dl>

      {/* O mes ao lado de dois cortes curtos: o calendario é quadrado, e os
          dois blocos da direita ocupam a altura dele sem esticar nada. */}
      <div className="escalonar mt-4 grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">{blocoDoCalendario}</div>
        <div className="grid content-start gap-4 lg:col-span-5">
          <Bloco
            titulo="Por aparelho"
            apoio="Sessões em cada tipo de tela, pelo que o navegador declara."
          >
            <dl className="divide-y divide-zinc-200 border-t border-zinc-200">
              {aparelhos.map((aparelho) => (
                <LinhaComBarra
                  key={aparelho.dispositivo}
                  rotulo={nomeDoAparelho(aparelho.dispositivo)}
                  valor={aparelho.sessoes}
                  apoio={`${aparelho.paginas} ${
                    aparelho.paginas === 1 ? "tela" : "telas"
                  }`}
                  proporcao={aparelho.sessoes / maiorAparelho}
                />
              ))}
            </dl>
          </Bloco>

          <Bloco
            titulo="Simulações"
            apoio="Aportes simulados no portal no período."
            acessorio={
              <Link
                href={linkDeSimulacoes}
                className="shrink-0 text-xs font-semibold text-marinho hover:underline"
              >
                Ver todas
              </Link>
            }
          >
            {simulacoes.simulacoes === 0 ? (
              <p className="text-xs text-neutral-500">
                Nenhuma simulação no período.
              </p>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-neutral-500">Simulações</dt>
                    <dd className="mt-0.5 text-lg font-bold tabular-nums text-tinta">
                      {simulacoes.simulacoes}
                    </dd>
                    <dd className="text-neutral-400">
                      de {simulacoes.pessoas}{" "}
                      {simulacoes.pessoas === 1 ? "pessoa" : "pessoas"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Pediram contato</dt>
                    <dd className="mt-0.5 text-lg font-bold tabular-nums text-tinta">
                      {simulacoes.comInteresse}
                    </dd>
                    <dd className="text-neutral-400">
                      aporte médio {formatarMoedaCurta(simulacoes.aporteMedio)}
                    </dd>
                  </div>
                </dl>
                <dl className="mt-3 divide-y divide-zinc-200 border-t border-zinc-200">
                  {valoresSimulados.slice(0, 4).map((v) => (
                    <LinhaComBarra
                      key={v.aporte}
                      rotulo={formatarMoeda(v.aporte)}
                      valor={v.simulacoes}
                      apoio={`${v.pessoas} ${v.pessoas === 1 ? "pessoa" : "pessoas"}`}
                      proporcao={v.simulacoes / maiorValor}
                    />
                  ))}
                </dl>
              </>
            )}
          </Bloco>
        </div>
      </div>

      {/*
       * A que horas se entra. Linha inteira porque se le da esquerda para a
       * direita, como a curva de captacao do Dashboard: espremido ao lado de
       * outro bloco, as vinte e quatro barras se encostam.
       *
       * É o bloco com a consequencia mais direta: o portal dispara notificacao,
       * e o horario em que as pessoas ja estao olhando nao é o mesmo em que é
       * comodo agendar o envio.
       */}
      <div className="escalonar mt-4">
        <Bloco
          titulo="Por hora do dia"
          apoio="Quando as telas são abertas, no horário de Brasília."
        >
          <GraficoDeHoras faixas={horas} />
        </Bloco>
      </div>

      {/* As abas e as telas, com o tempo: o que antes era só "quantas vezes
          abriram" agora diz tambem quanto ficaram e ate onde desceram. */}
      <div className="escalonar mt-4">
        <Bloco
          titulo="Telas e abas"
          apoio="Quantas vezes cada uma foi aberta, quanto tempo se passou nela e até onde se rolou."
        >
          <TabelaDeTelas telas={telas.dado} />
        </Bloco>
      </div>

      <div className="escalonar mt-4 grid gap-4 lg:grid-cols-2">
        <Bloco
          titulo="Botões e links mais tocados"
          apoio="O que se toca em cada tela, e por quantas pessoas."
        >
          <ListaDeToques
            lista={toques.dado.lista}
            resumo={toques.dado.resumo}
          />
        </Bloco>

        <Bloco
          titulo="Vídeos"
          apoio="Quanto de cada vídeo foi assistido, sem contar trecho revisto."
        >
          <BlocoDeVideos
            resumo={videos.dado.resumo}
            pessoas={videos.dado.pessoas}
          />
        </Bloco>
      </div>

      <div className="escalonar mt-4">
        <Bloco
          titulo="Mapa de calor"
          apoio="Onde se toca em cada tela, com celular e computador separados."
        >
          {mapa.dado.length === 0 ? (
            <p className="text-xs text-neutral-500">
              Nenhum toque com posição no período.
            </p>
          ) : (
            <MapaDeCalor telas={mapa.dado} />
          )}
        </Bloco>
      </div>

      <div className="escalonar mt-4">
        <Bloco
          titulo="Quem baixou"
          apoio="Documentos, contratos e vídeos da retrospectiva baixados no portal."
          acessorio={
            baixados.dado.length >= TETO_DE_DOWNLOADS ? (
              <span className="shrink-0 text-xs text-neutral-500">
                Mostrando os {TETO_DE_DOWNLOADS} mais recentes
              </span>
            ) : undefined
          }
        >
          <ListaDeDownloads downloads={baixados.dado} />
        </Bloco>
      </div>

      {/*
       * Uma linha por sessao, da mais recente para tras.
       *
       * É o unico bloco da tela que nao agrega: tudo acima soma o periodo, e
       * aqui se olha uma visita de cada vez — que é o que se quer quando alguem
       * pergunta "o que fulano andou vendo".
       */}
      <div className="escalonar mt-4">
        <Bloco
          titulo="Sessões"
          apoio="Cada visita ao portal, da mais recente para trás."
          acessorio={
            sessoes.length >= TETO_DE_SESSOES ? (
              <span className="shrink-0 text-xs text-neutral-500">
                Mostrando as {TETO_DE_SESSOES} mais recentes de {resumo.sessoes}
              </span>
            ) : undefined
          }
        >
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[54rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left">
                  <Cabeca>Pessoa</Cabeca>
                  <Cabeca>Início</Cabeca>
                  <Cabeca numero>Duração</Cabeca>
                  <Cabeca numero>Telas</Cabeca>
                  <Cabeca>Abas</Cabeca>
                  <Cabeca>Aparelho</Cabeca>
                  <Cabeca>Lugar</Cabeca>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {sessoes.map((sessao) => (
                  <LinhaDaSessao key={sessao.id} sessao={sessao} />
                ))}
              </tbody>
            </table>
          </div>
        </Bloco>
      </div>

      {/*
       * Uma linha por tela aberta — o grao mais fino que existe aqui. A tabela
       * de sessoes diz por quais abas a pessoa passou; esta diz a que horas,
       * em que ordem e qual obra: "quem viu as etapas do Mirante", e nao só
       * "quem passou por Obras".
       */}
      <div className="escalonar mt-4">
        <Bloco
          titulo="Telas abertas"
          apoio="Cada tela, da mais recente para trás, com a obra quando há uma."
          acessorio={
            paginas.length >= TETO_DE_PAGINAS ? (
              <span className="shrink-0 text-xs text-neutral-500">
                Mostrando as {TETO_DE_PAGINAS} mais recentes de {resumo.paginas}
              </span>
            ) : undefined
          }
        >
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[44rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left">
                  <Cabeca>Pessoa</Cabeca>
                  <Cabeca>Quando</Cabeca>
                  <Cabeca>Tela</Cabeca>
                  <Cabeca numero>Tempo na tela</Cabeca>
                  <Cabeca>Aparelho</Cabeca>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {paginas.map((pagina) => (
                  <LinhaDaPagina key={pagina.id} pagina={pagina} />
                ))}
              </tbody>
            </table>
          </div>
        </Bloco>
      </div>
    </>
  );
}

function LinhaDaSessao({ sessao }: { sessao: SessaoDeAcesso }) {
  const lugar = lugarDe(sessao);

  return (
    <tr>
      <td className="py-3 pr-4">
        <span className="font-semibold text-tinta">
          {sessao.usuarioNome ?? "—"}
        </span>
      </td>

      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600 tabular-nums">
        <span className="font-medium text-tinta">{sessao.hora}</span>
        <span className="ml-1.5 text-xs text-neutral-400">
          {formatarDataCurta(sessao.dia)}
        </span>
      </td>

      <td className="py-3 pr-4 text-right align-top whitespace-nowrap tabular-nums">
        <span className="font-bold text-tinta">
          {formatarDuracao(sessao.duracaoMs)}
        </span>
        {/*
         * O asterisco de quando o navegador nunca relatou o tempo visivel: ali a
         * duracao é só o intervalo entre a primeira e a ultima tela, e uma
         * sessao de uma tela só aparece como zero. Sem a marca, esse zero lê
         * como "entrou e saiu na hora", que é uma conclusao errada.
         */}
        {!sessao.medido && (
          <span
            className="ml-0.5 cursor-help text-neutral-400"
            title="O navegador não relatou o tempo de tela. O valor é só o intervalo entre a primeira e a última tela aberta."
          >
            *
          </span>
        )}
      </td>

      <td className="py-3 pr-4 text-right align-top font-medium text-neutral-600 tabular-nums">
        {sessao.paginas}
      </td>

      <td className="py-3 pr-4">
        <span className="flex flex-wrap gap-1">
          {sessao.secoes.map((secao) => (
            <span
              key={secao}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[0.6875rem] font-medium whitespace-nowrap text-neutral-600"
            >
              {nomeDaSecao(secao)}
            </span>
          ))}
        </span>
      </td>

      <td className="py-3 pr-4 align-top">
        <span className="flex items-center gap-1.5 whitespace-nowrap text-neutral-600">
          {nomeDoAparelho(sessao.dispositivo)}
          {/* A pastilha só aparece quando é o app instalado: marcar tambem o
              caso comum encheria a coluna de rotulo que nao distingue nada. */}
          {sessao.standalone && (
            <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-marinho">
              app
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs text-neutral-400">
          {[sessao.sistema, sessao.navegador].filter(Boolean).join(" · ") ||
            "—"}
          {sessao.largura ? ` · ${sessao.largura}px` : ""}
        </span>
      </td>

      <td className="py-3 align-top">
        {/* O IP fica no `title`, e nao na coluna: ele responde uma pergunta que
            se faz raramente — "foi mesmo daqui?" — e ocupa largura em todas as
            linhas para isso. Acessivel a um passo, fora do caminho no resto. */}
        <span
          className="whitespace-nowrap text-neutral-600"
          title={sessao.ip ?? undefined}
        >
          {lugar ?? "—"}
        </span>
      </td>
    </tr>
  );
}

/**
 * Uma tela aberta: quem, quando, qual, por quanto tempo.
 *
 * A obra vem resolvida pela consulta quando a rota aponta para uma; fora
 * isso, o que sobra da rota depois da secao aparece miudo ao lado —
 * `/portal/historico` é "Meus aportes" com "historico" do lado, e nao uma
 * linha igual a da aba.
 */
function LinhaDaPagina({ pagina }: { pagina: PaginaAberta }) {
  const sobra = pagina.rota.split("/").slice(2).join("/");

  return (
    <tr>
      <td className="py-3 pr-4">
        <span className="font-semibold text-tinta">
          {pagina.usuarioNome ?? "—"}
        </span>
      </td>

      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600 tabular-nums">
        <span className="font-medium text-tinta">{pagina.hora}</span>
        <span className="ml-1.5 text-xs text-neutral-400">
          {formatarDataCurta(pagina.dia)}
        </span>
      </td>

      <td className="py-3 pr-4">
        <span className="font-medium text-tinta">
          {nomeDaSecao(pagina.secao)}
        </span>
        {pagina.empreendimento ? (
          <span className="ml-1.5 text-neutral-600">
            · {pagina.empreendimento}
          </span>
        ) : (
          sobra && (
            <span className="ml-1.5 text-xs text-neutral-400">{sobra}</span>
          )
        )}
      </td>

      <td className="py-3 pr-4 text-right whitespace-nowrap tabular-nums">
        {/* O traco de quando o navegador nao relatou o tempo desta tela —
            que é o caso normal da ultima tela da visita. Ver `telemetria.tsx`. */}
        {pagina.visivelMs === null ? (
          <span
            className="cursor-help text-neutral-400"
            title="O navegador não relatou o tempo desta tela."
          >
            —
          </span>
        ) : (
          <span className="font-medium text-tinta">
            {formatarDuracao(pagina.visivelMs)}
          </span>
        )}
      </td>

      <td className="py-3">
        <span className="flex items-center gap-1.5 whitespace-nowrap text-neutral-600">
          {nomeDoAparelho(pagina.dispositivo)}
          {pagina.standalone && (
            <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-marinho">
              app
            </span>
          )}
        </span>
      </td>
    </tr>
  );
}
