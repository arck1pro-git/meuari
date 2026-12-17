"use client";

import { useEffect, useState } from "react";
import type { ContratoDaRetrospectiva } from "@/lib/portal/dados";
import { veiculoDoRendimento, viagemDoRendimento } from "@/lib/portal/equivalencias";
import {
  dezembroPendente,
  montarRetrospectiva,
  type ComparativoDoAno,
  type Retrospectiva as DadosDaRetrospectiva,
} from "@/lib/portal/retrospectiva";
import { Retrospectiva } from "../(app)/portal/_componentes/retrospectiva";
import { renderizarSomDoVideo } from "../(app)/portal/_componentes/retrospectiva-som";

/** O som do video, em AAC, como o gravador monta no MP4. */
type SomDoVideo = { taxa: number; canais: number; bitrate: number; config: string; amostras: string[] };

/** 160 kbit/s: a trilha e os efeitos sao suaves, sem estalo de compressao. */
const BITRATE_DO_SOM = 160_000;

const base64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/**
 * Codifica o som em AAC com o WebCodecs do proprio Chrome: o gravador so
 * empacota (`montarMp4`, `db/videos-retrospectiva.mjs`), sem ffmpeg.
 */
async function codificarAac(buffer: AudioBuffer): Promise<SomDoVideo> {
  const amostras: string[] = [];
  let config: Uint8Array | null = null;
  let erro: unknown = null;
  const codificador = new AudioEncoder({
    output(pedaco, meta) {
      const dados = new Uint8Array(pedaco.byteLength);
      pedaco.copyTo(dados);
      amostras.push(base64(dados));
      const d = meta?.decoderConfig?.description;
      if (d && !config) {
        config = ArrayBuffer.isView(d)
          ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice()
          : new Uint8Array(d).slice();
      }
    },
    error(e) {
      erro = e;
    },
  });
  codificador.configure({ codec: "mp4a.40.2", sampleRate: buffer.sampleRate, numberOfChannels: 2, bitrate: BITRATE_DO_SOM });
  const passo = 4800;
  for (let de = 0; de < buffer.length; de += passo) {
    const n = Math.min(passo, buffer.length - de);
    const dados = new Float32Array(n * 2);
    dados.set(buffer.getChannelData(0).subarray(de, de + n), 0);
    dados.set(buffer.getChannelData(1).subarray(de, de + n), n);
    const audio = new AudioData({
      format: "f32-planar",
      sampleRate: buffer.sampleRate,
      numberOfFrames: n,
      numberOfChannels: 2,
      timestamp: Math.round((de / buffer.sampleRate) * 1e6),
      data: dados,
    });
    codificador.encode(audio);
    audio.close();
  }
  await codificador.flush();
  codificador.close();
  if (erro) throw erro;
  if (!config) throw new Error("O AAC saiu sem a configuracao do decodificador.");
  return { taxa: buffer.sampleRate, canais: 2, bitrate: BITRATE_DO_SOM, config: base64(config), amostras };
}

/** O evento com que o gravador entrega a pessoa da vez. */
const EVENTO = "amaan:gravar-retrospectiva";

type Pedido = { contratos: ContratoDaRetrospectiva[]; nome: string };

/**
 * Espera a pessoa da vez e toca a retrospectiva dela em modo de gravacao.
 *
 * A conta é a mesma do portal (`montarRetrospectiva`, puro), feita aqui com
 * os contratos que o gravador leu do banco. O estado vai no `<html>`, que o
 * gravador le: `pronta` ao montar, `vazia` sem ano para lembrar, `pendente`
 * com crédito de dezembro por lançar (como no portal, ela nao abre) e
 * `tocando`. `data-duracao-do-video` marca que a animacao abriu (o video
 * comeca ali) e `data-fim-do-video`, que o fecho cumpriu o tempo dele.
 *
 * `data-comparativo` diz quais indices entraram e ate que dia: o comparativo
 * vem do servidor a cada pessoa, e uma fonte que falhe no meio do lote mudaria
 * os videos de quem veio depois. O gravador compara e avisa.
 *
 * `data-rendeu`, `data-viagem` e `data-veiculo` dizem o que o video da
 * pessoa mostra, pela mesma conta da animacao: vao para o `indice.csv`, e o
 * `--listar` do gravador le só isso, sem gravar.
 */
export function GravacaoDaRetrospectiva({
  ano,
  comparativo,
}: {
  ano: number;
  comparativo: ComparativoDoAno | null;
}) {
  const [vez, setVez] = useState<{ dados: DadosDaRetrospectiva; nome: string } | null>(null);

  useEffect(() => {
    const raiz = document.documentElement;
    const receber = (evento: Event) => {
      const { contratos, nome } = (evento as CustomEvent<Pedido>).detail;
      if (dezembroPendente(contratos, ano)) {
        raiz.dataset.retrospectiva = "pendente";
        return;
      }
      const dados = montarRetrospectiva(contratos, ano);
      if (!dados) {
        raiz.dataset.retrospectiva = "vazia";
        return;
      }
      const viagem = viagemDoRendimento(dados.total);
      const veiculo = veiculoDoRendimento(dados.total);
      raiz.dataset.rendeu = String(Math.round(dados.total));
      raiz.dataset.viagem = viagem ? `${viagem.destino.dias} dias ${viagem.destino.em}` : "";
      raiz.dataset.veiculo = veiculo ? `${veiculo.artigo} ${veiculo.nome}` : "";
      raiz.dataset.retrospectiva = "tocando";
      setVez({ dados, nome });
    };
    window.addEventListener(EVENTO, receber);
    raiz.dataset.comparativo = comparativo
      ? `${comparativo.indices.map((indice) => indice.chave).join(",")} ate ${comparativo.ate}`
      : "nenhum";
    raiz.dataset.retrospectiva = "pronta";
    return () => window.removeEventListener(EVENTO, receber);
  }, [ano, comparativo]);

  /*
   * O gravador pede o som no fim (`window.__somDaRetrospectiva`): as deixas
   * anotadas durante a gravacao, montadas a partir do primeiro quadro.
   */
  useEffect(() => {
    const janela = window as Window & {
      __somDaRetrospectiva?: (origem: number, duracao: number) => Promise<SomDoVideo>;
    };
    janela.__somDaRetrospectiva = async (origem, duracao) =>
      codificarAac(await renderizarSomDoVideo(origem, duracao));
    return () => {
      delete janela.__somDaRetrospectiva;
    };
  }, []);

  if (!vez) return null;
  return (
    <Retrospectiva
      dados={vez.dados}
      comparativo={comparativo}
      primeiroNome={vez.nome}
      usuarioId="gravacao"
      forcar
      gravacao
    />
  );
}
