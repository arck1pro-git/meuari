"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ABAS,
  abrirAba,
  cliqueSimples,
  enderecoDaAba,
  ID_DO_CARTAO_DO_USUARIO,
  idDoPainel,
  lerAba,
  type Aba,
} from "./abas";
import { IconeSetaEsquerda } from "./icones";

/**
 * O miolo do /portal: o Inicio e as quatro abas, todos montados, um visivel.
 *
 * **Montados e escondidos, e nao montados quando abrem.** É isso que deixa a
 * troca instantanea: o conteudo de cada aba ja veio do servidor na carga da
 * pagina (Obras e Perfil chegam por streaming, logo depois do resto), e trocar
 * é so mostrar outra. De quebra cada aba guarda o proprio estado — o simulador
 * no meio de uma conta continua ali quando a pessoa volta.
 *
 * **Escondida com altura zero, e nao com `display: none`.** O carrossel de
 * fotos e os graficos medem a propria largura; com `display: none` eles
 * mediriam zero e chegariam tortos ao abrir. Com `h-0 overflow-hidden` a aba
 * fechada tem a largura certa e nenhuma altura. `invisible` e `inert` a tiram
 * da vista, do Tab e do leitor de tela.
 *
 * **A entrada.** Na carga, cada bloco entra com a cascata de sempre. Depois da
 * primeira troca, a aba que aparece entra inteira de uma vez — opacidade e 6px,
 * em 200ms, o tempo de painel da skill de taste —, e as cascatas de dentro
 * ficam paradas (`data-sem-entrada`, ver `globals.css`): repetidas a cada
 * troca, elas fariam a tela demorar quase um segundo para assentar, e trocar de
 * aba tem de parecer imediato.
 */
export function AreaDasAbas(paineis: Record<"inicio" | Aba, React.ReactNode>) {
  const aba = lerAba(useSearchParams().get("aba"));

  /*
   * "Ja houve troca nesta visita?" — guardado como estado derivado da aba
   * anterior, o desenho que o React recomenda para reagir a uma prop que
   * mudou sem efeito nem re-render extra.
   */
  const [vista, setVista] = useState(aba);
  const [trocou, setTrocou] = useState(false);
  if (vista !== aba) {
    setVista(aba);
    setTrocou(true);
  }

  return (
    <>
      {([null, ...ABAS] as const).map((nome) => {
        const aberta = nome === aba;
        return (
          <div
            key={nome ?? "inicio"}
            id={idDoPainel(nome)}
            inert={!aberta}
            data-sem-entrada={trocou ? "" : undefined}
            className={
              aberta
                ? trocou
                  ? "animate-trocar-aba"
                  : undefined
                : "invisible h-0 overflow-hidden"
            }
          >
            {paineis[nome ?? "inicio"]}
          </div>
        );
      })}
    </>
  );
}

/**
 * O "Voltar" da aba Perfil — a unica sem atalho no painel. Ela abre pelo
 * cartao do usuario no cabecalho, e com ela aberta nenhum atalho fica aceso;
 * sem este link, a volta ao Inicio seria adivinhar que o "Aportes" faz isso.
 *
 * A mesma peca do "Voltar" das telas — link de texto, so a cor responde —, so
 * que fecha a aba em vez de navegar. Ao fechar, o foco volta ao cartao do
 * usuario, que abriu a aba: o "Voltar" some junto com ela, e sem isso o foco
 * cairia no `body`.
 *
 * `<a>` com o endereco do Inicio, e nao `<button>`: sem JavaScript, ou com Ctrl
 * apertado, ele continua sendo um link que funciona.
 */
export function VoltarDoPerfil() {
  const params = useSearchParams();

  return (
    <a
      href={enderecoDaAba(params, null)}
      onClick={(evento) => {
        if (!cliqueSimples(evento)) return;
        evento.preventDefault();
        abrirAba(null, { focar: ID_DO_CARTAO_DO_USUARIO });
      }}
      className="alvo-de-toque relative inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-marinho transition-colors duration-120 ease-ui hover:text-azul hover:duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
    >
      <IconeSetaEsquerda className="h-4 w-4" />
      Voltar
    </a>
  );
}
