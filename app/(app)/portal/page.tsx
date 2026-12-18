import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { exigirSessao } from "@/lib/auth";
import { ehCelular } from "@/lib/portal/aparelho";
import { apurarPosicao, montarHistorico } from "@/lib/portal/calculo";
import {
  dataDeReferencia,
  getAportes,
  getContratosParaSimular,
  getEmpreendimentosBasicos,
  getObra,
  getRecebimentosLancados,
} from "@/lib/portal/dados";
import { formatarMoeda, formatarPercentual } from "@/lib/portal/formato";
import { COOKIE_DO_FUNDADOR, estadoDoFundador } from "@/lib/portal/fundador";
import { comVideoDoFundador } from "@/lib/portal/fundador-video";
import { montarRecebimentos } from "@/lib/portal/recebimentos";
import {
  anoDaRetrospectiva,
  pedidoDeRetrospectiva,
} from "@/lib/portal/retrospectiva";
import {
  AtalhoDaRetrospectiva,
  RetrospectivaDoAno,
} from "./_componentes/retrospectiva-do-ano";
import { AbaAporte } from "./_componentes/aba-aporte";
import { MensagemDoFundador } from "./_componentes/mensagem-do-fundador";
import {
  EsqueletoDaAba,
  ObrasDaAba,
  PerfilDaAba,
} from "./_componentes/abas-com-dados";
import { AreaDasAbas, VoltarDoPerfil } from "./_componentes/abas-do-portal";
import { CartaoDeNotificacoes } from "./_componentes/cartao-notificacoes";
import { Extrato } from "./_componentes/extrato";
import { IconeSimulador } from "./_componentes/icones";
import { PainelDaCarteira } from "./_componentes/painel-carteira";
import { MesaDoDesktop } from "./_componentes/painel-do-desktop";
import { PastilhaDeIcone } from "./_componentes/ui";
import { Simulador } from "@/app/(app)/simulador/_componentes/simulador";

export const metadata: Metadata = {
  title: "Meus aportes · Amaan Invest",
};

