import type { Metadata } from "next";
import { IconeSimulador } from "@/app/(app)/portal/_componentes/icones";
import { exigirSessao } from "@/lib/auth";
import { getContratosParaSimular } from "@/lib/portal/dados";
import { Simulador } from "./_componentes/simulador";

export const metadata: Metadata = {
  title: "Simulador · Amaan Invest",
};

// Le a sessao e os contratos de quem entrou: nada de resposta guardada.
export const dynamic = "force-dynamic";

/**
 * O simulador de aporte — a tela escura do investidor, em formato de
 * onboarding.
 *
 * Preto, com o azul abrindo no meio e fechando em preto nas bordas, e luzes
 * nos cantos (ver `fundo-simulador` em `globals.css`); por cima, só o titulo
 * no alto e, no meio da tela, uma pergunta de cada vez com o botao embaixo —
 * ver `Simulador`. É a unica tela do investidor que nao é branca, por pedido:
 * a conta do aporte como vitrine, e nao como formulario. Sem grade de fundo:
 * ela competia com o conteudo centrado.
 *
 * Ele simula sobre o que a pessoa ja tem — capital e participacao do proprio
 * contrato —, e nao sobre um cenario em branco. É o que separa um simulador de
 * uma calculadora: aqui a resposta ja é a dela.
 *
 * É secao, como o portal e as obras: a moldura fica de pé e só o miolo troca —
 * ver `SECOES` em `Moldura`. O cabecalho corre em branco aqui, como no
 * painel do saldo.
 */
export default async function SimuladorPage() {
  const sessao = await exigirSessao("/simulador");

  /*
   * Do banco vem só o que é da pessoa: capital e participacao de cada contrato.
   * A tabela de taxas é regra de produto e mora no codigo — ver `TAXAS`, em
   * `lib/portal/simulacao.ts`.
   */
  const contratos = await getContratosParaSimular(sessao.id);

  return (
    /*
     * `-mt-16`: sobe por baixo do cabecalho transparente, como o painel do
     * saldo, para o preto comecar no topo da tela. No desktop a tela mora na
     * folha de canto redondo da `Moldura`, abaixo do topo da mesa, e nao
     * sobe (`lg:mt-0`).
     *
     * `min-h-dvh`: o `body` nao estica ate o pé da tela (o Lenis o deixa com
     * altura automatica), e sem isto o preto acabava onde o conteudo acaba,
     * com branco embaixo. É tambem o que da ao fluxo a tela inteira para
     * centrar cada etapa.
     *
     * `isolate` segura as camadas de luz atras do conteudo.
     */
    <main className="fundo-simulador relative isolate -mt-16 flex min-h-dvh flex-1 flex-col text-white lg:mt-0">
      {/*
       * Coluna de 36rem, esticada ate o pé (`flex-1`): o titulo fica no alto e
       * a etapa ocupa o resto, com o botao no fim. O `pt` devolve os 64px do
       * cabecalho; o `pb` é o respiro do botao ate o pé da tela.
       */}
      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[5.5rem] pb-16 sm:px-8 md:pt-28 lg:pt-14">
        {/* So o titulo, centrado: a tela é a pergunta logo abaixo dele. */}
        <h1 className="animate-surgir text-center text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[2rem]">
          Simulador
        </h1>

        <div className="mt-5 flex flex-1 flex-col">
          {/* `focoInicial`: esta aba existe para receber o valor, entao com
              mouse o campo ja abre focado. No celular, nao — ver o topo do
              `Simulador`. */}
          {contratos.length > 0 ? (
            <Simulador contratos={contratos} tom="escuro" focoInicial />
          ) : (
            /*
             * Sem contrato nao ha o que simular: o simulador projeta sobre
             * capital e participacao existentes, e sem eles a tela viraria uma
             * calculadora de numeros inventados.
             */
            <div className="flex flex-1 animate-surgir flex-col items-center justify-center text-center [animation-delay:60ms]">
              <span
                aria-hidden
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-inset ring-white/15 [&_svg]:h-7 [&_svg]:w-7"
              >
                <IconeSimulador />
              </span>
              <p className="mt-6 max-w-sm text-sm leading-relaxed text-balance text-white/70">
                A simulação parte do seu contrato: capital e participação. Assim que
                o seu primeiro aporte entrar, ela aparece aqui.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
