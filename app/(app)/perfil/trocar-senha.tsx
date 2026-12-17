"use client";

import { useActionState, useId } from "react";
import { SENHA_MINIMA } from "@/lib/senha";
import { CampoSenha } from "@/app/_componentes/campo-senha";
import { trocarSenha } from "./acoes";

/*
 * O mesmo campo da tela de login: cartao branco, entao a borda é o que faz o
 * campo existir. `bg-white` explicito porque o preenchimento automatico do
 * navegador pinta o fundo por conta propria.
 *
 * No foco, a borda na cor de acao e um anel suave de 3px, os dois em 140ms — o
 * tempo de campo da casa. O anel entra na transicao (`box-shadow`) porque aqui
 * ele é parte do campo, e nao o anel de foco de um botao, que nunca anima.
 */
const CLASSE_CAMPO =
  // Sem `mt`: a margem de cima mora na caixa do `CampoSenha`, que segura o
  // campo e o olho juntos.
  "w-full rounded-xl border border-tinta/15 bg-white px-3.5 py-2.5 text-sm text-tinta transition-[color,background-color,border-color,box-shadow] duration-[140ms] ease-ui placeholder:text-neutral-400 hover:border-tinta/25 focus:outline-none focus-visible:border-azul focus-visible:ring-[3px] focus-visible:ring-azul/25";

const CLASSE_ROTULO =
  "text-[0.6875rem] font-semibold tracking-wider text-neutral-500 uppercase";

/**
 * Trocar a propria senha, dentro do perfil.
 *
 * A conferencia de verdade mora toda no servidor (`trocarSenha`): o que ha aqui
 * é o `required` e o `minLength` do navegador, que sao conveniencia — evitam
 * uma ida ao servidor para dizer o obvio, e nao valem como validacao. Regra que
 * so existe no cliente é regra que nao existe.
 *
 * `autoComplete` nos tres campos, e com os valores que os gerenciadores de
 * senha entendem: sem eles o navegador oferece a senha antiga nos tres, ou nao
 * oferece guardar a nova. `current-password` no primeiro e `new-password` nos
 * outros dois é o par que o padrao define.
 *
 * O rotulo aponta para o campo por `htmlFor`, e nao o embrulha. Embrulhando,
 * o nome do campo era calculado de tudo que o rotulo continha — inclusive o
 * botao do olho, entao o leitor de tela dizia "Senha atual Mostrar senha". A
 * dica do tamanho minimo vai pelo `aria-describedby`: é descricao do campo, e
 * nao parte do nome dele.
 */
export function TrocarSenha() {
  // `useActionState` devolve o que a acao retorna. Sem `useState`, sem `fetch`
  // na mao, e o formulario continua enviando antes de o JavaScript carregar.
  const [estado, acao, enviando] = useActionState(trocarSenha, null);
  const deuCerto = estado !== null && "ok" in estado;
  const id = useId();

  return (
    <form action={acao} className="mt-2 space-y-4">
      <div>
        <label htmlFor={`${id}-atual`} className={CLASSE_ROTULO}>
          Senha atual
        </label>
        <CampoSenha
          id={`${id}-atual`}
          name="atual"
          required
          autoComplete="current-password"
          className={CLASSE_CAMPO}
        />
      </div>

      <div>
        <label htmlFor={`${id}-nova`} className={CLASSE_ROTULO}>
          Senha nova
        </label>
        <CampoSenha
          id={`${id}-nova`}
          name="nova"
          required
          minLength={SENHA_MINIMA}
          autoComplete="new-password"
          aria-describedby={`${id}-dica`}
          className={CLASSE_CAMPO}
        />
        <p id={`${id}-dica`} className="mt-1 text-xs text-neutral-500">
          Pelo menos {SENHA_MINIMA} caracteres.
        </p>
      </div>

      <div>
        <label htmlFor={`${id}-confirmacao`} className={CLASSE_ROTULO}>
          Repita a senha nova
        </label>
        <CampoSenha
          id={`${id}-confirmacao`}
          name="confirmacao"
          required
          minLength={SENHA_MINIMA}
          autoComplete="new-password"
          className={CLASSE_CAMPO}
        />
      </div>

      {/*
       * A resposta chega depois do envio, longe do foco, e quem le por audio
       * precisa ser avisado.
       *
       * O erro usa `role="alert"`, o unico papel que o leitor de tela anuncia
       * com confianca mesmo quando o paragrafo nasce ja com o texto. O sucesso
       * vai por uma regiao `status` que existe desde a montagem e so recebe o
       * texto depois: regiao viva que ja nasce cheia muitas vezes nao é lida.
       * Ela é `sr-only`; a linha visivel, que repete a frase, sai da arvore de
       * acessibilidade para nao ser lida duas vezes.
       *
       * O sucesso em `tinta`, com o ponto verde ao lado: o `verde` rende 3,9:1
       * sobre branco, que só vale para texto grande, e esta linha é miuda. A
       * cor fica no ponto, como no resto do app.
       */}
      <p role="status" className="sr-only">
        {estado && deuCerto
          ? "Senha trocada. As sessões dos outros aparelhos foram encerradas."
          : ""}
      </p>
      {estado &&
        (deuCerto ? (
          <p
            aria-hidden
            className="flex items-start gap-2 text-xs font-medium text-tinta"
          >
            <span
              aria-hidden
              className="mt-[0.3125rem] h-1.5 w-1.5 shrink-0 rounded-full bg-verde"
            />
            Senha trocada. As sessões dos outros aparelhos foram encerradas.
          </p>
        ) : (
          <p role="alert" className="text-xs font-medium text-red-600">
            {estado.erro}
          </p>
        ))}

      {/* A `toque` de todo botao do investidor, e `py-3` para os 44px de alvo
          (com `py-2.5` eram 40). A cor do hover continua sendo a do botao. */}
      <button
        type="submit"
        disabled={enviando}
        className="toque w-full rounded-full bg-marinho px-4 py-3 text-sm font-semibold text-white hover:bg-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2 disabled:cursor-progress disabled:opacity-60"
      >
        {enviando ? "Trocando…" : "Trocar senha"}
      </button>
    </form>
  );
}
