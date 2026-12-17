import { exigirSessao } from "@/lib/auth";
import { ehCelular, temaDaMesa } from "@/lib/portal/aparelho";
import { saudacaoDoMomento } from "@/lib/portal/formato";
import { getNotificacoes } from "@/lib/portal/notificacoes";
import { MarcaDeValoresOcultos } from "./portal/_componentes/marca-valores-ocultos";
import { Moldura } from "./portal/_componentes/moldura";

/**
 * A casca de tudo que fica atras da sessao.
 *
 * `(app)` é grupo de rotas: nao aparece no endereco. `/portal`, `/obras`,
 * `/perfil` e `/simulador` continuam onde estavam.
 *
 * Ela existe por causa da troca de tela. Antes cada pagina montava a propria
 * moldura, entao ir do /portal para /obras desmontava cabecalho, barra lateral
 * e rodape para montar tudo de novo — e a navegacao so respondia quando o
 * servidor terminava de responder, cerca de um segundo depois. Como layout, a
 * moldura **nao remonta**: só o miolo troca, e o `loading.tsx` de cada rota
 * preenche o lugar do conteudo enquanto ele vem.
 *
 * De quebra, a sessao e as notificacoes sao lidas **uma vez** para as quatro
 * rotas, em vez de uma vez por pagina.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // A guarda tambem vive aqui, e nao so no `proxy.ts` — ver o comentario em
  // `exigirSessao`. O destino é generico: quem sabe a rota é o proxy.
  const sessao = await exigirSessao("/portal");
  const [notificacoes, tema, celular] = await Promise.all([
    getNotificacoes(sessao.id),
    temaDaMesa(),
    ehCelular(),
  ]);

  return (
    <>
      {/*
       * Valores ocultos, antes da primeira pintura: o script vem antes da
       * `Moldura`, entao roda antes de qualquer numero chegar no HTML. Mora num
       * componente cliente para valer tambem quando este layout é montado pelo
       * navegador, sem carga inteira — ver `MarcaDeValoresOcultos`.
       */}
      <MarcaDeValoresOcultos />
      {/* A saudacao do cabecalho, calculada aqui no servidor. O layout nao
          refaz a cada troca de tela, entao ela é a hora da chegada — quem
          entra as 11h50 e navega ate o meio-dia continua com "Bom dia" ate
          recarregar, e tudo bem. */}
      <Moldura
        nome={sessao.nome}
        saudacao={saudacaoDoMomento()}
        notificacoes={notificacoes}
        tema={tema}
        // No celular a casca do desktop nem é montada. Ver `ehCelular`.
        comDesktop={!celular}
      >
        {children}
      </Moldura>
    </>
  );
}
