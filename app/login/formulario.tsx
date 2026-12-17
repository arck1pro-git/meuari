"use client";

import { useActionState, useEffect, useId } from "react";
import { CampoSenha } from "../_componentes/campo-senha";
import { entrar } from "./acoes";

/*
 * O cartao agora é branco, entao o campo precisa de contorno proprio para
 * existir: sem a borda ele sumiria no fundo. `bg-white` explicito, e nao
 * herdado, porque o preenchimento automatico do navegador pinta o fundo do
 * input por conta propria — branco ja é o destino dele.
 *
 * O foco é o azul da marca, o mesmo do resto do app, e nao o anel branco de
 * antes, que so fazia sentido contra o azul do cartao escuro: a borda na cor
 * de acao e um anel suave de 3px, em 140ms — o tempo de campo da casa, igual
 * ao da troca de senha no perfil.
 */
const CLASSE_CAMPO =
  "mt-1.5 w-full rounded-xl border border-tinta/15 bg-white px-3.5 py-2.5 text-sm text-tinta transition-[color,background-color,border-color,box-shadow] duration-[140ms] ease-ui placeholder:text-neutral-400 hover:border-tinta/25 focus:outline-none focus-visible:border-azul focus-visible:ring-[3px] focus-visible:ring-azul/25";

/* O rotulo em maiusculas miudas: com o cartao claro, `text-xs` em cinza ficava
   perto demais do texto de apoio logo acima. O espacejamento é o que separa
   rotulo de frase sem precisar de mais peso. */
const CLASSE_ROTULO =
  "text-[0.6875rem] font-semibold tracking-wider text-neutral-500 uppercase";

export function FormularioLogin({ proximo }: { proximo?: string }) {
  // `useActionState` devolve o que a acao retorna — sem estado proprio nem
  // `fetch` na mao. Quando da certo, a acao redireciona e nada volta.
  const [estado, acao, enviando] = useActionState(entrar, null);
  const idSenha = useId();

  /*
   * Depois de um erro, o foco volta para a senha. O React limpa o formulario
   * quando a acao termina, e o e-mail volta preenchido (ver `EstadoDoLogin`):
   * o que falta redigitar é a senha, e o cursor ja espera nela.
   *
   * So com ponteiro fino. No celular, focar o campo abre o teclado, e o
   * teclado cobre justamente o aviso de erro logo abaixo — a pessoa teria de
   * adivinhar por que voltou.
   */
  useEffect(() => {
    if (!estado?.erro) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.getElementById(idSenha)?.focus();
  }, [estado, idSenha]);

  return (
    <form action={acao} className="mt-6 space-y-4">
      {/* Viaja escondido para a acao decidir o destino depois de entrar. É
          peneirado no servidor: valor de fora nunca vira redirecionamento. */}
      {proximo && <input type="hidden" name="proximo" value={proximo} />}

      <label className="block">
        <span className={CLASSE_ROTULO}>E-mail ou usuário</span>
        <input
          // A `key` muda junto com o valor devolvido para o React montar o
          // campo de novo: `defaultValue` sozinho nao reescreve um input que ja
          // existe, e o campo voltaria vazio depois do erro.
          key={estado?.email ?? ""}
          name="email"
          // `text`, e nao `email`: ha conta identificada por usuario simples, e
          // o `type=email` faz o navegador barrar o envio antes de chegar aqui.
          // O `inputMode` mantem o teclado com @ no celular.
          type="text"
          inputMode="email"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={estado?.email ?? ""}
          className={CLASSE_CAMPO}
        />
      </label>

      {/* O rotulo aponta para o campo por `htmlFor`, e nao o embrulha: o nome
          de um campo embrulhado sai de tudo que o rotulo contem, e aqui isso
          inclui o botao do olho — o leitor de tela dizia "Senha Mostrar
          senha". O do e-mail pode embrulhar, porque nao tem botao dentro. */}
      <div>
        <label htmlFor={idSenha} className={CLASSE_ROTULO}>
          Senha
        </label>
        <CampoSenha
          id={idSenha}
          name="senha"
          required
          autoComplete="current-password"
          className={CLASSE_CAMPO.replace("mt-1.5 ", "")}
        />
      </div>

      {estado?.erro && (
        /* Fundo vermelho palido e contorno da mesma familia: sobre o cartao
           branco, o texto vermelho sozinho seria facil de nao ver — e este é
           justamente o aviso que precisa ser lido antes de tentar de novo. */
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700 ring-1 ring-red-200"
        >
          {estado.erro}
        </p>
      )}

      {/* Marinho que vira azul, com a sombra na cor parada embaixo. É a acao
          principal da tela e a unica area cheia dela — por isso pesa mais que
          os campos.

          O movimento é a `toque` de todo botao (sobe 1px, afunda 1px e 98,5%
          no press). A sombra azul que crescia no hover saiu: era brilho sob
          o cursor, e a `toque` nao anima sombra — ela pularia de uma vez. */}
      <button
        type="submit"
        disabled={enviando}
        className="toque mt-6 flex w-full items-center justify-center rounded-xl bg-marinho px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(0,20,73,0.6)] hover:bg-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2 disabled:opacity-60 disabled:shadow-none"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
