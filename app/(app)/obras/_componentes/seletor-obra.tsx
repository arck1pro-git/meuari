import Link from "next/link";

/**
 * De qual empreendimento é esta tela.
 *
 * Sao chips e nao um `<select>`: com duas ou tres obras, a lista aberta ja é a
 * resposta inteira, e trocar custa um toque em vez de tres. A fila rola na
 * horizontal quando os nomes nao cabem, em vez de quebrar em duas linhas e
 * empurrar a foto para baixo.
 *
 * `<Link>` e nao estado de cliente: cada obra é um endereco proprio, entao a
 * escolha sobrevive ao recarregar, volta com o botao do navegador e pode ser
 * mandada para alguem. É o mesmo desenho do seletor do `/portal`.
 *
 * `base` é a secao em que o seletor esta — `/obras` ou `/etapas` —, e o
 * endereco de cada chip é a base mais o id. Quem decide se ele aparece é a
 * pagina — com uma obra só nao ha escolha a fazer.
 *
 * **O alvo é maior que o chip.** Cada chip desenha 32px de altura e o
 * `alvo-de-toque` estende o toque 6px para cima e para baixo, ate 44px. A fila
 * que rola recorta o que passa dela, entao ela ganha `py-1.5` para o alvo
 * caber; as margens negativas (`-mt-1.5`, e `-mb-0.5` para os 4px de pé que ja
 * havia) devolvem a altura de antes, e o chip fica onde estava.
 */
export function SeletorDeObra({
  obras,
  atual,
  base = "/obras",
}: {
  obras: { id: string; nome: string }[];
  atual: string;
  base?: "/obras" | "/etapas";
}) {
  return (
    <nav aria-label="Empreendimento" className="mb-4 animate-surgir">
      <ul
        // Deslize de lado é do navegador, e nao do Lenis (ver o carrossel).
        data-lenis-prevent-horizontal
        className="-mx-5 -mt-1.5 -mb-0.5 flex gap-2 overflow-x-auto px-5 py-1.5 [scrollbar-width:none] sm:-mx-8 sm:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {obras.map((obra) => {
          const ativa = obra.id === atual;
          return (
            <li key={obra.id}>
              <Link
                href={`${base}/${obra.id}`}
                // `page` e nao `true`: a opcao ativa é a secao em que se esta,
                // e é assim que o leitor de tela anuncia isso.
                aria-current={ativa ? "page" : undefined}
                className={`toque alvo-de-toque relative block rounded-full px-4 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap ring-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2 ${
                  ativa
                    ? "bg-tinta text-white ring-tinta shadow-[0_8px_20px_-10px_rgba(0,20,73,0.6)]"
                    : "bg-nevoa text-neutral-600 ring-transparent hover:bg-nevoa-funda hover:text-tinta"
                }`}
              >
                {obra.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
