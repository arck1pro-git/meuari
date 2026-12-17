"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { abrirAba, cliqueSimples, enderecoDaAba, lerAba, type Aba } from "../abas";
import { SECOES, secaoDaAba, type Secao } from "./secoes";

/**
 * As quatro secoes da mesa, trocadas no lugar: a pagina ja chega com todas
 * montadas, e esta peca mostra a do `?aba=` e esconde as outras com
 * `hidden`. Sem ir ao servidor e sem esqueleto.
 *
 * `hidden`, e nao o `invisible h-0` das abas do celular: os graficos da mesa
 * medem a largura quando aparecem (`ResizeObserver`), entao nao precisam
 * estar no fluxo escondidos.
 *
 * A secao que entra sobe 6px e aparece em 240ms — só depois da primeira
 * troca, para a carga da pagina nao animar duas vezes.
 */
export function AbasDoDesktop({
  visao,
  aportes,
  simular,
  obra,
}: {
  visao: React.ReactNode;
  aportes: React.ReactNode;
  simular: React.ReactNode;
  obra: React.ReactNode;
}) {
  const params = useSearchParams();
  const aba = lerAba(params.get("aba"));
  const aberta = secaoDaAba(aba);
  const [trocou, setTrocou] = useState(false);
  const primeira = useRef(aberta);

  useEffect(() => {
    if (aberta !== primeira.current) setTrocou(true);
  }, [aberta]);

  const secoes: [Secao, React.ReactNode][] = [
    ["visao", visao],
    ["aportes", aportes],
    ["simular", simular],
    ["obra", obra],
  ];

  return (
    <>
      {secoes.map(([secao, conteudo]) => (
        <section
          key={secao}
          hidden={secao !== aberta}
          aria-label={SECOES.find((s) => s.secao === secao)?.nome}
          className={trocou && secao === aberta ? "animate-mesa-entrar" : undefined}
        >
          {conteudo}
        </section>
      ))}
    </>
  );
}

/**
 * Um link que abre uma secao da mesa no lugar — "Ver extrato", "Abrir obra".
 * O `href` é o da aba, para Ctrl+clique e sem JavaScript tambem chegarem la.
 */
export function LinkDaSecao({
  aba,
  className,
  children,
}: {
  aba: Aba | null;
  className?: string;
  children: React.ReactNode;
}) {
  const params = useSearchParams();
  return (
    <a
      href={enderecoDaAba(params, aba)}
      onClick={(evento) => {
        if (!cliqueSimples(evento)) return;
        evento.preventDefault();
        abrirAba(aba, { topo: true });
      }}
      className={className}
    >
      {children}
    </a>
  );
}
