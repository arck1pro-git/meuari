"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Notificacao } from "@/lib/portal/notificacoes";
import { formatarData } from "@/lib/portal/formato";
import { marcarNotificacoesComoLidas } from "../acoes";
import { IconeCarregando, IconeConfere, IconeSino } from "./icones";
import { usePush } from "./usar-push";

/**
 * O sino e a caixa de notificacoes.
 *
 * Vive num modulo proprio porque é cliente — aberto e fechado, contador,
 * fechamento por Esc —, e o cabecalho que o usa nao precisa ser.
 *
 * Fica na ponta direita do cabecalho, entao a caixa abre ancorada nele mesmo e
 * encosta na borda direita do conteudo.
 */
export function Sino({
  notificacoes,
  tom,
}: {
  notificacoes: Notificacao[];
  /**
   * O chao do cabecalho: `escuro` sobre o painel do saldo, `claro` no resto;
   * `mesa` no topo do desktop, nas cores do tema dele (`m-*`).
   */
  tom: "escuro" | "claro" | "mesa";
}) {
  const [aberta, setAberta] = useState(false);
  // Comeca no que o servidor mandou e zera ao abrir, sem esperar a resposta:
  // o contador é sobre o que a pessoa acabou de ver.
  const [naoLidas, setNaoLidas] = useState(
    () => notificacoes.filter((n) => !n.lida).length,
  );
  const caixa = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora ou apertar Esc — o que se espera de um painel assim.
  useEffect(() => {
    if (!aberta) return;

    const aoClicar = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberta(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberta(false);
    };

    document.addEventListener("mousedown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberta]);

  function alternar() {
    const abrindo = !aberta;
    setAberta(abrindo);

    if (abrindo && naoLidas > 0) {
      setNaoLidas(0);
      // Sem `await`: a marca de leitura é registro, nao impede a caixa de abrir.
      marcarNotificacoesComoLidas().catch(() => {});
    }
  }

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        aria-label={
          naoLidas > 0
            ? `Notificações, ${naoLidas} não lida${naoLidas > 1 ? "s" : ""}`
            : "Notificações"
        }
        aria-haspopup="dialog"
        aria-expanded={aberta}
        onClick={alternar}
        // O mesmo diametro do retrato do outro lado. Sobre o painel escuro é
        // vidro, a mesma linguagem dos atalhos do saldo; sobre o chao claro é
        // um disco branco com fio, a mesma pele dos cartoes. O disco fica nos
        // 40px do retrato; o `alvo-de-toque` estica so o toque a 44px.
        className={`toque alvo-de-toque relative flex h-10 w-10 items-center justify-center rounded-full ring-1 focus:outline-none focus-visible:ring-2 ${
          tom === "escuro"
            ? "inset-shadow-luz bg-white/10 text-white ring-white/15 hover:bg-white/15 focus-visible:ring-white/70 aria-expanded:bg-white/15"
            : tom === "mesa"
              ? "bg-m-painel text-m-texto-2 ring-m-tinta/[0.08] hover:text-m-texto aria-expanded:text-m-texto"
              : "bg-white text-tinta ring-zinc-200 hover:bg-tinta/[0.04] focus-visible:ring-azul aria-expanded:bg-tinta/[0.06]"
        }`}
      >
        {/* O sino de traco, o mesmo desenho do resto do app. Era o 3D da
            familia do foguete — a unica peca com volume e cor propria no
            topo, e por isso a primeira que o olho pegava em qualquer tela. */}
        <IconeSino className="h-5 w-5" />

        {/* O contador é decorativo: o numero ja esta no `aria-label` do botao,
            e repeti-lo faria o leitor de tela dizer duas vezes. Ciano, o
            acento que so aparece sobre fundo escuro — sobre o marinho ele é a
            coisa mais viva da faixa. O anel da cor da faixa recorta o contador
            do botao, em vez de pousar por cima dele. */}
        {naoLidas > 0 && (
          <span
            aria-hidden
            // Na borda do circulo, e nao dentro: dentro ele cobria o desenho
            // do sino, que agora é menor.
            className={`absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.625rem] leading-none font-bold ring-2 ${
              tom === "escuro"
                ? "bg-ciano text-tinta ring-tinta"
                : tom === "mesa"
                  ? "bg-m-ouro text-m-sobre-acao ring-m-chao"
                  : "bg-azul text-white ring-white"
            }`}
          >
            {naoLidas > 9 ? "9+" : naoLidas}
          </span>
        )}
      </button>

      {aberta && (
        <div
          role="dialog"
          aria-label="Notificações"
          /*
           * `data-lenis-prevent`: sem ele a roda do mouse sobre a caixa rolava
           * a pagina por tras, e nao a lista — o Lenis toma toda roda da
           * janela para a rolagem suave, inclusive a de dentro de uma caixa
           * com rolagem propria. `overscroll-contain` faz o mesmo no fim da
           * lista, no dedo e no trackpad: a rolagem para ali, nao escorre para
           * a tela.
           */
          data-lenis-prevent
          /* A largura cede em tela estreita: 20rem fixos, num telefone de
             320px com o respiro do cabecalho, vazavam pela borda esquerda e
             cortavam o comeco de cada titulo. `animate-abrir`: 200ms, o tempo
             de um painel que abre por toque. */
          className="absolute top-full right-0 z-10 mt-2 max-h-[70vh] w-[min(20rem,calc(100vw-2.5rem))] animate-abrir overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-[0_18px_44px_-14px_rgba(0,20,73,0.4)] ring-1 ring-tinta/10"
        >
          <p className="sticky top-0 border-b border-tinta/10 bg-white px-4 py-3 text-sm font-bold text-tinta">
            Notificações
          </p>

          {notificacoes.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-500">
              Nada por aqui ainda.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {notificacoes.map((n) => (
                <li key={n.id}>
                  <Corpo notificacao={n} aoIr={() => setAberta(false)} />
                </li>
              ))}
            </ul>
          )}

          <Interruptor />
        </div>
      )}
    </div>
  );
}

/**
 * Liga e desliga os avisos no aparelho, no pé da caixa.
 *
 * Fica aqui, e nao numa tela de ajustes, porque é onde a pessoa esta quando
 * pensa no assunto: ela abriu as notificacoes. E é por aparelho, nao por conta
 * — a inscricao pertence a este navegador, e o texto diz isso.
 */
function Interruptor() {
  const { estado, ativar, desativar } = usePush();

  // "verificando" nao vira interruptor meio ligado: o pé so aparece quando ha
  // uma resposta.
  if (estado === "verificando") return null;

  /*
   * Sem suporte é quase sempre uma de duas coisas, e as duas tem conserto do
   * lado de quem le — por isso o texto, e nao o silencio:
   *
   * - a pagina esta em `http` (o servidor de desenvolvimento na rede local, por
   *   exemplo). Fora de `localhost`, o navegador nao entrega service worker
   *   nem push sem `https`;
   * - é um iPhone com o site aberto no Safari, e nao pelo icone da tela de
   *   inicio. O iOS so libera push para o app instalado.
   */
  if (estado === "indisponivel") {
    return (
      <PeDosAvisos
        titulo="Avisos indisponíveis aqui"
        texto={
          <>
            No iPhone, abra pelo ícone do app na tela de início. A página
            também precisa estar em <code>https</code>.
          </>
        }
      />
    );
  }

  if (estado === "negado") {
    return (
      <PeDosAvisos
        titulo="Avisos bloqueados"
        texto="Para voltar a receber, libere as notificações deste site nas configurações do navegador."
      />
    );
  }

  const ligado = estado === "ligado";
  const ocupado = estado === "ligando";

  const situacao = ocupado
    ? "Ativando…"
    : estado === "erro"
      ? "Não deu certo. Toque para tentar de novo."
      : ligado
        ? "Ligados neste aparelho."
        : "Desligados neste aparelho.";

  return (
    <div className="sticky bottom-0 border-t border-tinta/10 bg-white p-1.5">
      {/*
       * **A linha inteira é o interruptor.** Antes o toque valia so no trilho
       * de 24px, e o texto ao lado era um `span` que nao respondia — dois
       * alvos que pareciam um. Agora icone, texto e trilho sao um botao so,
       * com `role="switch"`: o nome vem do titulo (`aria-labelledby`) e o
       * estado escrito, da linha de baixo (`aria-describedby`).
       *
       * A linha responde por cor, como as linhas de lista do app: `nevoa` no
       * hover e um grau abaixo no press — no celular nao ha hover nem o realce
       * do WebKit, e é o press que diz que o toque pegou.
       */}
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-labelledby="avisos-titulo"
        aria-describedby="avisos-situacao"
        disabled={ocupado}
        onClick={() => (ligado ? desativar() : ativar())}
        className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-120 ease-ui hover:bg-nevoa hover:duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-inset active:bg-nevoa-funda active:duration-90 disabled:cursor-progress"
      >
        {/* O sino acende junto: marinho quando os avisos chegam, cinza quando
            nao. A cor fica na pastilha, e nao no texto. */}
        <span
          aria-hidden
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-180 ease-ui [&_svg]:h-4 [&_svg]:w-4 ${
            ligado ? "bg-marinho/[0.08] text-marinho" : "bg-nevoa text-neutral-500"
          }`}
        >
          <IconeSino />
        </span>

        <span className="min-w-0 flex-1">
          <span
            id="avisos-titulo"
            className="block text-sm font-semibold text-tinta"
          >
            Avisos neste aparelho
          </span>
          <span
            id="avisos-situacao"
            className={`mt-0.5 block text-xs ${
              estado === "erro" ? "text-red-600" : "text-neutral-500"
            }`}
          >
            {situacao}
          </span>
        </span>

        {/*
         * O trilho: 28×48px, `zinc-300` desligado e `marinho` ligado, um grau
         * mais forte no hover da linha. O botao de 24px desliza 20px em 180ms
         * na curva de toque (`ease-ui`), e no press estica 4px na direcao em
         * que vai andar — `scale` com a origem no lado parado, os numeros do
         * interruptor da skill de taste. So `translate` e `scale` animam.
         *
         * Dentro do botao: o ✓ marinho quando ligado, que aparece crescendo de
         * 70% em 160ms; e, enquanto o navegador pede a permissao, o
         * circulo girando no lugar dele — em vez de o interruptor so ficar
         * apagado, sem dizer que esta trabalhando.
         */}
        <span
          aria-hidden
          className={`relative h-7 w-12 shrink-0 rounded-full shadow-[inset_0_1px_2px_rgb(0_20_73/0.12)] transition-colors duration-180 ease-ui ${
            ligado
              ? "bg-marinho group-hover:bg-azul"
              : "bg-zinc-300 group-hover:bg-zinc-400"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-marinho shadow-[0_1px_3px_rgb(0_20_73/0.3)] transition-[translate,scale] duration-180 ease-ui group-active:duration-90 motion-safe:group-active:scale-x-[1.17] ${
              ligado ? "origin-right translate-x-5" : "origin-left"
            }`}
          >
            {ocupado ? (
              <IconeCarregando className="h-3 w-3 animate-spin text-neutral-500" />
            ) : (
              <IconeConfere
                className={`h-3 w-3 transition-[opacity,scale] duration-160 ease-ui ${
                  ligado ? "scale-100 opacity-100" : "scale-70 opacity-0"
                }`}
              />
            )}
          </span>
        </span>
      </button>

      {/* O erro tambem vai para quem ouve. A regiao viva existe sempre, fora
          do botao, e o texto entra nela: um `aria-live` que nasce junto com o
          texto nem sempre é anunciado. */}
      <span aria-live="polite" className="sr-only">
        {estado === "erro" ? "Não deu certo ativar os avisos. Tente de novo." : ""}
      </span>
    </div>
  );
}

/**
 * O pé da caixa quando nao ha interruptor a mostrar — avisos bloqueados ou
 * indisponiveis neste navegador. Mesmo desenho da linha do interruptor
 * (pastilha do sino, titulo e linha de apoio), para o pé ser uma peca só em
 * qualquer estado; o texto diz o conserto, que esta do lado de quem le.
 */
function PeDosAvisos({
  titulo,
  texto,
}: {
  titulo: string;
  texto: React.ReactNode;
}) {
  return (
    <div className="sticky bottom-0 flex items-start gap-3 border-t border-tinta/10 bg-white px-4 py-3.5">
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nevoa text-neutral-500 [&_svg]:h-4 [&_svg]:w-4"
      >
        <IconeSino />
      </span>
      <p className="min-w-0 text-xs leading-relaxed text-neutral-500">
        <span className="block text-sm font-semibold text-tinta">{titulo}</span>
        {texto}
      </p>
    </div>
  );
}

/**
 * Quando chegou, do jeito que se pergunta: "Hoje", "Ontem", "há 3 dias".
 *
 * Numa caixa de avisos a pergunta é "isto é novo?", e `20/10/2026` obriga a
 * lembrar que dia é hoje para responder. Passada uma semana a data volta a ser
 * o melhor rotulo — "há 23 dias" pede uma conta que a data ja faz.
 *
 * O relogio do aparelho aqui é seguro: a caixa so existe depois do toque no
 * sino, entao nao ha HTML do servidor com que o resultado precise bater.
 */
function quando(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const agora = new Date();
  const hoje = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const dias = Math.round((hoje - Date.UTC(ano, mes - 1, dia)) / 86_400_000);

  if (dias <= 0) return "Hoje";
  if (dias === 1) return "Ontem";
  if (dias < 7) return `há ${dias} dias`;
  return formatarData(iso);
}

/** Com link vira `<Link>`; sem link, texto. Nao inventa clique que nao leva a lugar nenhum. */
function Corpo({
  notificacao,
  aoIr,
}: {
  notificacao: Notificacao;
  aoIr: () => void;
}) {
  const conteudo = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-tinta">
          {notificacao.titulo}
        </span>
        {/* `neutral-500`: o 400 dá 2,5:1 sobre branco, e texto de 12px pede
            4,5:1. */}
        <time
          dateTime={notificacao.data}
          title={formatarData(notificacao.data)}
          className="shrink-0 text-xs text-neutral-500 tabular-nums"
        >
          {quando(notificacao.data)}
        </time>
      </span>
      {notificacao.corpo && (
        <span className="mt-1 block text-sm leading-relaxed text-neutral-600">
          {notificacao.corpo}
        </span>
      )}
    </>
  );

  // O ponto marca o que chegou desde a ultima visita.
  const marca = !notificacao.lida && (
    <span
      aria-hidden
      className="absolute top-4 left-1.5 h-1.5 w-1.5 rounded-full bg-azul"
    />
  );

  if (notificacao.url) {
    // O foco tinha so o fundo de 5% — quase nada para quem navega pelo
    // teclado. Agora é o anel de todo controle, por dentro (`inset`), porque a
    // linha encosta nas bordas da caixa, que corta o que passar delas.
    return (
      <Link
        href={notificacao.url}
        onClick={aoIr}
        className="relative block px-4 py-3 pl-5 transition-colors duration-120 ease-ui hover:bg-tinta/5 hover:duration-150 focus:outline-none focus-visible:bg-tinta/5 focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-inset active:bg-tinta/[0.08] active:duration-90"
      >
        {marca}
        {conteudo}
      </Link>
    );
  }

  return (
    <div className="relative px-4 py-3 pl-5">
      {marca}
      {conteudo}
    </div>
  );
}
