import React from 'react';
import * as jss from './jss';
import { PlanilhaStore, useCelula } from './planilha.store';
import { formatarValorCelula, isCelulaEditavel, TEXTO_CELULA_INEXISTENTE } from './regras-celula';
import { ChaveCelula, IColuna } from './tipos';

interface ICelulaPlanilhaProps {
  store: PlanilhaStore;
  chaveCelula: ChaveCelula;
  coluna: IColuna;
  linhaIndice: number;
  colunaIndice: number;
  topo: number;
  esquerda: number;
  altura: number;
  isSomenteLeitura: boolean;
  /** A linha está em destaque (`ILinha.isDestaque`). */
  isLinhaDestaque: boolean;
}

/**
 * Célula somente de exibição. A edição acontece no editor flutuante (`EditorCelula`).
 * Assina só o próprio valor na store: re-renderiza apenas quando ela mesma muda.
 * Os cliques são tratados pela planilha a partir de `data-linha-indice` e `data-coluna-indice`.
 */
const CelulaPlanilha: React.FC<ICelulaPlanilhaProps> = React.memo(({
  store, chaveCelula, coluna, linhaIndice, colunaIndice, topo, esquerda, altura, isSomenteLeitura, isLinhaDestaque,
}) => {
  const celula = useCelula(store, chaveCelula);

  const isEditavel = isCelulaEditavel(celula, coluna, isSomenteLeitura);
  const texto = celula ? formatarValorCelula(coluna, celula.valor) : TEXTO_CELULA_INEXISTENTE;
  const isComErro = celula?.statusGravacao === 'erro';

  return (<jss.CelulaJss
    data-linha-indice={linhaIndice}
    data-coluna-indice={colunaIndice}
    style={{ top: topo, left: esquerda, width: coluna.largura, height: altura }}
    alinhamento={celula ? coluna.alinhamento ?? 'right' : 'center'}
    isEditavel={isEditavel}
    isSalvando={celula?.statusGravacao === 'salvando'}
    isComErro={isComErro}
    isLinhaDestaque={isLinhaDestaque}
    title={isComErro ? celula.mensagemErro : undefined}
  >
    {texto}
  </jss.CelulaJss>);
});

export default CelulaPlanilha;
