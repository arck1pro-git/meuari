"use client";

import { useSearchParams } from "next/navigation";
import {
  abrirAba,
  cliqueSimples,
  enderecoDaAba,
  idDoAtalho,
  idDoPainel,
  lerAba,
  type Aba,
} from "./abas";
import {
  IconeInvestimento,
  IconeObra,
  IconeRelogio,
  IconeSimulador,
} from "./icones";

/**
 * Os atalhos do painel do saldo, na ordem em que aparecem. O Perfil fica de
 * fora: ele abre pelo cartao do usuario, no cabecalho.
 */
const ATALHOS: {
  /** `null` é o Inicio — a carteira. */
  aba: Aba | null;
  rotulo: string;
  Icone: (props: { className?: string }) => React.ReactNode;
  destaque?: boolean;
}[] = [
  { aba: null, rotulo: "Aportes", Icone: IconeInvestimento },
  { aba: "simular", rotulo: "Simular", Icone: IconeSimulador, destaque: true },
  { aba: "extrato", rotulo: "Extrato", Icone: IconeRelogio },
  { aba: "obras", rotulo: "Obras", Icone: IconeObra },
];

/**
 * Os atalhos do painel do saldo: as abas do /portal.
 *
 * Tocar um atalho troca o que aparece abaixo do painel, no lugar (ver
 * `abas.ts`). "Aportes" é o Inicio — a carteira, com o grafico e os ultimos
 * aportes — e veio da barra do rodape, que saiu: agora as secoes moram todas
 * aqui, numa fileira so. O Perfil nao tem atalho: abre pelo cartao do usuario,
 * no cabecalho, e enquanto ele esta aberto nenhum atalho fica aceso.
 *
 * A aberta fica em branco cheio — a mesma peca da opcao ativa no seletor de
 * empreendimento, logo acima, que é como o painel ja dizia "escolhido". O
 * Simular continua sendo o destaque em ouro quando nao esta aberto.
 *
 * `<a>` com o endereco da aba, e nao `<button>`: a troca é tomada pela pagina
 * no clique simples, mas com Ctrl, com o botao do meio ou sem JavaScript o
 * link abre a mesma aba pelo servidor. `aria-current` diz qual esta aberta, e
 * `aria-controls` aponta para o painel que ele mostra. Tocar a aberta nao faz
 * nada — ela ja esta na tela.
 *
 * A resposta ao ponteiro mora no link inteiro (`toque`): sobe 1px no hover e
 * afunda no press, o mesmo gesto de todo botao do app. Dentro, so a cor
 * responde, no mesmo tempo.
 */
export function AtalhosDaCarteira() {
  const params = useSearchParams();
  const aberta = lerAba(params.get("aba"));

  return (
    <nav
      aria-label="Seções"
      className="mt-9 grid grid-cols-4 gap-2 md:mt-0 md:flex md:shrink-0 md:gap-4"
    >
      {ATALHOS.map(({ aba, rotulo, Icone, destaque }) => {
        const ativa = aba === aberta;

        return (
          <a
            key={rotulo}
            id={idDoAtalho(aba)}
            href={enderecoDaAba(params, aba)}
            aria-controls={idDoPainel(aba)}
            aria-current={ativa ? "true" : undefined}
            onClick={(evento) => {
              if (!cliqueSimples(evento)) return;
              evento.preventDefault();
              abrirAba(aba);
            }}
            className="toque group flex flex-col items-center gap-2 rounded-2xl py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-white md:w-[4.25rem]"
          >
            <span
              className={`flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-[1.125rem] transition-colors duration-150 ease-ui [&_svg]:h-[1.375rem] [&_svg]:w-[1.375rem] ${
                ativa
                  ? "bg-white text-tinta ring-1 ring-white"
                  : destaque
                    ? "bg-ouro text-tinta shadow-[0_12px_28px_-10px_rgba(247,188,5,0.75)]"
                    : "inset-shadow-luz bg-white/[0.07] text-white ring-1 ring-white/10 group-hover:bg-white/[0.12]"
              }`}
            >
              <Icone />
            </span>
            <span
              className={`text-[0.6875rem] transition-colors duration-150 ease-ui ${
                ativa
                  ? "font-semibold text-white"
                  : "font-medium text-white/70 group-hover:text-white"
              }`}
            >
              {rotulo}
            </span>
          </a>
        );
      })}
    </nav>
  );
}
