import { sair, sairDeTodos } from "@/app/login/acoes";
import type { Perfil } from "@/lib/portal/dados";
import { formatarDataCurta } from "@/lib/portal/formato";
import { IconeSetaDireita } from "../portal/_componentes/icones";
import { TrocarSenha } from "./trocar-senha";

/**
 * Quem esta logado, o vinculo com a operacao e a porta de saida.
 *
 * Mora fora das duas telas que o desenham — a rota `/perfil` e a aba Perfil do
 * /portal — para as duas serem a mesma peca. `nivel` acerta a hierarquia: na
 * rota o nome é o `<h1>` e "Segurança" o `<h2>`; na aba o `<h1>` da pagina é
 * "Sua carteira", entao os dois descem um degrau.
 */
export function ConteudoDoPerfil({
  perfil,
  nivel,
}: {
  perfil: Perfil;
  nivel: "pagina" | "aba";
}) {
  const Nome = nivel === "pagina" ? "h1" : "h2";
  const Secao = nivel === "pagina" ? "h2" : "h3";
  const idSeguranca = `titulo-seguranca-${nivel}`;

  /*
   * Os tres numeros do vinculo, em blocos lado a lado abaixo do nome.
   *
   * "Desde" com mes e ano, sem o dia: num terco da largura de um celular,
   * "Investidor desde / 10 set 2025" quebrava em duas linhas nos dois campos e
   * deixava esse bloco o dobro da altura dos vizinhos. E o dia do cadastro nao
   * diz nada a mais que o mes.
   */
  const ficha = [
    {
      rotulo: "Desde",
      valor: formatarDataCurta(perfil.desde).replace(/^\d+ /, ""),
    },
    { rotulo: Number(perfil.aportes) === 1 ? "Contrato" : "Contratos", valor: perfil.aportes },
    { rotulo: Number(perfil.obras) === 1 ? "Obra" : "Obras", valor: perfil.obras },
  ];

  return (
    <>
      {/*
       * O nome como titulo, do tamanho do "Extrato de aportes" — sem retrato.
       * O retrato ja esta no cabecalho, uma linha acima, e dois circulos com a
       * mesma letra um sobre o outro liam como erro de tela.
       */}
      <div className="mt-6 min-w-0 animate-surgir">
        <Nome className="truncate text-2xl font-bold tracking-tight text-tinta">
          {perfil.nome}
        </Nome>
        <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-neutral-500">
          <span className="truncate">{perfil.email}</span>
          <span className="shrink-0 rounded-full bg-marinho/[0.06] px-2.5 py-0.5 text-[0.6875rem] font-semibold text-marinho ring-1 ring-marinho/10">
            {perfil.tipo === "administrador" ? "Administrador" : "Investidor"}
          </span>
        </p>
      </div>

      <dl className="mt-6 grid animate-surgir grid-cols-3 gap-2 [animation-delay:90ms]">
        {ficha.map(({ rotulo, valor }) => (
          <div key={rotulo} className="superficie rounded-2xl px-3 py-3">
            <dt className="text-[0.625rem] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
              {rotulo}
            </dt>
            <dd className="mt-1 text-base font-semibold text-tinta tabular-nums">
              {valor}
            </dd>
          </div>
        ))}
      </dl>

      <div className="escalonar mt-4 space-y-4">
        {/*
         * Seguranca: a senha e as sessoes, num cartao só — sao a mesma
         * pergunta, "quem consegue entrar nesta conta".
         *
         * A troca de senha fica recolhida, e aberta so quando pedida. Eram tres
         * campos e um botao sempre abertos no meio do perfil — a maior peca da
         * tela para a coisa que menos se faz nela.
         *
         * `<details>` nativo: abre no toque, no Enter e no Espaco, e o leitor de
         * tela anuncia expandido e recolhido sem uma linha de estado. Depois de
         * enviar, ele continua aberto — o resultado da troca aparece onde a
         * pessoa esta olhando.
         *
         * As duas linhas do cartao respondem por cor, e nao pela `toque` dos
         * botoes: sao linhas de lista, e uma linha da largura do cartao subindo
         * 1px parece desencaixada. Hover em 150ms e saida em 120ms, os tempos
         * de todo botao; e um tom mais fundo no press, porque no celular nao ha
         * hover nem o realce azul do WebKit (desligado no `globals.css`) — sem
         * ele, o toque nao mostrava nada ate a resposta chegar.
         */}
        <section
          aria-labelledby={idSeguranca}
          className="superficie rounded-3xl p-2 md:rounded-[20px]"
        >
          <Secao
            id={idSeguranca}
            className="px-3 pt-3 pb-1 text-[0.6875rem] font-semibold tracking-[0.08em] text-neutral-500 uppercase"
          >
            Segurança
          </Secao>

          {/* Canto interno = canto do cartao menos o `p-2`: 24 - 8 no celular,
              20 - 8 no desktop. Assim a linha em hover acompanha a curva do
              cartao em vez de bater nela. */}
          <details className="group rounded-2xl md:rounded-xl">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-3 py-3 transition-colors duration-[120ms] ease-ui hover:bg-tinta/[0.03] hover:duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul active:bg-tinta/[0.06] md:rounded-xl [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-tinta">
                  Trocar senha
                </span>
                <span className="mt-0.5 block text-xs text-neutral-500">
                  As sessões nos outros aparelhos são encerradas.
                </span>
              </span>
              <IconeSetaDireita className="h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200 group-open:rotate-90" />
            </summary>

            <div className="px-3 pb-3">
              <TrocarSenha />
            </div>
          </details>

          <div className="mx-3 border-t border-tinta/[0.06]" />

          {/* Serve para aparelho perdido ou emprestado: encerra tambem as
              sessoes que nao estao aqui. Linha do mesmo cartao, e nao botao
              solto no pé: é assunto de seguranca, e é aqui que se procura. */}
          <form action={sairDeTodos}>
            <button
              type="submit"
              className="flex w-full items-center justify-between gap-4 rounded-2xl px-3 py-3 text-left transition-colors duration-[120ms] ease-ui hover:bg-tinta/[0.03] hover:duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-azul active:bg-tinta/[0.06] md:rounded-xl"
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-tinta">
                  Sair de todos os aparelhos
                </span>
                <span className="mt-0.5 block text-xs text-neutral-500">
                  Para celular perdido ou emprestado.
                </span>
              </span>
              <IconeSetaDireita className="h-4 w-4 shrink-0 text-neutral-400" />
            </button>
          </form>
        </section>

        {/*
         * Sair é Server Action num `<form>`, e nao um `onClick`: o cookie de
         * sessao é `httpOnly`, entao quem o apaga é o servidor. De quebra,
         * funciona antes de o JavaScript carregar.
         *
         * Ultimo da tela e sozinho: sair é o fim da visita, e nao deve estar a
         * um dedo de nada que se toca por engano.
         */}
        <form action={sair}>
          <button
            type="submit"
            className="toque w-full rounded-full bg-nevoa px-4 py-3.5 text-sm font-semibold text-red-700 hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2"
          >
            Sair da conta
          </button>
        </form>
      </div>
    </>
  );
}
