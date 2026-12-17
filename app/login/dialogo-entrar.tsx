"use client";

import Image from "next/image";
import { useRef } from "react";
import {
  IconeCadeado,
  IconeFechar,
  IconePerfil,
} from "../(app)/portal/_componentes/icones";
import { FormularioLogin } from "./formulario";

/*
 * O id do dialogo, compartilhado entre ele e os botoes que o abrem.
 *
 * A capa tem duas entradas — a do topo, no desktop, e a que fica abaixo do
 * texto, no celular — e elas vivem em pontos distantes da arvore. Um estado de
 * React entre as duas pediria contexto ou subir a capa inteira para o cliente;
 * o `<dialog>` ja é uma peca com estado proprio no DOM, e abri-lo pelo id é a
 * forma que a plataforma oferece. Um dialogo só, dois gatilhos.
 */
const ID = "dialogo-entrar";

/**
 * O botao que abre a entrada. Vive onde o layout precisar.
 *
 * Um icone só, o do perfil, a esquerda do rotulo: ele diz de que porta se trata
 * antes da leitura. Havia um segundo, de seta, no fim — dois icones num botao
 * deste tamanho brigavam pela mesma frase.
 *
 * O ciano saiu do hover: mudar de cor é anunciar outra coisa. Sob o mouse o
 * botao puxa um cinza de nada e responde com a `toque` de todo botao do app —
 * sobe 1px no hover, afunda 1px e encolhe para 98,5% no press. Ja crescia 3%
 * no hover; botao que cresce empurra o olho para fora do texto, e a resposta
 * passou a ser a mesma das telas de dentro.
 *
 * O press tambem escurece um tom (`active:bg-neutral-200`), e por cor, nao por
 * `brightness`: a cor entra na transicao da `toque`, e é ela que continua
 * dizendo "apertou" para quem pediu menos movimento, quando nada se desloca.
 *
 * Foco por `outline` branco, e nao `ring` com afastamento em `tinta`: a faixa
 * do afastamento é pintada, e sobre a luz azul da capa — que nao é `tinta`
 * chapado — ela aparecia como um aro escuro em volta do botao.
 */
export function BotaoEntrar({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        const dialogo = document.getElementById(ID);
        if (dialogo instanceof HTMLDialogElement) dialogo.showModal();
      }}
      className={`toque flex shrink-0 items-center gap-2.5 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-tinta shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)] hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:bg-neutral-200 ${className}`}
    >
      <IconePerfil className="h-4.5 w-4.5 shrink-0 text-marinho" />
      Acessar conta
    </button>
  );
}

/**
 * O formulario de entrada, em folha modal.
 *
 * A entrada deixou de ser uma secao no fim da rolagem: quem chega para entrar
 * nao deveria precisar descobrir que o formulario esta abaixo da dobra. Agora
 * ele abre por cima de tudo, a um toque, de qualquer ponto da pagina.
 *
 * `<dialog>` nativo com `showModal()`, e nao uma `div` por cima: Esc para
 * fechar, foco preso dentro e o resto da pagina inerte, sem escrever nada
 * disso. E ele sobe para a *top layer*, entao ignora o `overflow-hidden` da
 * capa — que, numa `div` comum, recortaria o dialogo.
 *
 * Ele recebe só o `proximo`, que o formulario usa para devolver a pessoa a
 * pagina que ela tentou abrir. O aviso de sessao vencida saiu daqui: ele mora na
 * capa, e mostrar o mesmo texto nos dois lugares o faria aparecer duas vezes na
 * tela — e ser anunciado duas vezes por quem ouve, porque os dois eram
 * `role="status"`.
 */
