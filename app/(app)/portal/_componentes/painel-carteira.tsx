import { AtalhosDaCarteira } from "./atalhos-da-carteira";
import { BotaoValores } from "./botao-valores";
import { IconeSubindo } from "./icones";
import { ID_DO_PAINEL } from "./ids";
import { SeletorDeEmpreendimento } from "./seletor-empreendimento";
import { Rotulo } from "./ui";

/** O que so existe quando ha aporte. Sem carteira, nada disso tem valor. */
export type ResultadoDaCarteira = {
  /** So o percentual, ex.: `2,60%` — o "ao mes" ja esta na frase. */
  participacao: string;
  /** Com sinal, ex.: `+R$ 122.329,03`. */
  rendimento: string;
  /** Sem sinal. Ex.: `61,16%`. */
  rentabilidade: string;
  /** Quantos meses a posicao cobre, contados do primeiro aporte. */
  meses: number;
  subiu: boolean;
};

/**
 * O topo da carteira: o filtro de empreendimento, o saldo e os atalhos, numa
 * faixa escura que sobe por baixo do cabecalho.
 *
 * **A peca escura do app.** `tinta` chapada com a luz azul vindo do canto de
 * cima a direita, o brilho ciano no pé esquerdo e a grade fina de instrumento
 * por baixo — a mesma pele do resultado do simulador e do hero sem foto, para
 * toda peca escura ser a mesma peca. As luzes ficam em camadas proprias, sem
 * z-index, abaixo do conteudo, que sobe com `relative`.
 *
 * **Sobe por baixo do cabecalho.** Ele é transparente, e é esta faixa que lhe
 * da o chao escuro: o `-mt-16` a puxa ate o topo da tela e o `pt` de dentro
 * devolve os 64px dele. O conteudo de baixo sobe por cima da borda redonda
 * dela, e é esse degrau que da profundidade a tela.
 *
 * **O numero é a tela.** Rotulo miudo em cima, o saldo em 44px, e logo abaixo
 * o que o dinheiro fez numa pilula de vidro — quanto, em quanto tempo, quanto
 * isso é do aportado. A participacao vem em ouro, a cor do "agora".
 *
 * **Os atalhos** sao a fileira que todo app de banco ensinou a procurar abaixo
 * do saldo. O Simular é o destaque — o unico em ouro, cheio. Eles sao as abas
 * do /portal: trocam o que aparece abaixo deste painel, no lugar, sem ir ao
 * servidor — ver `AtalhosDaCarteira` e `abas.ts`.
 *
 * Server Component: os pedacos que reagem ao toque — o olho, o seletor de
 * empreendimento e os atalhos — trazem o cliente por conta propria.
 */
export function PainelDaCarteira({
  saldo,
  resultado,
  empreendimentos,
  selecionado,
}: {
  saldo: string;
  /** `null` = carteira vazia. */
  resultado: ResultadoDaCarteira | null | undefined;
  empreendimentos: { id: string; nome: string }[];
  /** O empreendimento filtrado, ou `null` no consolidado. */
  selecionado: string | null;
}) {
  return (
    <section
      // O id é lido pelo cabecalho a cada rolagem: enquanto o pé desta faixa
      // ainda esta sob ele, o vidro dele é escuro.
      id={ID_DO_PAINEL}
      aria-labelledby="titulo-carteira"
      // `-mt-16`: sobe por baixo do cabecalho transparente, que tem 64px.
      // `isolate` para as camadas de luz nao vazarem por cima do conteudo que
      // sobe sobre a borda de baixo.
      className="relative isolate -mt-16 overflow-hidden rounded-b-[2rem] bg-tinta text-white md:rounded-b-[2.5rem]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 luz-azul" />
      <div aria-hidden className="pointer-events-none absolute inset-0 luz-ciano" />
      <div aria-hidden className="pointer-events-none absolute inset-0 grade-tech" />

      {/* O `pt` devolve os 64px do cabecalho que a faixa cobriu, mais o
          respiro; o `pb` maior é o lugar onde o conteudo de baixo sobe por
          cima da faixa — ver o `-mt` no `/portal`. */}
      <div className="relative px-5 pt-[4.75rem] pb-16 sm:px-8 md:pt-24 md:pb-20">
        {/* O titulo da tela, para quem navega por cabecalhos. Na tela ele
            sobraria: a saudacao do cabecalho e o saldo ja dizem de que se
            trata. */}
        <h1 id="titulo-carteira" className="sr-only">
          Sua carteira
        </h1>

        {empreendimentos.length > 1 && (
          <div className="mb-6">
            <SeletorDeEmpreendimento
              empreendimentos={empreendimentos}
              selecionado={selecionado}
            />
          </div>
        )}

        <div className="animate-surgir md:flex md:items-end md:justify-between md:gap-10">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <Rotulo escuro>Saldo atual</Rotulo>
              {resultado && (
                <BotaoValores tom="escuro" className="-my-2 h-8 w-8" />
              )}
            </div>

            {/* 44px a partir de ~350px de tela; abaixo disso o numero encolhe
                com a largura (12,5vw), e nao passa da borda: num aparelho de
                320px, um saldo de seis digitos em 44px dava uns 300px numa
                faixa de 280, e o `overflow-hidden` do painel cortava o fim. */}
            <p className="valor-sensivel mt-2 text-[clamp(2.25rem,12.5vw,2.75rem)] leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-[3.25rem]">
              {saldo}
            </p>

            {resultado ? (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {/* O que o dinheiro fez, numa pilula de vidro: quanto, em
                    quanto tempo, e quanto isso é do que foi aportado.
                    `flex-wrap`: com valor grande numa tela de 320px a frase
                    passa da largura, e quebrar em duas linhas dentro da pilula
                    é melhor que o painel cortar a rentabilidade. */}
                <p
                  className={`valor-sensivel inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-full bg-white/[0.08] py-1.5 pr-3.5 pl-2.5 text-[0.8125rem] font-medium ring-1 ring-white/10 ${
                    resultado.subiu ? "text-emerald-300" : "text-white/75"
                  }`}
                >
                  <IconeSubindo className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">{resultado.rendimento}</span>
                  <span className="font-normal text-white/55">
                    · {resultado.meses}{" "}
                    {resultado.meses === 1 ? "mês" : "meses"} ·{" "}
                    <span className="tabular-nums">
                      {resultado.rentabilidade}
                    </span>
                  </span>
                </p>

                {/* Ouro sobre o navy: a mesma cor do "agora" no resto do app,
                    e aqui ela passa de 10:1 de contraste. */}
                <p className="inline-flex items-center gap-1.5 rounded-full bg-ouro/10 py-1.5 px-3 text-[0.8125rem] text-white/80 ring-1 ring-ouro/30">
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 rounded-full bg-ouro shadow-[0_0_8px_rgba(247,188,5,0.8)]"
                  />
                  <span className="font-semibold text-ouro tabular-nums">
                    {resultado.participacao}
                  </span>
                  ao mês
                </p>
              </div>
            ) : (
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">
                Seu saldo aparece aqui assim que o primeiro aporte for
                registrado.
              </p>
            )}
          </div>

          {/* Os atalhos. No celular, uma fileira de quatro logo abaixo do
              saldo; no desktop, no canto direito da faixa, na linha da base
              do numero. */}
          <AtalhosDaCarteira />
        </div>
      </div>
    </section>
  );
}
