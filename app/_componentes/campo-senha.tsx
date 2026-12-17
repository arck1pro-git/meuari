"use client";

import { useState } from "react";
import { IconeOlho, IconeOlhoFechado } from "../(app)/portal/_componentes/icones";

/**
 * Um campo de senha com o olho para conferir o que foi digitado.
 *
 * No celular a senha é digitada as cegas, num teclado pequeno, e o erro so
 * aparece depois do envio — "senha incorreta", sem dizer em qual letra. O olho
 * deixa conferir antes. Na troca de senha ele vale mais ainda: sao dois campos
 * que precisam bater, e sem ver nenhum dos dois a pessoa descobre a diferenca
 * pela mensagem de erro.
 *
 * O botao é `type="button"`, para nao enviar o formulario. Ele entra na ordem
 * do Tab logo depois do campo, antes do proximo — é o esperado de um controle
 * colado a ele, e é o que permite usa-lo sem mouse.
 *
 * Quem chama passa as classes do campo **sem margem de cima**: a margem mora
 * na caixa que segura campo e botao juntos, senao o olho centraria contando o
 * espaco de fora.
 *
 * O olho é parte do campo, e nao um botao solto: responde so pela cor, sem o
 * degrau do `toque` — um icone que pula 1px dentro da caixa de texto parece
 * defeito. Em repouso é `neutral-500`, e nao 400: o 400 dá 2,5:1 sobre o
 * branco do campo, abaixo dos 3:1 de icone que carrega sentido.
 */
export function CampoSenha({
  className = "",
  ...campo
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visivel, setVisivel] = useState(false);

  return (
    <span className="relative mt-1.5 flex">
      <input
        {...campo}
        type={visivel ? "text" : "password"}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisivel((atual) => !atual)}
        aria-pressed={visivel}
        aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
        title={visivel ? "Esconder senha" : "Mostrar senha"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-neutral-500 transition-colors duration-150 ease-ui hover:text-marinho focus:outline-none focus-visible:text-marinho focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-inset"
      >
        {visivel ? (
          <IconeOlhoFechado className="h-4.5 w-4.5" />
        ) : (
          <IconeOlho className="h-4.5 w-4.5" />
        )}
      </button>
    </span>
  );
}
