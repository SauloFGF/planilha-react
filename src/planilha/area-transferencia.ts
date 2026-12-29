import { IColuna, ValorCelula } from './tipos';

/**
 * Conversões do copiar e colar.
 *
 * Usa o mesmo formato do Excel: colunas separadas por Tab e linhas por quebra de linha.
 * Assim dá para copiar da planilha para o Excel e do Excel para a planilha.
 */

const SEPARADOR_COLUNAS = '\t';
const SEPARADOR_LINHAS = '\r\n';

const NUMERO_INTEIRO = /^\d+$/;
/** Ex.: "1.500" (o Excel em português copia números grandes com ponto de milhar). */
const NUMERO_COM_PONTO_DE_MILHAR = /^\d{1,3}(\.\d{3})+$/;

/** Monta o texto que vai para a área de transferência. */
export function converterMatrizEmTexto(matriz: string[][]): string {
  return matriz.map((linha) => linha.join(SEPARADOR_COLUNAS)).join(SEPARADOR_LINHAS);
}

/** Lê o texto colado como uma matriz (linhas × colunas) de textos. */
export function converterTextoEmMatriz(texto: string): string[][] {
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n');

  // O Excel termina o texto copiado com uma quebra de linha, que geraria uma linha vazia a mais.
  const isUltimaLinhaVazia = linhas.length > 1 && linhas[linhas.length - 1] === '';
  if (isUltimaLinhaVazia) linhas.pop();

  return linhas.map((linha) => linha.split(SEPARADOR_COLUNAS));
}

/**
 * Converte um texto colado no valor da célula.
 * Retorna `undefined` quando o texto não serve para a coluna; nesse caso a célula não é alterada.
 *
 * - Coluna de número: aceita inteiro ("1500" ou "1.500"); texto vazio limpa a célula.
 * - Coluna de opções: aceita o texto da opção ("Alta", sem diferenciar maiúsculas) ou o valor dela.
 */
export function converterTextoColadoEmValor(texto: string, coluna: IColuna): ValorCelula | undefined {
  const textoSemEspacos = texto.trim();

  if (coluna.editor?.tipo === 'opcoes') {
    const textoMinusculo = textoSemEspacos.toLowerCase();
    const opcao = coluna.editor.opcoes.find((item) => item.texto.toLowerCase() === textoMinusculo || String(item.valor) === textoSemEspacos);
    return opcao?.valor;
  }

  if (textoSemEspacos === '') return null;
  if (NUMERO_INTEIRO.test(textoSemEspacos)) return Number(textoSemEspacos);
  if (NUMERO_COM_PONTO_DE_MILHAR.test(textoSemEspacos)) return Number(textoSemEspacos.replace(/\./g, ''));

  return undefined;
}
