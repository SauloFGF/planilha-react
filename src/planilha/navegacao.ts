import { Direcao } from './teclado';

/**
 * Busca de células para a navegação que pula as células não editáveis (prop `isNavegarSomenteEditaveis`).
 *
 * Funções puras: recebem o tamanho da planilha e uma função que diz se a posição é editável.
 * Quando não existe célula editável no caminho, retornam `null` e a seleção não sai do lugar.
 */

export interface IPosicao {
  linhaIndice: number;
  colunaIndice: number;
}

export interface ITamanhoPlanilha {
  quantidadeLinhas: number;
  quantidadeColunas: number;
}

export type VerificarEditavel = (posicao: IPosicao) => boolean;

const PASSO_POR_DIRECAO: Record<Direcao, IPosicao> = {
  cima: { linhaIndice: -1, colunaIndice: 0 },
  baixo: { linhaIndice: 1, colunaIndice: 0 },
  esquerda: { linhaIndice: 0, colunaIndice: -1 },
  direita: { linhaIndice: 0, colunaIndice: 1 },
};

function isDentroDaPlanilha(posicao: IPosicao, tamanho: ITamanhoPlanilha) {
  return posicao.linhaIndice >= 0 && posicao.linhaIndice < tamanho.quantidadeLinhas
    && posicao.colunaIndice >= 0 && posicao.colunaIndice < tamanho.quantidadeColunas;
}

function andar(posicao: IPosicao, direcao: Direcao): IPosicao {
  const passo = PASSO_POR_DIRECAO[direcao];
  return { linhaIndice: posicao.linhaIndice + passo.linhaIndice, colunaIndice: posicao.colunaIndice + passo.colunaIndice };
}

/** Seta, Enter, Tab: a primeira célula editável depois de `atual` na direção. */
export function procurarProximaEditavel(atual: IPosicao, direcao: Direcao, tamanho: ITamanhoPlanilha, isEditavel: VerificarEditavel): IPosicao | null {
  for (let posicao = andar(atual, direcao); isDentroDaPlanilha(posicao, tamanho); posicao = andar(posicao, direcao)) {
    if (isEditavel(posicao)) return posicao;
  }
  return null;
}

/** Ctrl+seta, Home, End: a célula editável mais distante de `atual` na direção. */
export function procurarEditavelMaisDistante(atual: IPosicao, direcao: Direcao, tamanho: ITamanhoPlanilha, isEditavel: VerificarEditavel): IPosicao | null {
  let maisDistante: IPosicao | null = null;
  for (let posicao = andar(atual, direcao); isDentroDaPlanilha(posicao, tamanho); posicao = andar(posicao, direcao)) {
    if (isEditavel(posicao)) maisDistante = posicao;
  }
  return maisDistante;
}

/**
 * PageUp e PageDown: a célula editável na linha `linhaDestino` (mesma coluna).
 * Se ela não for editável, continua na direção; se acabar a planilha, fica com a editável mais próxima do destino.
 */
export function procurarEditavelNaPagina(atual: IPosicao, linhaDestino: number, tamanho: ITamanhoPlanilha, isEditavel: VerificarEditavel): IPosicao | null {
  const direcao: Direcao = linhaDestino < atual.linhaIndice ? 'cima' : 'baixo';
  const linhaLimitada = Math.min(Math.max(linhaDestino, 0), tamanho.quantidadeLinhas - 1);
  const destino = { linhaIndice: linhaLimitada, colunaIndice: atual.colunaIndice };

  if (linhaLimitada !== atual.linhaIndice && isEditavel(destino)) return destino;

  // Nada editável depois do destino: a mais distante a partir da atual é a mais próxima do destino.
  return procurarProximaEditavel(destino, direcao, tamanho, isEditavel) ?? procurarEditavelMaisDistante(atual, direcao, tamanho, isEditavel);
}

/** Ctrl+Home: a primeira célula editável, lendo linha por linha da esquerda para a direita. */
export function procurarPrimeiraEditavel(tamanho: ITamanhoPlanilha, isEditavel: VerificarEditavel): IPosicao | null {
  for (let linhaIndice = 0; linhaIndice < tamanho.quantidadeLinhas; linhaIndice++) {
    for (let colunaIndice = 0; colunaIndice < tamanho.quantidadeColunas; colunaIndice++) {
      if (isEditavel({ linhaIndice, colunaIndice })) return { linhaIndice, colunaIndice };
    }
  }
  return null;
}

/** Ctrl+End: a última célula editável, lendo de trás para a frente. */
export function procurarUltimaEditavel(tamanho: ITamanhoPlanilha, isEditavel: VerificarEditavel): IPosicao | null {
  for (let linhaIndice = tamanho.quantidadeLinhas - 1; linhaIndice >= 0; linhaIndice--) {
    for (let colunaIndice = tamanho.quantidadeColunas - 1; colunaIndice >= 0; colunaIndice--) {
      if (isEditavel({ linhaIndice, colunaIndice })) return { linhaIndice, colunaIndice };
    }
  }
  return null;
}
