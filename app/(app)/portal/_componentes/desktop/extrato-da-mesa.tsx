"use client";

import { useState } from "react";

/**
 * O extrato da mesa, com duas vistas: os aportes e os creditos. As duas
 * tabelas chegam prontas do servidor; aqui só se escolhe qual aparece, num
 * controle de abas de verdade (`tablist`), com as setas trocando de aba.
 */
export function ExtratoDaMesa({
  aportes,
  creditos,
  contagem,
  filtro,
}: {
  aportes: React.ReactNode;
  creditos: React.ReactNode;
  contagem: { aportes: number; creditos: number };
  filtro: React.ReactNode;
}) {
  const [vista, setVista] = useState<"aportes" | "creditos">("aportes");
  const vistas = [
    { chave: "aportes" as const, nome: "Aportes", total: contagem.aportes },
    { chave: "creditos" as const, nome: "Créditos", total: contagem.creditos },
  ];

  return (
    <section
      aria-label="Extrato"
      className="painel-mesa overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 px-7 pt-6 pb-5">
        <div
          role="tablist"
          aria-label="Vista do extrato"
          className="flex items-center gap-1 rounded-full bg-m-tinta/[0.04] p-1 ring-1 ring-m-tinta/[0.07]"
          onKeyDown={(evento) => {
            if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
            evento.preventDefault();
            const proxima = vista === "aportes" ? "creditos" : "aportes";
            setVista(proxima);
            document.getElementById(`aba-extrato-${proxima}`)?.focus();
          }}
        >
          {vistas.map((v) => {
            const ativa = vista === v.chave;
            return (
              <button
                key={v.chave}
                id={`aba-extrato-${v.chave}`}
                type="button"
                role="tab"
                aria-selected={ativa}
                aria-controls={`painel-extrato-${v.chave}`}
                tabIndex={ativa ? 0 : -1}
                onClick={() => setVista(v.chave)}
                className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-[0.8125rem] font-medium transition-colors duration-150 ${
                  ativa ? "bg-m-texto text-m-chao" : "text-m-texto-2 hover:text-m-texto"
                }`}
              >
                {v.nome}
                <span
                  className={`rounded-full px-1.5 text-[0.6875rem] font-semibold ${
                    ativa ? "bg-m-chao/15 text-m-chao" : "bg-m-tinta/[0.07] text-m-texto-2"
                  }`}
                >
                  {v.total}
                </span>
              </button>
            );
          })}
        </div>
        {filtro}
      </div>

      <div
        id="painel-extrato-aportes"
        role="tabpanel"
        aria-labelledby="aba-extrato-aportes"
        hidden={vista !== "aportes"}
      >
        {aportes}
      </div>
      <div
        id="painel-extrato-creditos"
        role="tabpanel"
        aria-labelledby="aba-extrato-creditos"
        hidden={vista !== "creditos"}
      >
        {creditos}
      </div>
    </section>
  );
}
