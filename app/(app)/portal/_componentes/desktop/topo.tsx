"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { Notificacao } from "@/lib/portal/notificacoes";
import type { Tema } from "@/lib/portal/tema";
import { BotaoValores } from "../botao-valores";
import { IconeLua, IconeSol } from "../icones";
import { Sino } from "../sino";
import { SECOES, secaoDoEndereco, tituloDaRota } from "./secoes";

/*
 * O dia de hoje no fuso do portal, e nao no do servidor (UTC) nem no do
 * navegador: o mesmo relogio em que o resto do portal conta o dia.
 */
const HOJE = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Sao_Paulo",
});

/**
 * O topo do desktop (desde 14/12/2026, por pedido): a linha do titulo, como
 * num app de mesa. A esquerda, o titulo da secao — a saudacao com o nome na
 * Visao geral — e o dia de hoje; a direita, o tema, o olho dos valores e o
 * sino.
 *
 * **Preso no alto ao rolar** (\`sticky\`), na cor do chao com um pouco de
 * transparencia: o tema, o olho e o sino ficam sempre a mao, e o conteudo
 * que passa por baixo nao some de uma vez. Sem fio embaixo (pedido de
 * 18/12/2026: "tira a linha entre o header e o conteudo abaixo"): o topo
 * corre no mesmo chao do conteudo.
 *
 * Nao é o cabecalho do celular: aquele corre sobre o painel do saldo e some
 * ao rolar. Mora na \`Moldura\`, e só existe do \`lg\` em diante.
 */
export function TopoDoDesktop({
  nome,
  saudacao,
  notificacoes,
  tema,
  aoTrocarTema,
}: {
  nome: string;
  saudacao: string;
  notificacoes: Notificacao[];
  tema: Tema;
  aoTrocarTema: (tema: Tema) => void;
}) {
  const rota = usePathname();
  const params = useSearchParams();
  const secao = secaoDoEndereco(rota, params.get("aba"));
  const primeiroNome = nome.split(" ")[0] ?? nome;

  const titulo =
    secao === "visao"
      ? `${saudacao}, ${primeiroNome}`
      : secao
        ? SECOES.find((s) => s.secao === secao)?.nome
        : tituloDaRota(rota);

  return (
    <header className="mesa sticky top-0 z-30 hidden bg-m-chao/85 backdrop-blur-xl lg:block">
      <div className="mx-auto flex h-[4.5rem] max-w-[1360px] items-center justify-between gap-6 px-8">
        <div className="flex min-w-0 items-baseline gap-3">
          <p className="truncate text-[1.375rem] leading-tight font-semibold tracking-[-0.02em] text-m-texto">
            {titulo}
          </p>
          {/* O dia muda a meia-noite: se o servidor e o navegador desenharem
              dos dois lados dela, a diferenca é esperada, e nao erro. */}
          <p
            suppressHydrationWarning
            className="hidden shrink-0 text-[0.8125rem] text-m-texto-3 first-letter:uppercase xl:block"
          >
            {HOJE.format(new Date())}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ChaveDoTema tema={tema} aoTrocar={aoTrocarTema} />
          <BotaoValores tom="mesa" className="h-10 w-10" />
          <Sino notificacoes={notificacoes} tom="mesa" />
        </div>
      </div>
    </header>
  );
}

/**
 * Claro ou escuro: dois segmentos, o sol e a lua, com o aceso por cima. Dois
 * botoes de \`aria-pressed\`, e nao um interruptor só: assim o que cada lado
 * faz esta escrito, e nao se adivinha pelo estado.
 */
function ChaveDoTema({
  tema,
  aoTrocar,
}: {
  tema: Tema;
  aoTrocar: (tema: Tema) => void;
}) {
  const opcoes = [
    { valor: "claro" as const, rotulo: "Tema claro", Icone: IconeSol },
    { valor: "escuro" as const, rotulo: "Tema escuro", Icone: IconeLua },
  ];
  return (
    <div
      role="group"
      aria-label="Tema"
      className="flex h-10 items-center gap-0.5 rounded-full border border-m-tinta/[0.08] bg-m-painel p-1"
    >
      {opcoes.map(({ valor, rotulo, Icone }) => {
        const aceso = tema === valor;
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={aceso}
            aria-label={rotulo}
            title={rotulo}
            onClick={() => {
              if (!aceso) aoTrocar(valor);
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 ${
              aceso
                ? "bg-m-tinta/[0.09] text-m-ouro-texto"
                : "text-m-texto-3 hover:text-m-texto"
            }`}
          >
            <Icone className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}
