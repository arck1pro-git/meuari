import type { Foto } from "@/lib/portal/dados";
import { IconeGaleria } from "../../portal/_componentes/icones";
import { PastilhaDeIcone } from "../../portal/_componentes/ui";
import { Carrossel } from "./carrossel";

/**
 * As fotos da obra, num cartao proprio — a capa da tela.
 *
 * So fotos: o nome e os selos ficam abaixo, no cabecalho, entao aqui nao ha
 * veu nem texto por cima da imagem — a foto é vista inteira. Com mais de uma,
 * o carrossel traz as miniaturas embaixo: é por elas que se pula direto para
 * a foto que interessa.
 *
 * `larga` é a forma da capa no desktop: baixa e de borda a borda, para o
 * nome e os numeros nao cairem abaixo da dobra. Sem ela — na coluna estreita
 * do /portal — a foto fica na proporcao de cartao.
 *
 * Sem foto, o cartao nao some nem vira um retangulo escuro: fica a mesma caixa,
 * com o pontilhado da entrada e duas palavras. A tela mantem a forma que vai
 * ter quando as fotos chegarem.
 */
export function GaleriaDaObra({
  fotos,
  larga = false,
  className = "",
}: {
  fotos: Foto[];
  larga?: boolean;
  className?: string;
}) {
  return (
    <section
      aria-label="Fotos da obra"
      className={`superficie overflow-hidden rounded-3xl md:rounded-[20px] ${className}`}
    >
      {fotos.length > 0 ? (
        <Carrossel fotos={fotos} larga={larga} />
      ) : (
        <div
          className={`relative flex aspect-[4/3] flex-col items-center justify-center px-6 text-center sm:aspect-[16/10] ${
            larga ? "lg:aspect-[21/8]" : ""
          }`}
        >
          <div aria-hidden className="pontilhado absolute inset-0" />
          <div className="relative flex flex-col items-center">
            <PastilhaDeIcone tamanho="grande">
              <IconeGaleria />
            </PastilhaDeIcone>
            <p className="mt-4 text-sm font-medium text-neutral-500">
              Fotos em breve
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
