/**
 * As abas do /portal: Simular, Extrato, Obras e Perfil trocam o que aparece
 * abaixo do painel do saldo, no lugar, sem ir ao servidor.
 *
 * **Por que no lugar, e nao rota.** Cada atalho era um link para uma rota
 * propria (`/simulador`, `/portal/historico`, `/obras`, `/perfil`), e cada
 * toque ia ao banco e passava pelo `loading.tsx` — o esqueleto piscava a cada
 * troca, e o painel do saldo sumia e voltava. Agora o /portal ja chega com as
 * quatro abas montadas e escondidas, e trocar é so mostrar outra: instantaneo,
 * e o saldo fica parado em cima. As rotas continuam existindo para quem chega
 * por link (aviso, barra do rodape, endereco salvo).
 *
 * **O estado mora na URL** (`?aba=extrato`), escrito com `history.pushState`
 * — que o Next integra ao roteador sem nova requisicao (guia
 * `single-page-applications.md`) e que o `useSearchParams` acompanha. Assim a
 * aba sobrevive ao recarregar, pode ser aberta por link, e o botao voltar do
 * celular fecha a aba em vez de sair do app.
 *
 * Modulo sem `"use client"` e sem `server-only`: a pagina (servidor) usa os
 * nomes e os ids; os componentes de cliente usam o resto.
 */

export const ABAS = ["simular", "extrato", "obras", "perfil"] as const;
export type Aba = (typeof ABAS)[number];

/** A aba de um valor vindo da URL; qualquer outra coisa é o Inicio (`null`). */
export function lerAba(valor: string | null | undefined): Aba | null {
  return (ABAS as readonly string[]).includes(valor ?? "")
    ? (valor as Aba)
    : null;
}

/**
 * A rota de verdade que cada aba substitui. O registro de acesso grava a aba
 * com este nome, para o /admin/acessos continuar contando "Extrato" e "Obras"
 * como contava quando eram rotas.
 */
export const ROTA_DA_ABA: Record<Aba, string> = {
  simular: "/simulador",
  extrato: "/portal/historico",
  obras: "/obras",
  perfil: "/perfil",
};

export const idDoPainel = (aba: Aba | null) => `painel-${aba ?? "inicio"}`;
export const idDoAtalho = (aba: Aba | null) => `atalho-${aba ?? "inicio"}`;

/**
 * O cartao do usuario no cabecalho — a foto e o nome. É ele quem abre a aba
 * Perfil, que nao tem atalho no painel; o "Voltar" do perfil devolve o foco a
 * ele.
 */
export const ID_DO_CARTAO_DO_USUARIO = "cartao-do-usuario";

/**
 * O endereco do /portal com esta aba, mantendo o resto da query — o filtro de
 * empreendimento (`e`) continua valendo dentro da aba.
 */
export function enderecoDaAba(
  params: { toString(): string },
  aba: Aba | null,
): string {
  const novos = new URLSearchParams(params.toString());
  if (aba) novos.set("aba", aba);
  else novos.delete("aba");
  const query = novos.toString();
  return query ? `/portal?${query}` : "/portal";
}

/**
 * Clique que a pagina pode tomar para si. Com Ctrl, Cmd, Shift, Alt ou o botao
 * do meio a pessoa quer o link numa aba ou janela nova — ai o `<a>` segue o
 * caminho normal dele.
 */
export function cliqueSimples(evento: React.MouseEvent): boolean {
  return (
    evento.button === 0 &&
    !evento.metaKey &&
    !evento.ctrlKey &&
    !evento.shiftKey &&
    !evento.altKey
  );
}

/** Marca, no `history.state`, a entrada que nos criamos a partir do Inicio. */
const MARCA = "abaDoPortal";

/**
 * Abre uma aba (ou volta ao Inicio, com `null`).
 *
 * O historico tem uma entrada so para "estar numa aba": do Inicio para uma aba
 * é `pushState`; de uma aba para outra é `replaceState`; e da aba de volta ao
 * Inicio é `history.back()` quando a entrada foi criada aqui. Assim o botao
 * voltar do celular sempre leva ao Inicio num toque, em vez de refazer cada
 * aba visitada — e o "Voltar" da tela nao deixa uma entrada morta para tras.
 *
 * A marca vai no `history.state`: o Next preserva o que é nosso ao lado do que
 * é dele (os `__NA`/arvore internos), entao ela sobrevive ao `replaceState`.
 */
export function abrirAba(
  destino: Aba | null,
  opcoes: {
    /** Rola ao topo: quem pediu a troca estava longe do painel. */
    topo?: boolean;
    /** Id do elemento que recebe o foco depois da troca. */
    focar?: string;
  } = {},
) {
  const atual = lerAba(new URLSearchParams(window.location.search).get("aba"));

  if (destino !== atual) {
    const empurrada = window.history.state?.[MARCA] === true;

    if (destino === null && empurrada) {
      window.history.back();
    } else {
      const endereco =
        enderecoDaAba(new URLSearchParams(window.location.search), destino) +
        window.location.hash;

      if (atual === null) {
        window.history.pushState({ [MARCA]: true }, "", endereco);
      } else {
        window.history.replaceState({ [MARCA]: empurrada }, "", endereco);
      }
    }
  }

  // `instant`, e nao suave: a troca ja é a resposta, e uma rolagem animada
  // por cima dela pareceria a tela escorregando.
  if (opcoes.topo && window.scrollY > 0) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (opcoes.focar) {
    const id = opcoes.focar;
    // Depois de o React trocar a aba: antes disso o alvo pode estar inerte.
    requestAnimationFrame(() =>
      document.getElementById(id)?.focus({ preventScroll: true }),
    );
  }
}
