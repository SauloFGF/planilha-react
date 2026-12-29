import { ICelula, IColuna, ValorCelula } from './tipos';

/** Texto da posição onde a linha não tem célula para a coluna (ex.: pessoa que não participa do projeto). */
export const TEXTO_CELULA_INEXISTENTE = '—';

/**
 * A célula só pode ser editada quando ela permite (`isEditavel`), a coluna tem editor
 * e a planilha não está toda em somente leitura.
 * Fica em um lugar só para a célula, o teclado, o colar e o Delete decidirem sempre igual.
 */
export function isCelulaEditavel(celula: ICelula | undefined, coluna: IColuna, isSomenteLeitura = false): boolean {
  return !isSomenteLeitura && !!celula?.isEditavel && !!coluna.editor;
}

/** Texto do valor na coluna. Sem `formatarValor`, mostra o número como está (vazio quando `null`). */
export function formatarValorCelula(coluna: IColuna, valor: ValorCelula): string {
  if (coluna.formatarValor) return coluna.formatarValor(valor);
  return valor === null ? '' : String(valor);
}