export function DialogoEntrar({ proximo }: { proximo?: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);

  /*
   * **Ele só abre no clique.**
   *
   * Havia aqui um `useEffect` que o abria na carga quando a URL trazia
   * `expirou` ou `proximo`. O `proximo` derrubava a ideia: o `proxy.ts` o
   * acrescenta em *todo* desvio para o login, e a raiz do site redireciona para
   * `/portal`, que é protegido. Ou seja, **toda primeira visita** chegava em
   * `/login?proximo=/portal` e recebia o modal na cara antes de ler a capa.
   *
   * O recado de sessao vencida, que era o motivo legitimo de abrir sozinho,
   * passou para a propria capa — ver `AvisoDeSessao` em `page.tsx`. Ele é
   * lido sem abrir nada, e a pessoa entra quando quiser.
   */

  return (
    <>
      {/* O nome do dialogo é o proprio titulo (`aria-labelledby`), e nao uma
          copia dele num `aria-label`: uma frase só, num lugar só. */}
      <dialog
        id={ID}
        ref={dialogo}
        aria-labelledby={`${ID}-titulo`}
        // Clique no fundo fecha; dentro do cartao, nao.
        onClick={(evento) => {
          if (evento.target === dialogo.current) dialogo.current?.close();
        }}
        /*
         * Folha que sobe pela base no celular (`mt-auto`, cantos so em cima) e
         * cartao centrado no desktop — o mesmo dialogo, duas formas, porque o
         * polegar alcanca a base e o mouse nao precisa disso. É o desenho da
         * folha de documentos da obra, para as duas superficies do app abrirem
         * do mesmo jeito.
         *
         * `overscroll-contain`: num celular deitado a folha passa da altura da
         * tela e rola por dentro, e sem isto a rolagem que chega ao fim
         * escorria para a capa atras dela.
         */
        className="dialogo-entrar mt-auto mb-0 w-full max-w-md overscroll-contain border-0 bg-white p-0 text-tinta shadow-[0_-12px_40px_-12px_rgba(0,20,73,0.45)] backdrop:bg-tinta/70 backdrop:backdrop-blur-sm open:animate-subir-folha sm:m-auto sm:rounded-[1.75rem] max-sm:rounded-t-[1.75rem]"
      >
        <div className="relative p-7 sm:p-9">
          {/* 44px de alvo, e nao 36: o X é o menor alvo da folha e o que o
              polegar mais erra. A caixa cresceu para fora pelo canto, entao o
              icone fica no mesmo ponto de antes (centro a 38px das bordas). */}
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            aria-label="Fechar"
            className="toque absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 hover:bg-tinta/5 hover:text-tinta focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
          >
            <IconeFechar className="h-4.5 w-4.5" />
          </button>

          {/*
           * O nome abre o cartao: ele fecha o topo do bloco e evita que o branco
           * comece no vazio.
           *
           * Arquivo diferente do da capa, e nao o mesmo com uma classe: o creme
           * do letreiro rende 1,1:1 sobre branco — sumiria. Na versao de fundo
           * claro o creme do "AMAAN" virou a tinta da marca; o ouro do
           * "INCORPORADORA" ficou como é, porque ele lê nos dois fundos.
           */}
          <Image
            src="/logonome-fundo-claro.png"
            alt="Amaan Incorporadora"
            width={1452}
            height={394}
            className="h-8 w-auto"
          />

          <h2
            id={`${ID}-titulo`}
            className="mt-6 text-2xl font-semibold tracking-tight text-tinta"
          >
            Entrar na sua conta
          </h2>

          <FormularioLogin proximo={proximo} />

          {/* Regua fina antes do rodape: separa o que se faz do que se lê, sem
              cobrar mais uma caixa. */}
          <hr className="mt-8 border-t border-tinta/10" />

          <p className="mt-5 flex items-start gap-2.5 text-xs leading-relaxed text-neutral-500">
            <IconeCadeado className="mt-px h-4 w-4 shrink-0 text-marinho" />
            <span>
              Sessão protegida, com expiração automática. Cada conta enxerga
              apenas os próprios contratos e documentos.
            </span>
          </p>
        </div>
      </dialog>
    </>
  );
}
