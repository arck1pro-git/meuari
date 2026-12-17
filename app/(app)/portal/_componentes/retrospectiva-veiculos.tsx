/**
 * Os veiculos da garagem da retrospectiva, desenhados para ela.
 *
 * Pedido de 17/12/2026: "garanta que os veiculos vao estar bem desenhados".
 * Antes era o glifo do Font Awesome (`car-side`, `motorcycle`) cheio de
 * azul-marinho, o mesmo carro para o Kwid e para o 911. Agora sao sete
 * desenhos de perfil, um por silhueta (`desenho` no catalogo de
 * `lib/portal/equivalencias.ts`): a Biz é cub; CG e Fazer, motos de rua;
 * Sahara e GS, trail; Kwid e Dolphin Mini, hatch; o Corolla, seda; Macan e
 * X5, SUV; o 911, esportivo.
 *
 * Na identidade dos posts: lataria branca com contorno azul-marinho, vidro
 * num azul bem leve, pneu azul-marinho e o dourado so nos aros, nos farois e
 * nas lanternas. Todos olham para a direita, o lado para onde chegam, e cada
 * roda é um grupo que gira (`retro-roda`) enquanto o veiculo entra, com o
 * atraso da entrada em `--dl`.
 */
import { useId, type CSSProperties } from "react";
import type { DesenhoDoVeiculo } from "@/lib/portal/equivalencias";

const MARINHO = "#111729";

type Parte =
  | ["sombra", number, number, number]
  | ["lata", string, number]
  | ["vidro", string]
  | ["traco", string, number, number, boolean]
  | ["ouro", string]
  | ["cheio", string, number]
  | ["roda", number, number, number, number, boolean];

/* Gerado do rascunho desenhado e conferido em PNG; as coordenadas sao as da
   `caixa` de cada um. */
