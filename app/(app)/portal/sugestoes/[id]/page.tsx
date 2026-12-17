import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { capa, getArtigo } from "@/lib/artigos";
import { formatarData } from "@/lib/portal/formato";
import { IconeSetaEsquerda } from "../../_componentes/icones";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const artigo = await getArtigo(id);
    return { title: `${artigo.title} · Amaan Invest` };
  } catch {
    return { title: "Artigo · Amaan Invest" };
  }
}

/** Um artigo do blog, dentro do portal — a leitura nao tira a pessoa daqui. */
export default async function ArtigoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await exigirSessao(`/portal/sugestoes/${id}`);

  const artigo = await getArtigo(id).catch((erro) => {
    console.error("[sugestoes] Airticles:", erro);
    return null;
  });
  // Id inexistente e Airticles fora dao no mesmo lugar: nao ha artigo para ler.
  if (!artigo) notFound();
  const imagem = capa(artigo);

  return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-12 sm:px-8 md:pt-10">
        {/* Link de texto, sem degrau no hover: so a cor responde. Com 20px de
            altura, o `alvo-de-toque` estica o toque a 44px. */}
        <Link
          href="/portal"
          className="alvo-de-toque relative inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-marinho transition-colors hover:text-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
        >
          <IconeSetaEsquerda className="h-4 w-4" />
          Voltar
        </Link>

        {/* O texto num cartao cinza bem claro, como todo o app: sobre o
            chao branco, é ele que da ao artigo uma margem de leitura, em vez
            de o texto correr solto ate a borda da coluna. A pele e o canto sao
            os do `Cartao` — `superficie`, 24px no celular e 20 no desktop. */}
        <article className="superficie mt-6 animate-surgir rounded-3xl px-5 py-7 sm:px-10 sm:py-10 md:rounded-[20px]">
          {artigo.category && (
            <p className="mb-2 text-xs font-semibold tracking-wide text-marinho uppercase">
              {artigo.category}
            </p>
          )}

          <h1 className="text-2xl font-bold tracking-tight text-balance text-black sm:text-3xl">
            {artigo.title}
          </h1>

          {/* `scheduled_at` é o unico carimbo de data que o detalhe devolve —
              nao ha `createdAt` nem `updatedAt` neste formato. */}
          {artigo.scheduled_at && (
            <time
              dateTime={artigo.scheduled_at}
              className="mt-2 block text-xs text-neutral-500 tabular-nums"
            >
              {formatarData(artigo.scheduled_at.slice(0, 10))}
            </time>
          )}

          {/* A capa fica na primeira tela, logo abaixo do titulo: pedida com
              prioridade alta, ela nao espera a fila das outras imagens. O
              `aspect-16/9` ja reserva o lugar, sem largura e altura fixas. */}
          {imagem && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={imagem}
              alt=""
              fetchPriority="high"
              className="mt-6 aspect-16/9 w-full rounded-2xl bg-neutral-100 object-cover"
            />
          )}

          {/*
           * O corpo vem em HTML pronto da Airticles, e ja **sanitizado**: o
           * `getArtigo` passa tudo por `lib/sanitizar.ts` antes de devolver.
           * Sem isso, um `<script>` publicado la — de propria vontade ou por
           * conta comprometida — rodaria neste dominio, com a sessao do
           * investidor. A estilizacao mora na classe `article-body` do
           * `globals.css`, ja que as tags chegam sem classe nenhuma.
           */}
          <div
            className="article-body mt-8"
            dangerouslySetInnerHTML={{ __html: artigo.html }}
          />
        </article>
      </main>
  );
}
