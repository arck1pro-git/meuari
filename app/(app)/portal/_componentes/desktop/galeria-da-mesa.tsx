"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Foto } from "@/lib/portal/dados";
import { formatarDataCurta } from "@/lib/portal/formato";
import {
  IconeExpandir,
  IconeGaleria,
  IconeSetaDireita,
  IconeSetaEsquerda,
} from "../icones";

/**
 * As fotos da obra na mesa: uma grande, com as setas e o contador por cima, e
 * a fila de miniaturas embaixo. As setas do teclado andam quando o foco esta
 * na galeria. A tela cheia continua sendo a rota `/galeria/<id>`, que serve
 * as duas formas do portal.
 *
 * A grande usa a versao `ampliada` (ver `Foto`): na mesa ela ocupa uns 850px
 * de largura, e a de cartao ficaria mole.
 */
export function GaleriaDaMesa({
  obraId,
  nome,
  fotos,
}: {
  obraId: string;
  nome: string;
  fotos: Foto[];
}) {
  const [indice, setIndice] = useState(0);
  const fila = useRef<HTMLUListElement>(null);
  const total = fotos.length;
  const foto = fotos[Math.min(indice, total - 1)];

  // A miniatura da foto aberta fica sempre a vista na fila.
  useEffect(() => {
    fila.current
      ?.querySelector<HTMLElement>(`[data-indice="${indice}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [indice]);

  if (total === 0 || !foto) {
    return (
      // Sem foto, o vazio acompanha a altura da ficha ao lado, e nao a da
      // foto que nao veio: um quadro de 16:10 vazio seria meia tela de nada.
      <div className="flex h-full min-h-72 flex-col items-center justify-center gap-3 painel-mesa text-m-texto-3">
        <IconeGaleria className="h-7 w-7" />
        <p className="text-sm">Ainda não há fotos desta obra.</p>
      </div>
    );
  }

  const andar = (passo: number) => setIndice((i) => (i + passo + total) % total);

  return (
    <section
      aria-roledescription="carrossel"
      aria-label={`Fotos de ${nome}`}
      onKeyDown={(evento) => {
        if (evento.key === "ArrowLeft") andar(-1);
        else if (evento.key === "ArrowRight") andar(1);
      }}
    >
      <div className="group relative aspect-[16/10] painel-mesa overflow-hidden">
        {/* URL assinada do Storage: o otimizador do Next nao alcanca. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={foto.id}
          src={foto.ampliada}
          alt={foto.nome || `Foto ${indice + 1} de ${nome}`}
          className="animate-mesa-entrar h-full w-full object-cover"
        />

        {/* A legenda: um degradê de baixo para o texto ler sobre qualquer
            foto, e nao uma tarja. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
          <p className="min-w-0 text-sm text-white/90">
            {foto.local && <span className="font-medium">{foto.local.nome}</span>}
            {foto.local && foto.data && <span className="text-white/50"> · </span>}
            {foto.data && (
              <span className="text-white/70">{formatarDataCurta(foto.data)}</span>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <span
              aria-live="polite"
              className="rounded-full bg-black/40 px-3 py-1.5 text-[0.75rem] font-medium text-white/90 backdrop-blur-md"
            >
              {indice + 1} / {total}
            </span>
            {total > 1 && (
              <>
                <BotaoDaFoto rotulo="Foto anterior" onClick={() => andar(-1)}>
                  <IconeSetaEsquerda className="h-4 w-4" />
                </BotaoDaFoto>
                <BotaoDaFoto rotulo="Próxima foto" onClick={() => andar(1)}>
                  <IconeSetaDireita className="h-4 w-4" />
                </BotaoDaFoto>
              </>
            )}
            <Link
              href={`/galeria/${obraId}`}
              aria-label="Ver as fotos em tela cheia"
              title="Tela cheia"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors duration-150 hover:bg-black/60"
            >
              <IconeExpandir className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {total > 1 && (
        <ul
          ref={fila}
          data-lenis-prevent-horizontal
          className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]"
        >
          {fotos.map((miniatura, i) => (
            <li key={miniatura.id} className="shrink-0">
              <button
                type="button"
                data-indice={i}
                aria-label={`Foto ${i + 1}${miniatura.local ? `, ${miniatura.local.nome}` : ""}`}
                aria-current={i === indice ? "true" : undefined}
                onClick={() => setIndice(i)}
                className={`block h-16 w-24 overflow-hidden rounded-xl transition-[opacity,box-shadow] duration-150 ${
                  i === indice
                    ? "opacity-100 ring-2 ring-m-ouro"
                    : "opacity-45 hover:opacity-80"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={miniatura.url}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BotaoDaFoto({
  rotulo,
  onClick,
  children,
}: {
  rotulo: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-[background-color,transform] duration-150 hover:bg-black/60 active:scale-95"
    >
      {children}
    </button>
  );
}