const DESENHOS: Record<DesenhoDoVeiculo, { caixa: string; partes: readonly Parte[] }> = {
  hatch: {
    caixa: "0 0 600 260",
    partes: [
      ["sombra",300,236,220],
      ["lata","M 112 196 C 100 192 96 178 98 164 L 102 116 C 104 92 116 74 138 68 C 180 58 270 56 312 60 C 338 64 364 86 388 110 C 428 116 466 122 486 132 C 500 140 506 154 505 168 L 502 196 L 468 196 A 50 50 0 0 0 368 196 L 232 196 A 50 50 0 0 0 132 196 Z",5],
      ["vidro","M 146 76 C 186 66 266 64 306 68 C 326 72 350 92 368 110 L 148 112 C 138 110 136 90 146 76 Z"],
      ["traco","M 260 66 L 258 112",9,1,false],
      ["traco","M 258 112 L 256 194",3,1,false],
      ["traco","M 372 110 C 378 138 378 168 374 194",3,1,false],
      ["traco","M 104 140 C 220 134 380 136 496 148",2,0.3,false],
      ["cheio","M 214 130 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 316 132 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 368 106 L 386 103 L 389 116 L 372 119 Z",1],
      ["ouro","M 474 130 C 488 132 500 138 504 148 L 486 147 C 480 143 476 138 474 130 Z"],
      ["ouro","M 100 116 L 114 114 L 114 140 L 99 142 Z"],
      ["traco","M 486 174 L 504 174",3,1,false],
      ["roda",182,190,44,5,false],
      ["roda",418,190,44,5,false],
    ],
  },
  seda: {
    caixa: "0 0 600 260",
    partes: [
      ["sombra",306,236,262],
      ["lata","M 54 196 C 42 190 38 176 40 164 L 43 140 C 45 130 52 126 62 125 L 140 120 C 172 100 204 84 240 78 C 294 70 350 72 386 82 C 412 90 432 108 454 126 C 500 130 540 136 560 146 C 572 154 576 168 575 180 L 572 196 L 520 196 A 50 50 0 0 0 420 196 L 200 196 A 50 50 0 0 0 100 196 Z",5],
      ["vidro","M 154 122 C 180 104 210 90 242 86 C 294 78 346 80 380 88 C 400 96 416 110 430 126 Z"],
      ["traco","M 300 80 L 298 125",9,1,false],
      ["traco","M 296 125 L 294 194",3,1,false],
      ["traco","M 432 126 C 438 152 438 176 434 194",3,1,false],
      ["traco","M 48 152 C 220 146 420 148 562 160",2,0.3,false],
      ["cheio","M 250 142 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 382 144 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 432 122 L 450 119 L 453 132 L 436 135 Z",1],
      ["ouro","M 540 142 C 556 145 568 152 572 162 L 552 161 C 546 157 542 150 540 142 Z"],
      ["ouro","M 41 134 L 66 130 L 65 142 L 40 146 Z"],
      ["traco","M 554 180 L 574 180",3,1,false],
      ["roda",150,190,42,5,false],
      ["roda",470,190,42,5,false],
    ],
  },
  suv: {
    caixa: "0 0 600 260",
    partes: [
      ["sombra",306,236,256],
      ["traco","M 112 52 L 332 48 M 124 52 L 124 60 M 320 48 L 320 56",5,1,false],
      ["lata","M 62 186 C 48 182 44 168 46 152 L 52 110 C 56 90 68 76 90 68 C 156 56 296 52 352 56 C 384 60 412 84 438 108 C 488 114 530 122 548 132 C 562 140 566 156 565 170 L 563 186 L 516 186 A 58 58 0 0 0 400 186 L 208 186 A 58 58 0 0 0 92 186 Z",5],
      ["cheio","M 210 186 L 398 186 L 397 174 L 211 174 Z",0.9],
      ["vidro","M 76 84 C 84 74 96 70 116 68 C 184 62 296 60 346 64 C 372 68 396 88 416 108 L 78 110 C 72 102 72 92 76 84 Z"],
      ["traco","M 196 63 L 196 110",9,1,false],
      ["traco","M 310 60 L 308 110",9,1,false],
      ["traco","M 306 110 L 304 174",3,1,false],
      ["traco","M 418 108 C 424 136 424 158 420 174",3,1,false],
      ["traco","M 50 130 C 220 126 420 128 556 140",2,0.3,false],
      ["cheio","M 246 124 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 362 126 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 416 104 L 436 101 L 439 116 L 420 119 Z",1],
      ["ouro","M 528 122 C 546 124 560 132 565 142 L 545 142 C 537 138 531 130 528 122 Z"],
      ["ouro","M 52 104 L 68 101 L 67 128 L 50 130 Z"],
      ["traco","M 544 162 L 566 162",3,1,false],
      ["roda",150,186,48,5,false],
      ["roda",458,186,48,5,false],
    ],
  },
  esportivo: {
    caixa: "0 0 600 260",
    partes: [
      ["sombra",304,236,250],
      ["lata","M 66 196 C 52 192 46 178 48 164 C 50 150 58 140 72 132 C 90 122 120 112 150 100 C 190 82 226 72 262 70 C 300 68 330 76 356 94 C 372 104 388 114 408 120 C 456 126 506 136 534 150 C 552 160 560 172 558 184 L 554 196 L 510 196 A 50 50 0 0 0 410 196 L 200 196 A 50 50 0 0 0 100 196 Z",5],
      ["vidro","M 170 108 C 206 88 236 80 266 78 C 300 76 326 84 348 98 C 360 106 372 114 382 120 L 180 122 C 170 120 166 114 170 108 Z"],
      ["traco","M 292 77 L 300 121",7,1,false],
      ["traco","M 386 120 C 392 146 392 170 388 194",3,1,false],
      ["traco","M 62 156 C 230 148 420 152 550 168",2,0.3,false],
      ["cheio","M 324 136 h 26 a 3 3 0 0 1 0 6 h -26 a 3 3 0 0 1 0 -6 Z",1],
      ["cheio","M 384 116 L 402 113 L 405 126 L 388 129 Z",1],
      ["ouro","M 498 138 C 502 128 522 128 528 138 C 526 148 504 150 498 138 Z"],
      ["ouro","M 52 150 C 64 142 82 134 98 128 L 100 136 C 84 142 68 150 54 158 Z"],
      ["traco","M 540 182 L 558 182",3,1,false],
      ["roda",150,190,42,10,true],
      ["roda",460,190,42,10,true],
    ],
  },
  rua: {
    caixa: "0 0 600 320",
    partes: [
      ["sombra",300,310,230],
      ["traco","M 330 256 C 300 266 262 264 232 254",8,0.55,false],
      ["lata","M 176 236 L 246 248 C 252 250 252 262 246 264 L 172 254 C 166 252 166 238 176 236 Z",4],
      ["traco","M 300 232 L 150 246",13,1,false],
      ["traco","M 226 162 L 206 228",9,1,false],
      ["traco","M 224 170 L 210 220",5,1,true],
      ["roda",150,246,64,5,false],
      ["traco","M 402 108 L 302 172 L 300 236",9,1,false],
      ["traco","M 404 118 L 372 236",9,1,false],
      ["lata","M 296 186 L 370 176 C 380 176 386 184 386 194 L 382 226 C 380 244 368 254 350 254 L 312 254 C 298 254 290 246 290 234 Z",5],
      ["traco","M 304 200 L 372 192 M 306 214 L 374 206 M 308 228 L 374 220",3,0.45,false],
      ["traco","M 402 104 L 452 246",13,1,false],
      ["traco","M 410 118 L 444 214",3,1,true],
      ["roda",452,246,64,5,false],
      ["cheio","M 414 200 C 430 176 478 172 500 196 L 492 202 C 474 186 440 188 422 206 Z",1],
      ["lata","M 106 126 L 172 140 L 178 164 L 120 154 C 108 150 100 140 106 126 Z",5],
      ["ouro","M 104 124 L 120 128 L 118 144 L 104 140 Z"],
      ["cheio","M 214 166 L 300 158 L 300 180 L 226 186 Z",0.9],
      ["cheio","M 168 142 C 204 128 272 130 306 140 L 304 158 C 262 160 214 164 176 166 Z",1],
      ["lata","M 296 134 C 312 106 374 98 404 112 C 412 122 412 140 402 152 C 364 162 324 162 298 154 Z",5],
      ["traco","M 316 126 C 340 116 372 112 394 118",5,1,true],
      ["traco","M 400 100 L 378 82 L 356 80",7,1,false],
      ["traco","M 384 86 L 378 60",3,1,false],
      ["cheio","M 370 52 C 374 46 388 48 388 56 C 386 62 372 62 370 52 Z",1],
      ["lata","M 414 116 C 424 108 444 108 452 118 C 456 132 450 146 438 150 C 426 150 414 140 414 116 Z",4],
      ["ouro","M 424 120 C 430 114 442 116 446 124 C 446 134 440 140 432 140 C 426 136 422 128 424 120 Z"],
    ],
  },
  trail: {
    caixa: "0 0 600 320",
    partes: [
      ["sombra",304,312,240],
      ["traco","M 318 246 C 280 250 236 228 196 180",9,0.55,false],
      ["lata","M 176 152 L 222 196 C 226 202 220 210 214 206 L 168 162 C 162 156 170 146 176 152 Z",4],
      ["traco","M 296 226 L 144 242",13,1,false],
      ["traco","M 222 150 L 200 222",9,1,false],
      ["traco","M 220 158 L 204 214",5,1,true],
      ["roda",144,242,68,18,true],
      ["traco","M 396 92 L 298 162 L 296 228",9,1,false],
      ["traco","M 400 102 L 364 228",9,1,false],
      ["lata","M 292 176 L 362 166 C 374 166 380 174 380 184 L 376 216 C 374 234 362 244 344 244 L 308 244 C 294 244 286 236 286 224 Z",5],
      ["traco","M 300 190 L 366 182 M 302 204 L 368 196 M 304 218 L 368 210",3,0.45,false],
      ["traco","M 392 86 L 460 242",14,1,false],
      ["traco","M 402 104 L 450 214",3,1,true],
      ["roda",460,242,68,18,true],
      ["cheio","M 404 140 L 486 154 L 470 166 L 412 158 Z",1],
      ["lata","M 92 104 L 170 120 L 176 144 L 106 132 C 94 128 88 116 92 104 Z",5],
      ["ouro","M 90 102 L 106 106 L 104 122 L 90 118 Z"],
      ["traco","M 96 92 L 162 104 M 110 94 L 108 104 M 150 101 L 148 110",5,1,false],
      ["cheio","M 206 150 L 296 142 L 296 166 L 216 172 Z",0.9],
      ["cheio","M 164 120 C 204 106 268 108 302 118 L 300 136 C 258 138 210 142 172 144 Z",1],
      ["lata","M 290 120 C 304 88 368 78 398 96 C 408 106 408 124 396 136 C 358 146 320 148 294 140 Z",5],
      ["traco","M 310 110 C 336 98 370 94 390 100",5,1,true],
      ["lata","M 394 66 L 432 74 C 444 94 444 118 432 132 L 406 128 Z",4],
      ["vidro","M 384 28 L 422 36 L 432 74 L 394 66 Z"],
      ["ouro","M 416 86 C 428 86 434 100 430 114 C 420 114 414 102 416 86 Z"],
      ["traco","M 388 64 L 360 54 L 342 54",7,1,false],
      ["cheio","M 352 46 L 366 50 L 362 62 L 348 58 Z",1],
    ],
  },
  cub: {
    caixa: "0 0 600 320",
    partes: [
      ["sombra",306,310,200],
      ["traco","M 292 254 C 262 270 222 270 196 262",8,0.55,false],
      ["lata","M 236 220 L 304 220 C 312 220 316 228 314 236 L 308 252 C 306 258 300 262 292 262 L 248 262 C 240 262 234 256 234 248 Z",5],
      ["traco","M 252 230 L 300 230 M 252 244 L 298 244",3,0.45,false],
      ["roda",178,258,54,5,false],
      ["lata","M 118 172 C 136 150 220 144 296 148 L 334 160 C 340 190 330 218 304 232 L 232 236 C 200 228 168 212 140 206 C 120 200 108 188 118 172 Z",5],
      ["cheio","M 148 150 C 188 132 272 132 316 144 L 314 158 C 264 156 200 158 156 166 Z",1],
      ["ouro","M 112 166 L 126 164 L 128 184 L 115 186 Z"],
      ["lata","M 300 232 L 388 232 L 392 214 L 312 214 Z",4],
      ["traco","M 418 106 L 446 258",12,1,false],
      ["traco","M 424 124 L 442 222",3,1,true],
      ["roda",446,258,54,5,false],
      ["cheio","M 404 228 C 420 208 470 208 486 228 L 478 234 C 464 220 428 220 412 234 Z",1],
      ["lata","M 376 234 C 384 196 394 148 404 104 L 432 98 C 440 140 432 200 414 236 Z",5],
      ["lata","M 396 88 C 410 74 446 74 458 86 L 454 102 C 438 106 412 106 398 102 Z",4],
      ["ouro","M 454 84 C 468 84 474 96 466 104 L 454 102 Z"],
      ["traco","M 402 82 L 372 76",7,1,false],
      ["traco","M 414 80 L 408 54",3,1,false],
      ["cheio","M 398 48 C 402 40 418 42 418 50 C 416 56 400 58 398 48 Z",1],
    ],
  },
};