// Tudo vem do banco a cada visita, e a sessao decide de quem sao os dados.
export const dynamic = "force-dynamic";

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{
    e?: string;
    retrospectiva?: string;
  }>;
}) {
  // Nao confio so no `proxy.ts`: a guarda tambem vive aqui, junto de quem le os
  // dados. Ver o comentario em `exigirSessao`.
  const sessao = await exigirSessao("/portal");

  const [
    {
      e: escolhido,
      retrospectiva: parametroDeRetrospectiva,
    },
    referencia,
    todosOsAportes,
    empreendimentos,
    todosOsLancados,
    paraSimular,
    celular,
  ] = await Promise.all([
    searchParams,
    dataDeReferencia(),
    getAportes(sessao.id),
    /*
     * Só id e nome: o seletor, o filtro e a aba Obras nao precisam de mais. A
     * obra do painel do desktop vem inteira de `getObra`, logo abaixo; a
     * versao completa desta consulta assinava as fotos de todas as obras para
     * ninguem ver.
     */
    getEmpreendimentosBasicos(sessao.id),
    getRecebimentosLancados(sessao.id),
    /*
     * O simulador projeta sobre o contrato da propria pessoa — capital e
     * participacao. É a mesma consulta que a rota /simulador faz.
     */
    getContratosParaSimular(sessao.id),
    ehCelular(),
  ]);

  /*
   * O filtro sai da URL, e por isso é validado contra os empreendimentos desta
   * pessoa: id de outro investidor, ou inventado, simplesmente nao é encontrado
   * e a tela volta ao consolidado — nunca mostra dado alheio nem quebra.
   */
  const selecionado =
    empreendimentos.find((emp) => emp.id === escolhido)?.id ?? null;

  const aportes = selecionado
    ? todosOsAportes.filter((a) => a.empreendimentoId === selecionado)
    : todosOsAportes;

  /*
   * Credito sem empreendimento é *geral*: entra no consolidado e fica de fora
   * do filtro, porque nao ha como atribui-lo. Os lancamentos anteriores a esta
   * coluna nasceram assim.
   */
  const lancados = selecionado
    ? todosOsLancados.filter((l) => l.empreendimentoId === selecionado)
    : todosOsLancados;

  const posicao = apurarPosicao(aportes, referencia);
  const historico = montarHistorico(aportes);

  /*
   * As duas modalidades sao contratos diferentes, e cada uma tem o seu grafico
   * (pedido de 18/12/2026): a linha do `final`, com o saldo que cresce, e as
   * barras do `mensal`, com o que caiu na conta. Quem tem as duas escolhe num
   * seletor no canto do grafico, no celular e na mesa. A linha é só dos
   * contratos `final`: o capital do `mensal` nao entra nela.
   */
  const temFinal = aportes.some((a) => a.modalidade === "final");
  const temMensal = aportes.some((a) => a.modalidade === "mensal");
  const serieDoFinal = !temFinal
    ? null
    : temMensal
      ? (apurarPosicao(
          aportes.filter((a) => a.modalidade === "final"),
          referencia,
        )?.serie ?? null)
      : (posicao?.serie ?? null);
  // So o que foi lancado no /admin: o portal nao projeta credito nenhum.
  const recebimentos = montarRecebimentos(referencia, lancados);

  /*
   * O resultado da pessoa vem de dois regimes que nao se somam sozinhos: o que
   * fica retido no saldo (modalidade `final`) e o que é creditado todo dia 17
   * (modalidade `mensal`). Cada um é apurado no seu proprio modulo; aqui eles se
   * juntam uma unica vez, para o cartao de cima mostrar um numero so.
   */
  const rendimento =
    (posicao?.rendimentoAcumulado ?? 0) + recebimentos.totalPago;
  const rentabilidade =
    posicao && posicao.totalAportado > 0
      ? rendimento / posicao.totalAportado
      : 0;

  /*
   * A obra da mesa do desktop — o resumo da Visao geral e a secao Obra: a do
   * recorte, ou a primeira.
   *
   * **Num celular ela nem é buscada**, e a mesa nem é montada: o servidor
   * nao sabe a largura da tela, mas sabe o aparelho pelo `User-Agent`
   * (`ehCelular`), e tela de celular nunca chega ao `lg`. Tablet e
   * computador recebem as duas formas e o CSS escolhe.
   */
  const idDaObra = selecionado ?? empreendimentos[0]?.id;
  const obra = !celular && idDaObra ? await getObra(sessao.id, idDaObra) : null;

  /*
   * A retrospectiva do ano: so entre 17/12 e 17/01, pela data do banco (o
   * fuso de Brasilia), ou quando o endereco pede (`?retrospectiva`, para rever
   * o ultimo ano fechado; `?retrospectiva=previa`, so em desenvolvimento, para
   * ver o ano em curso antes do dia 17). Fora disso a consulta nem acontece.
   * Quem decide se a pessoa ja viu é o aparelho — ver `Retrospectiva`.
   */
  const retrospectiva = pedidoDeRetrospectiva(
    referencia,
    parametroDeRetrospectiva,
    process.env.NODE_ENV !== "production",
  );

  /*
   * A mensagem do fundador, o video num botao flutuante no canto (pedido de
   * 17/12/2026): na epoca da retrospectiva, um balao avisa por 4 s que ha
   * uma mensagem, ate a pessoa abrir o video. Quem ja abriu tem o cookie, e
   * o balao nao volta. `?fundador` abre o video na chegada. O video vem do
   * Storage, e só na epoca se pergunta por ele. Ver `lib/portal/fundador.ts`
   * e `MensagemDoFundador`.
   */
  const mensagemDoFundador = await comVideoDoFundador(
    estadoDoFundador(
      anoDaRetrospectiva(referencia),
      (await cookies()).get(COOKIE_DO_FUNDADOR)?.value,
    ),
  );

  /*
   * O que o dinheiro fez, para o painel do saldo do celular. `null` quando a
   * carteira esta vazia: sem aporte nao ha rendimento, participacao nem
   * periodo para contar.
   */
  const resultado = posicao && {
    participacao: formatarPercentual(posicao.participacaoMensal),
    rendimento: `+${formatarMoeda(rendimento)}`,
    rentabilidade: formatarPercentual(rentabilidade),
    // A serie comeca no mes do primeiro aporte, entao o tamanho dela é o
    // numero de meses que a posicao cobre.
    meses: posicao.serie.length,
    subiu: rendimento >= 0,
  };

  /** O empreendimento do filtro, para o extrato dizer de qual é a lista. */
  const filtrado = selecionado
    ? empreendimentos.find((emp) => emp.id === selecionado)
    : undefined;

  return (
    /*
     * Largura inteira, e nao mais uma coluna de 64rem centrada.
     *
     * O `mx-auto max-w-5xl` prendia tudo no meio: com a barra lateral fora, a
     * tela larga passou a ter espaco de verdade, e mante-lo faria sobrar
     * margem dos dois lados para nada. O `px` continua — sem ele o texto
     * encosta na borda do monitor —, e o cabecalho usa o mesmo, entao o
     * retrato e o sino se alinham com as bordas dos cartoes.
     */
    /*
     * O chao branco vem da `Moldura`, o mesmo em todas as telas de dentro; os
     * cartoes se separam dele pelo cinza bem claro, sem borda (`superficie`).
     */
    <main className="w-full flex-1 pb-12">
      {/*
       * Primeiro no documento, mas nao no fluxo: o cartao é `fixed` e paira
       * sobre a tela. Fica aqui em cima porque esta ordem é a que o leitor de
       * tela segue, e o convite deve ser a primeira coisa anunciada para quem
       * ainda nao decidiu. Ele mesmo se esconde depois — ver o componente.
       */}
      <CartaoDeNotificacoes />

      {/* Por cima de tudo quando abre — é um `<dialog>` modal —, e fora do
          caminho do resto: chega por streaming, sem segurar a carteira. */}
      {retrospectiva && (
        <Suspense fallback={null}>
          <RetrospectivaDoAno
            usuarioId={sessao.id}
            nome={sessao.nome}
            pedido={retrospectiva}
          />
        </Suspense>
      )}

      {/*
       * **Duas telas, uma pagina.** Abaixo do `lg` é a carteira do celular;
       * do `lg` em diante, a mesa do desktop (`MesaDoDesktop`), um desenho
       * à parte que nao reaproveita peca nenhuma do celular, por pedido
       * (14/12/2026). Os dados sao buscados uma vez e servem as duas; a que
       * nao cabe na tela fica `hidden`. Num celular a mesa nem é montada.
       */}
      <div className="lg:hidden">
        {/*
         * O saldo, de borda a borda, na faixa escura que continua o cabecalho.
         * Fora do `px` do resto da tela: ela vai ate a beira, e quem recua o
         * proprio conteudo é ela. Ver `PainelDaCarteira`.
         */}
        <PainelDaCarteira
          saldo={formatarMoeda(posicao?.saldoAtual ?? 0)}
          // `null` quando a carteira esta vazia: sem aporte nao ha rendimento,
          // participacao nem periodo para contar, e o painel troca de texto.
          resultado={resultado}
          empreendimentos={empreendimentos}
          selecionado={selecionado}
        />

        {/*
         * O resto sobe por cima da borda redonda da faixa (`-mt-8`): é o degrau
         * que separa o painel do conteudo sem uma linha, e que da a tela a
         * sensacao de camadas. `relative` para os cartoes pintarem por cima da
         * faixa, que vem antes no documento.
         */}
        <div className="relative -mt-8 px-5 sm:px-8">
          {/*
           * **O miolo troca no lugar.** Os atalhos do painel (Aportes, Simular,
           * Extrato, Obras) sao abas: tocar um mostra a aba dele aqui embaixo,
           * sem ir ao servidor e sem o esqueleto de carregamento, e o painel do
           * saldo fica parado em cima. "Aportes" é o Inicio. O Perfil é a
           * quinta aba, aberta pelo cartao do usuario no cabecalho. As cinco
           * pecas ja chegam montadas; ver `AreaDasAbas` e `abas.ts`.
           *
           * Sem titulo nem descricao nas abas, por pedido: cada uma abre direto
           * no proprio conteudo — o simulador, o total do extrato, a capa da
           * obra —, e esse primeiro cartao sobe sobre a borda do painel escuro
           * (`-mt-8` acima), como o cartao do Inicio. Só o Perfil abre com
           * `pt-12`: o "Voltar" dele é texto solto, que nasceria por cima do
           * escuro.
           */}
          <AreaDasAbas
            inicio={
              <AbaAporte
                historico={historico}
                recebimentos={recebimentos}
                /*
                 * O grafico do cartao segue a modalidade do que a pessoa tem em
                 * mãos. No `final` o resultado fica retido e o saldo sobe: o
                 * que conta é o progresso, mes a mes. No `mensal` ele cai na
                 * conta todo dia 17, e ai o que conta é o credito de cada mes.
                 * Com as duas, o cartao ganha o seletor Final | Mensal.
                 */
                serie={serieDoFinal}
                temMensal={temMensal}
                // `AAAA-MM` do fuso do banco, e nao do navegador: é o mesmo
                // relogio que decide os creditos.
                competenciaAtual={referencia.slice(0, 7)}
                // O "Ver tudo" abre a aba Extrato, no mesmo recorte. O endereco
                // é o da aba, para Ctrl+clique e sem JavaScript tambem chegarem
                // la.
                verTudoHref={
                  selecionado
                    ? `/portal?e=${selecionado}&aba=extrato`
                    : "/portal?aba=extrato"
                }
                /*
                 * O "Ver retrospectiva", entre o grafico e os ultimos aportes
                 * (pedido de 16/12/2026). Só na epoca dela, e só quando ha o
                 * que ver: a mesma consulta da animacao, uma vez por
                 * requisicao. Chega por streaming, como ela.
                 */
                retrospectiva={
                  retrospectiva && (
                    <Suspense fallback={null}>
                      <AtalhoDaRetrospectiva
                        usuarioId={sessao.id}
                        pedido={retrospectiva}
                      />
                    </Suspense>
                  )
                }
              />
            }
            simular={
              <div className="mx-auto max-w-2xl">
                {paraSimular.length > 0 ? (
                  <Simulador contratos={paraSimular} />
                ) : (
                  /*
                   * Sem contrato nao ha o que simular: o simulador projeta
                   * sobre capital e participacao existentes, e sem eles a tela
                   * viraria uma calculadora de numeros inventados.
                   */
                  <div className="superficie flex flex-col items-center rounded-3xl px-6 py-10 text-center md:rounded-[20px]">
                    <PastilhaDeIcone tamanho="grande">
                      <IconeSimulador />
                    </PastilhaDeIcone>
                    <p className="mt-5 max-w-sm text-sm leading-relaxed text-balance text-neutral-500">
                      A simulação parte do seu contrato: capital e
                      participação. Assim que o seu primeiro aporte entrar, ela
                      aparece aqui.
                    </p>
                  </div>
                )}
              </div>
            }
            extrato={
              // Coluna de 48rem, a mesma da rota do extrato: as linhas tem tres
              // pecas — o que, de onde, quanto —, e esticadas o valor ia parar
              // longe do nome dele.
              <div className="mx-auto max-w-3xl">
                <Extrato aportes={aportes} filtrado={filtrado} titulos="aba" />
              </div>
            }
            obras={
              // Sem titulo: o nome de cada obra, logo abaixo da capa, é o
              // titulo. As obras seguem o recorte do painel — a escolhida, ou
              // todas no "Todos".
              <div className="mx-auto max-w-6xl">
                <Suspense fallback={<EsqueletoDaAba forma="obras" />}>
                  <ObrasDaAba
                    usuarioId={sessao.id}
                    ids={
                      selecionado
                        ? [selecionado]
                        : empreendimentos.map((emp) => emp.id)
                    }
                  />
                </Suspense>
              </div>
            }
            perfil={
              // Aberta pelo cartao do usuario no cabecalho, e nao por um atalho:
              // por isso é a unica com "Voltar".
              <div className="mx-auto max-w-2xl pt-12">
                <VoltarDoPerfil />
                <Suspense fallback={<EsqueletoDaAba forma="perfil" />}>
                  <PerfilDaAba usuarioId={sessao.id} />
                </Suspense>
              </div>
            }
          />
        </div>
      </div>

      {!celular && (
        <MesaDoDesktop
          posicao={posicao}
          serieDoFinal={serieDoFinal}
          rendimento={rendimento}
          rentabilidade={rentabilidade}
          aportes={aportes}
          historico={historico}
          recebimentos={recebimentos}
          referencia={referencia}
          contratos={
            selecionado
              ? paraSimular.filter((c) => c.empreendimentoId === selecionado)
              : paraSimular
          }
          obra={obra}
          empreendimentos={empreendimentos}
          selecionado={selecionado}
        />
      )}

      {/* A mensagem do fundador, num botao flutuante no canto, nas duas
          formas, ou nada fora da epoca. */}
      <MensagemDoFundador estado={mensagemDoFundador} />
    </main>
  );
}
