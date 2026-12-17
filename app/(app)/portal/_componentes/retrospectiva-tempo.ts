import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";

/**
 * O relogio do que a retrospectiva anima quadro a quadro: os numeros que
 * contam e o globo da viagem.
 *
 * Segurar o dedo na tela pausa a retrospectiva. O CSS para sozinho, pelo
 * `data-pausado` do dialogo; o que corre em `requestAnimationFrame` le a pausa
 * deste contexto e simplesmente nao conta o tempo enquanto ela dura — ao
 * soltar, continua de onde parou, junto com as animacoes de CSS.
 *
 * É um ref, e nao estado: a pausa muda no meio de um quadro, e ninguém precisa
 * renderizar de novo por causa dela.
 */
/**
 * Quanto a retrospectiva corre mais que os tempos escritos no codigo. Pedido
 * de 17/12/2026, depois de acelerar os videos: "a animacao quando o cara
 * acessar pode deixar mais rapida tambem". Tudo acelera junto, e nenhum tempo
 * do codigo muda: o relogio das telas, os pontos, os contadores e o globo
 * contam o tempo vezes o ritmo, e as animacoes de CSS e as trocas (Web
 * Animations) correm com `playbackRate` igual a ele. O video é a mesma
 * animacao, gravada neste ritmo. Era 1,15 e foi a 1,3 no mesmo dia ("acho que
 * pode sair ainda mais rapido bota 1,3").
 */
export const RITMO = 1.3;

/** Poe no ritmo as animacoes (CSS e Web Animations) de `el` e de dentro dele. */
export function noRitmo(el: Element | null) {
  if (!el) return;
  for (const animacao of el.getAnimations({ subtree: true })) {
    if (animacao.playbackRate !== RITMO) animacao.playbackRate = RITMO;
  }
}

export const PausaDaRetrospectiva = createContext<{ readonly current: boolean }>({
  current: false,
});

/**
 * Chama `quadro(ms)` a cada quadro, com o tempo de tela decorrido desde que a
 * peca montou, no `RITMO` — parado enquanto o dedo segura. Para quando `quadro` devolve
 * `false`, ou quando `ativo` vira `false` (movimento reduzido: quem chama
 * desenha o estado final por conta propria).
 */
export function useAnimacao(quadro: (ms: number) => boolean, ativo: boolean) {
  const pausa = useContext(PausaDaRetrospectiva);
  const atual = useRef(quadro);
  useLayoutEffect(() => {
    atual.current = quadro;
  });

  useEffect(() => {
    if (!ativo) return;
    let id = 0;
    let antes = performance.now();
    let decorrido = 0;
    const passo = (agora: number) => {
      if (!pausa.current) decorrido += (agora - antes) * RITMO;
      antes = agora;
      if (atual.current(decorrido)) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [ativo, pausa]);
}