export function DesenhoDoVeiculo({
  desenho,
  className,
  style,
}: {
  desenho: DesenhoDoVeiculo;
  className?: string;
  style?: CSSProperties;
}) {
  // Os degrades precisam de id unico na pagina: a retrospectiva pode montar
  // a garagem duas vezes (a tela que sai e a que entra).
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ouro = `${base}-ouro`;
  const lataria = `${base}-lataria`;
  const vidro = `${base}-vidro`;
  const { caixa, partes } = DESENHOS[desenho];

  return (
    <svg viewBox={caixa} className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={ouro} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0c991" />
          <stop offset=".52" stopColor="#caa063" />
          <stop offset="1" stopColor="#af8951" />
        </linearGradient>
        <linearGradient id={lataria} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#f7f5f1" />
          <stop offset="1" stopColor="#e6e2da" />
        </linearGradient>
        <linearGradient id={vidro} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={MARINHO} stopOpacity=".2" />
          <stop offset=".55" stopColor={MARINHO} stopOpacity=".08" />
          <stop offset="1" stopColor={MARINHO} stopOpacity=".16" />
        </linearGradient>
      </defs>
      {partes.map((parte, i) => {
        switch (parte[0]) {
          case "sombra": {
            const [, cx, cy, rx] = parte;
            return <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={8} fill={MARINHO} fillOpacity={0.12} />;
          }
          case "lata":
            return (
              <path
                key={i}
                d={parte[1]}
                fill={`url(#${lataria})`}
                stroke={MARINHO}
                strokeWidth={parte[2]}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          case "vidro":
            return (
              <path key={i} d={parte[1]} fill={`url(#${vidro})`} stroke={MARINHO} strokeWidth={4} strokeLinejoin="round" />
            );
          case "traco": {
            const [, d, largura, opacidade, dourado] = parte;
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={dourado ? `url(#${ouro})` : MARINHO}
                strokeWidth={largura}
                strokeOpacity={opacidade}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }
          case "ouro":
            return (
              <path key={i} d={parte[1]} fill={`url(#${ouro})`} stroke={MARINHO} strokeWidth={2.5} strokeLinejoin="round" />
            );
          case "cheio":
            return (
              <path
                key={i}
                d={parte[1]}
                fill={MARINHO}
                fillOpacity={parte[2]}
                stroke={MARINHO}
                strokeOpacity={parte[2]}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            );
          case "roda":
            return <Roda key={i} parte={parte} ouro={ouro} />;
        }
      })}
    </svg>
  );
}

/** Pneu, aro dourado, raios e cubo; o grupo inteiro gira na chegada. */
function Roda({
  parte: [, cx, cy, r, raios, fina],
  ouro,
}: {
  parte: Extract<Parte, ["roda", ...unknown[]]>;
  ouro: string;
}) {
  const aro = r * 0.66;
  return (
    <g className="retro-roda">
      <circle cx={cx} cy={cy} r={r} fill={MARINHO} />
      <circle cx={cx} cy={cy} r={r - 6} fill="none" stroke="#ffffff" strokeOpacity={0.14} strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={aro} fill={`url(#${ouro})`} stroke={MARINHO} strokeWidth={2} />
      {Array.from({ length: raios }, (_, i) => {
        const angulo = (i / raios) * Math.PI * 2 - Math.PI / 2;
        const de = r * 0.16;
        const ate = aro * 0.94;
        return (
          <line
            key={i}
            x1={(cx + Math.cos(angulo) * de).toFixed(1)}
            y1={(cy + Math.sin(angulo) * de).toFixed(1)}
            x2={(cx + Math.cos(angulo) * ate).toFixed(1)}
            y2={(cy + Math.sin(angulo) * ate).toFixed(1)}
            stroke={MARINHO}
            strokeWidth={fina ? 2 : 5}
            strokeLinecap="round"
          />
        );
      })}
      <circle cx={cx} cy={cy} r={r * 0.17} fill={MARINHO} />
      <circle cx={cx} cy={cy} r={r * 0.06} fill={`url(#${ouro})`} />
    </g>
  );
}
