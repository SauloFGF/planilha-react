import React from 'react';
import { calcularIntervalo, contarCelulasDoIntervalo, encontrarIndiceColunaAtiva, somarIntervalo } from './geometria';
import * as jss from './jss';
import { criarChaveCelula, PlanilhaStore, useAviso, useCelula, useResumoGravacao, useSelecao, useVersaoValores } from './planilha.store';
import { formatarValorCelula, TEXTO_CELULA_INEXISTENTE } from './regras-celula';
import { IColuna, IGrupoColunas, IIntervalo, ILinha } from './tipos';

interface IBarraStatusProps {
  store: PlanilhaStore;
  linhas: ILinha[];
  colunas: IColuna[];
  grupos: IGrupoColunas[];
  /** Mostra à direita se as alterações foram salvas (para telas que gravam a cada alteração). */
  isSituacaoGravacaoVisivel: boolean;
}

/**
 * Rodapé no estilo do Excel: mostra a célula ativa por extenso (o cabeçalho fica compacto),
 * quantas células estão selecionadas e a soma delas, avisos (ex.: resultado do colar) e se as alterações já foram gravadas.
 */
const BarraStatus: React.FC<IBarraStatusProps> = ({ store, linhas, colunas, grupos, isSituacaoGravacaoVisivel }) => {
  const selecao = useSelecao(store);
  const { celulaAtiva } = selecao;
  const aviso = useAviso(store);

  const intervalo = calcularIntervalo(colunas, selecao);
  const quantidadeSelecionada = intervalo ? contarCelulasDoIntervalo(intervalo) : 0;

  const linha = celulaAtiva ? linhas[celulaAtiva.linhaIndice] : undefined;
  const colunaIndice = celulaAtiva ? encontrarIndiceColunaAtiva(colunas, celulaAtiva) : -1;
  const coluna = colunaIndice >= 0 ? colunas[colunaIndice] : undefined;
  const grupo = coluna ? grupos.find((item) => item.chave === coluna.grupoChave) : undefined;

  const chaveCelula = linha && coluna ? criarChaveCelula(linha.id, coluna.chave) : null;
  const celula = useCelula(store, chaveCelula);

  return (<jss.BarraStatusJss>
    <jss.BarraStatusInformacoesJss>
      {linha && coluna ? (<>
        <span><strong>{linha.titulo}</strong>{linha.subtitulo && ` (${linha.subtitulo})`}</span>
        {grupo && <span>{grupo.descricao}</span>}
        <span>{coluna.titulo}: <strong>{celula ? formatarValorCelula(coluna, celula.valor) || 'vazio' : TEXTO_CELULA_INEXISTENTE}</strong></span>
        {celula?.statusGravacao === 'erro' && <span>Erro: {celula.mensagemErro}</span>}
      </>) : !aviso && (
        <span>Clique em uma célula ou use as setas para navegar. Digite para editar, F2 para alterar, Enter para confirmar e Esc para cancelar.</span>
      )}
      {/* Fora da condição: a tela pode avisar algo mesmo sem nenhuma célula selecionada. */}
      {aviso && <span><strong>{aviso}</strong></span>}
    </jss.BarraStatusInformacoesJss>
    {/* À direita, como no Excel: não é cortado quando a descrição da célula é longa. */}
    <jss.BarraStatusResumoJss>
      {intervalo && quantidadeSelecionada > 1 && (<>
        <span>{quantidadeSelecionada} células</span>
        <SomaSelecao store={store} linhas={linhas} colunas={colunas} intervalo={intervalo} />
      </>)}
      {isSituacaoGravacaoVisivel && <SituacaoGravacao store={store} />}
    </jss.BarraStatusResumoJss>
  </jss.BarraStatusJss>);
};

interface ISomaSelecaoProps {
  store: PlanilhaStore;
  linhas: ILinha[];
  colunas: IColuna[];
  intervalo: IIntervalo;
}

/**
 * Soma das células selecionadas. Fica em um componente próprio porque assina a versão dos valores:
 * só ela recalcula quando um valor muda (ex.: digitar ou colar dentro da seleção).
 * O valor é formatado como a primeira coluna somada do intervalo.
 */
const SomaSelecao: React.FC<ISomaSelecaoProps> = ({ store, linhas, colunas, intervalo }) => {
  useVersaoValores(store);

  const soma = somarIntervalo(intervalo, colunas, (linhaIndice, coluna) => {
    const linha = linhas[linhaIndice];
    return linha ? store.obterCelula(criarChaveCelula(linha.id, coluna.chave))?.valor : undefined;
  });
  if (soma === null) return null;

  const primeiraColunaSomada = colunas.slice(intervalo.colunaInicio, intervalo.colunaFim + 1).find((coluna) => coluna.isTotalizada)!;

  return <span>Soma: <strong>{formatarValorCelula(primeiraColunaSomada, soma)}</strong></span>;
};

const SituacaoGravacao: React.FC<{ store: PlanilhaStore }> = ({ store }) => {
  const { quantidadeSalvando, quantidadeComErro } = useResumoGravacao(store);

  if (quantidadeSalvando > 0) {
    return <jss.BarraStatusGravacaoJss situacao='salvando'>Salvando {quantidadeSalvando}...</jss.BarraStatusGravacaoJss>;
  }

  if (quantidadeComErro > 0) {
    const texto = quantidadeComErro === 1 ? '1 célula não foi salva' : `${quantidadeComErro} células não foram salvas`;
    return <jss.BarraStatusGravacaoJss situacao='erro'>{texto} (borda vermelha)</jss.BarraStatusGravacaoJss>;
  }

  return <jss.BarraStatusGravacaoJss situacao='salvo'>Todas as alterações salvas</jss.BarraStatusGravacaoJss>;
};

export default BarraStatus;
