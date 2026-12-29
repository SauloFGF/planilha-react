import React from 'react';
import { IDimensoesPlanilha, IFaixaVisivel } from './geometria';
import * as jss from './jss';
import { PlanilhaStore, useSelecao } from './planilha.store';
import { ILinha } from './tipos';

interface ITitulosLinhasProps {
  store: PlanilhaStore;
  linhas: ILinha[];
  linhasVisiveis: IFaixaVisivel;
  dimensoes: IDimensoesPlanilha;
}

/** Coluna congelada à esquerda com o título de cada linha. As linhas selecionadas ficam destacadas. */
const TitulosLinhas: React.FC<ITitulosLinhasProps> = ({ store, linhas, linhasVisiveis, dimensoes }) => {
  const { celulaAtiva, ancora } = useSelecao(store);
  const primeiraLinhaSelecionada = Math.min(celulaAtiva?.linhaIndice ?? -1, ancora?.linhaIndice ?? -1);
  const ultimaLinhaSelecionada = Math.max(celulaAtiva?.linhaIndice ?? -1, ancora?.linhaIndice ?? -1);

  const titulos: React.ReactNode[] = [];
  for (let indice = linhasVisiveis.primeiro; indice <= linhasVisiveis.ultimo; indice++) {
    const linha = linhas[indice];

    titulos.push(<jss.TituloLinhaJss
      key={linha.id}
      data-linha-indice={indice}
      isLinhaSelecionada={indice >= primeiraLinhaSelecionada && indice <= ultimaLinhaSelecionada}
      isDestaque={!!linha.isDestaque}
      title={linha.subtitulo ? `${linha.titulo} (${linha.subtitulo})` : linha.titulo}
      style={{ top: indice * dimensoes.alturaLinha, width: dimensoes.larguraTituloLinha, height: dimensoes.alturaLinha }}
    >
      <jss.TextoTituloLinhaJss>{linha.titulo}</jss.TextoTituloLinhaJss>
      {linha.subtitulo && <jss.SubtituloLinhaJss>{linha.subtitulo}</jss.SubtituloLinhaJss>}
    </jss.TituloLinhaJss>);
  }

  return (<jss.ColunaTitulosLinhasJss style={{ width: dimensoes.larguraTituloLinha, height: linhas.length * dimensoes.alturaLinha }}>
    {titulos}
  </jss.ColunaTitulosLinhasJss>);
};

export default TitulosLinhas;
