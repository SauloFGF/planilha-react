import React from 'react';
import { calcularAlturaCabecalho, calcularIntervalo, contarCelulasDoIntervalo, IDimensoesPlanilha } from './geometria';
import * as jss from './jss';
import { PlanilhaStore, useSelecao } from './planilha.store';
import { IColuna } from './tipos';

interface IIntervaloSelecionadoProps {
  store: PlanilhaStore;
  colunas: IColuna[];
  inicioColunas: number[];
  dimensoes: IDimensoesPlanilha;
}

/**
 * Destaca o intervalo selecionado com um único retângulo sobre as células.
 * Não aparece quando só uma célula está selecionada (aí basta a moldura da célula ativa).
 */
const IntervaloSelecionado: React.FC<IIntervaloSelecionadoProps> = ({ store, colunas, inicioColunas, dimensoes }) => {
  const intervalo = calcularIntervalo(colunas, useSelecao(store));
  if (!intervalo || contarCelulasDoIntervalo(intervalo) === 1) return null;

  return (<jss.IntervaloSelecionadoJss style={{
    top: calcularAlturaCabecalho(dimensoes) + intervalo.linhaInicio * dimensoes.alturaLinha,
    left: dimensoes.larguraTituloLinha + inicioColunas[intervalo.colunaInicio],
    width: inicioColunas[intervalo.colunaFim + 1] - inicioColunas[intervalo.colunaInicio],
    height: (intervalo.linhaFim - intervalo.linhaInicio + 1) * dimensoes.alturaLinha,
  }} />);
};

export default IntervaloSelecionado;
