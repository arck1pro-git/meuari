"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { sair } from "@/app/login/acoes";
import { abrirAba, cliqueSimples, enderecoDaAba, type Aba } from "./abas";
import { SECOES, secaoDoEndereco, type Secao } from "./desktop/secoes";
import {
  IconeInvestimento,
  IconeObra,
  IconePainel,
  IconePerfil,
  IconeSair,
  IconeSimulador,
} from "./icones";

const ICONE: Record<Secao, (props: { className?: string }) => React.ReactNode> =
  {
    visao: IconePainel,
    aportes: IconeInvestimento,
    simular: IconeSimulador,
    obra: IconeObra,
  };

/**
 * A barra lateral do desktop (desde 14/12/2026, por pedido): o simbolo da
 * AMAAN no alto, as quatro secoes — Visao geral, Aportes, Simular e Obra —, cada uma com
 * o icone e o nome embaixo, e a conta no pé.
 *
 * **É peca da mesa, e nao do celular.** Um painel solto, com uma folga de
 * 0,75rem da borda da tela e canto `rounded-lg` (pedido de 18/12/2026: "a
 * sidebar deve ter uma leve margem e rounded-lg e fundo cinza claro"): a pele
 * é a `painel-mesa`, cinza sobre o chao branco no claro. A secao aberta acende
 * num fundo de tinta translucida, com o icone em ouro. Segue o tema claro ou
 * escuro pelas cores `m-*`. Nada aqui reaproveita os atalhos do painel do
 * saldo.
 *
 * No /portal cada item troca a secao no lugar, sem ir ao servidor
 * (`abrirAba`); fora dele é link para o /portal com a secao aberta. Os
 * enderecos sao os das abas do celular — ver `desktop/secoes.ts`.
 *
 * Mora na `Moldura`, entao nao remonta na troca de rota. `fixed`, a altura da
 * tela menos a folga; a `Moldura` abre o recuo (`lg:pl-[6.25rem]`: a largura
 * mais a folga). Abaixo do `lg` ela nao existe.
 */
