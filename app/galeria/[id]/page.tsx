import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { getEmpreendimentos } from "@/lib/portal/dados";
import { formatarData } from "@/lib/portal/formato";
import { IconeSetaEsquerda } from "@/app/(app)/portal/_componentes/icones";
import { Telemetria } from "@/app/(app)/portal/_componentes/telemetria";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const sessao = await exigirSessao(`/galeria/${id}`);
  const alvo = (await getEmpreendimentos(sessao.id)).find((e) => e.id === id);
  return { title: alvo ? `${alvo.nome} · Galeria` : "Galeria · Amaan Invest" };
}

export default async function GaleriaDoEmpreendimento({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sessao = await exigirSessao(`/galeria/${id}`);

  /*
   * A lista ja vem filtrada pelos contratos da pessoa, entao procurar dentro
   * dela é a checagem de acesso: um id de empreendimento alheio simplesmente
   * nao é encontrado e vira 404 — sem consulta extra e sem vazar a existencia
   * do empreendimento.
   */
  const empreendimento = (await getEmpreendimentos(sessao.id)).find(
    (e) => e.id === id,
  );
  if (!empreendimento || empreendimento.imagens.length === 0) notFound();

  return (
    // Fundo escuro: a foto é o conteudo, e branco em volta rouba contraste dela.
    <div className="min-h-dvh bg-tinta">
      {/* A galeria vive fora da moldura do grupo `(app)`, entao o registro de
          acesso que mora la nao a alcanca. Aqui ele entra por conta propria:
          abrir as fotos de uma obra é uma tela como as outras, e conta. */}
      <Telemetria />
      {/* Fica por cima das fotos o tempo todo — sem isto, sair da galeria
          exigiria rolar ate o fim. Leva ao /portal, e nao a um indice de
          galerias: a lista de obras agora é a aba Obras. */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-linear-to-b from-tinta to-transparent px-5 py-4 sm:px-8">
        {/* Como o "Voltar" das etapas: o `alvo-de-toque` leva o toque a 44px
            sem mexer no desenho, e o anel de foco fica 2px afastado, com o
            `tinta` do fundo no vao. */}
        <Link
          href="/portal"
          className="alvo-de-toque relative inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-white/90 transition-colors duration-120 ease-ui hover:text-white hover:duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-tinta"
        >
          <IconeSetaEsquerda className="h-4 w-4" />
          Voltar
        </Link>
        <p className="truncate text-sm font-semibold text-white">
          {empreendimento.nome}
        </p>
      </header>

      {/*
       * No celular as fotos vao de borda a borda, uma sob a outra. Do `lg` para
       * cima elas param numa coluna de 56rem, com respiro e canto: esticadas a
       * largura de um monitor, uma foto vertical passava de 3000px de altura e
       * cada uma exigia varias rolagens para ser vista inteira.
       *
       * O `<main>` em volta é so o marco: as telas do grupo `(app)` tem o
       * delas, e esta, fora da moldura, ficava sem — o leitor de tela nao
       * tinha para onde saltar direto as fotos.
       */}
      <main>
        <ul className="escalonar mx-auto -mt-14 max-w-4xl lg:space-y-6 lg:px-8 lg:pb-16">
          {empreendimento.imagens.map((imagem, i) => (
            <li
              key={imagem.id}
              className="relative lg:overflow-hidden lg:rounded-2xl"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagem.url}
                alt={imagem.nome}
                /* So a primeira chega na hora: as de baixo sao URLs assinadas de
                   fotos de obra, de varios megas, e baixar todas antes de a
                   pessoa rolar era pagar pela galeria inteira para ver uma. */
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                /*
                 * As medidas sao a largura da versao de cartao (1080) na mesma
                 * proporcao que o carrossel reserva, 4:3, e nao o tamanho
                 * desenhado: com `h-auto`, a caixa nasce em 4:3 e assume a
                 * proporcao real quando a foto chega. Sem elas a foto que ainda
                 * nao baixou tinha altura zero — a pagina pulava a cada uma que
                 * chegava, e a legenda dela subia por cima da foto de cima.
                 */
                width={1080}
                height={810}
                className="block h-auto w-full object-contain"
              />

              {/* O nome da foto e a data, sobre o degrade que garante leitura
                  mesmo quando a base da imagem é clara. */}
              <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-tinta/80 to-transparent px-5 pt-16 pb-5 sm:px-8">
                <span className="block text-sm font-medium text-white">
                  {imagem.nome}
                </span>
                <span className="mt-0.5 block text-xs text-white/70 tabular-nums">
                  {formatarData(imagem.data)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
