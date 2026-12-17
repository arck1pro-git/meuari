import type { Obra } from "@/lib/portal/dados";
import { BotaoDocumentos } from "./botao-documentos";
import { CabecalhoDaObra } from "./cabecalho-obra";
import { GaleriaDaObra } from "./galeria-obra";
import { PainelDeAndamento } from "./painel-andamento";
import { SeletorDeObra } from "./seletor-obra";

/**
 * A tela de uma obra: as fotos, o cabecalho com o botao de documentos, e o
 * andamento em blocos.
 *
 * Vive fora das duas rotas que a desenham — `/obras`, que abre na primeira, e
 * `/obras/<id>`, que abre na escolhida. Uma redirecionar para a outra parecia
 * mais simples e nao era: o `redirect()` acontece depois de o cabecalho ja ter
 * sido enviado, entao o Next cai num `<meta refresh>` de um segundo.
 *
 * **A foto abre a tela.** Ela vem antes do nome, de borda a borda da coluna,
 * como a capa de um lugar: primeiro se ve a obra, depois se le o que ela é.
 * No desktop ela é larga e baixa (ver `larga`), para o nome e os numeros nao
 * cairem abaixo da dobra. Logo abaixo, o nome com o botao de documentos ao
 * lado e a linha que situa; entao o andamento, com o anel.
 *
 * As etapas nao moram aqui: sao a aba Etapas, e o bloco do anel é a porta
 * para ela. Os papeis ficam atras do botao no topo. É uma tela curta, de
 * proposito — a obra de relance.
 */
export function TelaDaObra({
  obra,
  obras,
}: {
  obra: Obra;
  /** Todas as obras da pessoa, para o seletor. */
  obras: { id: string; nome: string }[];
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-4 pb-12 sm:px-8 md:pt-6">
      {/* Com uma obra só o seletor nao aparece — nao ha escolha a fazer. */}
      {obras.length > 1 && <SeletorDeObra obras={obras} atual={obra.id} />}

      <GaleriaDaObra fotos={obra.imagens} larga className="animate-surgir" />

      <div className="mt-6">
        <CabecalhoDaObra
          obra={obra}
          acao={<BotaoDocumentos documentos={obra.documentos} />}
        />
      </div>

      <PainelDeAndamento
        obra={obra}
        className="mt-6 animate-surgir [animation-delay:120ms]"
      />
    </main>
  );
}
