import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { getPerfil } from "@/lib/portal/dados";
import { IconeSetaEsquerda } from "../portal/_componentes/icones";
import { ConteudoDoPerfil } from "./conteudo-do-perfil";

export const metadata: Metadata = {
  title: "Perfil · Amaan Invest",
};

// Le a sessao: nada de resposta guardada.
export const dynamic = "force-dynamic";

/**
 * Quem esta logado, o vinculo com a operacao e a porta de saida.
 *
 * Mesma gramatica do extrato: "Voltar", quem é a pessoa em destaque e, abaixo,
 * cartoes em cinza bem claro, sem borda. Era um cartao só, com ficha,
 * formulario de senha e saidas empilhados no mesmo branco — tudo com o mesmo
 * peso, e o nome da pessoa do tamanho de um rotulo.
 *
 * Por um tempo o topo daqui foi um painel marinho de borda a borda, como o do
 * saldo. Saiu: o escuro abaixo do cabecalho ficou reservado ao saldo, que é o
 * numero da tela inicial, e aqui nao ha numero que mereca o mesmo palco. Sem
 * retrato, tambem — o do cabecalho fica uma linha acima.
 *
 * Dentro do app, quem abre o perfil é a aba Perfil do /portal, no lugar e sem
 * esperar; esta rota fica para quem chega por link. As duas desenham a mesma
 * peca, `ConteudoDoPerfil`.
 */
export default async function PerfilPage() {
  const sessao = await exigirSessao("/perfil");
  const perfil = await getPerfil(sessao.id);

  // A sessao existe mas o usuario nao: conta apagada com o cookie ainda de pé.
  if (!perfil) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-6 pb-12 sm:px-8 md:pt-10">
      {/* `alvo-de-toque` estica o alvo para 44px de altura sem mexer no
          desenho nem no lugar do link: o texto tem 20px, e os 12px de cada
          lado caem no respiro de cima e no `mt-6` do nome. */}
      <Link
        href="/portal"
        className="alvo-de-toque relative inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-marinho transition-colors hover:text-azul focus:outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2"
      >
        <IconeSetaEsquerda className="h-4 w-4" />
        Voltar
      </Link>

      <ConteudoDoPerfil perfil={perfil} nivel="pagina" />
    </main>
  );
}