export function BarraLateral({ nome }: { nome: string }) {
  const rota = usePathname();
  const params = useSearchParams();
  const noPortal = rota === "/portal";
  const acesa = secaoDoEndereco(rota, params.get("aba"));

  function endereco(aba: Aba | null) {
    if (noPortal) return enderecoDaAba(params, aba);
    return aba ? `/portal?aba=${aba}` : "/portal";
  }

  return (
    <aside className="mesa painel-mesa fixed inset-y-3 left-3 z-40 hidden w-[5.5rem] flex-col items-center rounded-lg lg:flex">
      <Link
        href="/portal"
        aria-label="Amaan Invest, visão geral"
        className="mt-5 mb-7 flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 ease-out hover:rotate-[30deg]"
      >
        <Simbolo className="h-9 w-9" />
      </Link>

      <nav aria-label="Seções" className="flex w-full flex-1 flex-col items-center">
        <ul className="flex flex-col items-center gap-1.5">
          {SECOES.map(({ secao, aba, nome: rotulo }) => {
            const Icone = ICONE[secao];
            const ligada = acesa === secao;
            return (
              <li key={secao}>
                <Link
                  href={endereco(aba)}
                  aria-current={ligada ? "page" : undefined}
                  onClick={(evento) => {
                    if (!noPortal || !cliqueSimples(evento)) return;
                    evento.preventDefault();
                    abrirAba(aba, { topo: true });
                  }}
                  className={`group flex w-[4.5rem] flex-col items-center gap-2 rounded-2xl pt-3 pb-2.5 transition-colors duration-150 ${
                    ligada ? "bg-m-tinta/[0.07]" : "hover:bg-m-tinta/[0.04]"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`transition-colors duration-150 [&_svg]:h-5 [&_svg]:w-5 ${
                      ligada
                        ? "text-m-ouro-texto"
                        : "text-m-texto-3 group-hover:text-m-texto"
                    }`}
                  >
                    <Icone />
                  </span>
                  <span
                    className={`text-[0.6875rem] leading-none font-medium transition-colors duration-150 ${
                      ligada
                        ? "text-m-texto"
                        : "text-m-texto-3 group-hover:text-m-texto-2"
                    }`}
                  >
                    {rotulo}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <MenuDaConta nome={nome} />
    </aside>
  );
}

/**
 * O retrato no pé da barra, com o menu da conta: quem entrou, o perfil e o
 * sair. Popover simples, e nao `<dialog>` modal: é uma escolha rapida, que
 * fecha no Esc, no clique fora ou ao escolher.
 */
function MenuDaConta({ nome }: { nome: string }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDoMenu = useId();
  const primeiroNome = nome.split(" ")[0] ?? nome;
  const inicial = primeiroNome.charAt(0).toUpperCase();

  useEffect(() => {
    if (!aberto) return;
    function fora(evento: PointerEvent) {
      if (!caixa.current?.contains(evento.target as Node)) setAberto(false);
    }
    function tecla(evento: KeyboardEvent) {
      if (evento.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    }
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative mb-6">
      <button
        ref={botao}
        type="button"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={idDoMenu}
        aria-label={`Conta de ${nome}`}
        onClick={() => setAberto((atual) => !atual)}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-b from-[#f3e3c3] to-[#c69f67] text-[0.9375rem] font-semibold text-[#1a1208] ring-4 ring-m-painel transition-transform duration-150 ease-out active:scale-95"
      >
        {inicial}
      </button>

      {aberto && (
        <div
          id={idDoMenu}
          role="menu"
          aria-label="Conta"
          className="flutuante-mesa animate-abrir absolute bottom-0 left-full z-50 ml-4 w-64 overflow-hidden rounded-2xl"
        >
          <div className="border-b border-m-tinta/[0.07] px-4 py-3.5">
            <p className="truncate text-sm font-semibold text-m-texto">{nome}</p>
            <p className="mt-0.5 text-[0.8125rem] text-m-texto-2">Investidor</p>
          </div>
          <div className="p-1.5">
            <Link
              role="menuitem"
              href="/perfil"
              onClick={() => setAberto(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-m-texto transition-colors duration-150 hover:bg-m-tinta/[0.06] [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-m-texto-3"
            >
              <IconePerfil />
              Perfil e segurança
            </Link>
            <form action={sair}>
              <button
                role="menuitem"
                type="submit"
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-m-texto transition-colors duration-150 hover:bg-m-tinta/[0.06] [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-m-texto-3"
              >
                <IconeSair />
                Sair da conta
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/*
 * O simbolo da AMAAN, com a conta da LP e dos decks: oito aneis concentricos
 * igualmente espaçados e seis petalas a cada 60 graus — a mesma geometria do
 * simbolo da retrospectiva, parado. Em SVG, e nao o `logo.png`: no tamanho de
 * icone o PNG de 1500px perde os aneis de dentro.
 */
const ANEIS = Array.from({ length: 8 }, (_, i) => 100 * (0.193 + (0.807 * i) / 7));
const PETALA = "M0 0A90.8 90.8 0 0 1 100 0A90.8 90.8 0 0 1 0 0Z";

function Simbolo({ className }: { className: string }) {
  return (
    <svg viewBox="-106 -106 212 212" fill="none" aria-hidden className={className}>
      {ANEIS.map((raio) => (
        <circle
          key={raio}
          r={raio}
          stroke="var(--m-texto)"
          strokeOpacity={0.26}
          strokeWidth={3.2}
        />
      ))}
      {[0, 60, 120, 180, 240, 300].map((angulo) => (
        <path
          key={angulo}
          d={PETALA}
          transform={`rotate(${angulo})`}
          stroke="var(--m-ouro)"
          strokeWidth={6}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
