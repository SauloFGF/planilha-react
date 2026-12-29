import React from 'react';
import { calcularAlturaCabecalho, calcularIntervalo, IDimensoesPlanilha, IFaixaVisivel, ILimitesGrupo, somarColuna } from './geometria';
import * as jss from './jss';
import { criarChaveCelula, PlanilhaStore, useSelecao, useVersaoValores } from './planilha.store';
import { formatarValorCelula } from './regras-celula';
import { IColuna, IGrupoExibido, ILinha } from './tipos';

interface ICabecalhoPlanilhaProps {
  store: PlanilhaStore;
  linhas: ILinha[];
  colunas: IColuna[];
  grupos: IGrupoExibido[];
  limitesPorGrupo: Map<string, ILimitesGrupo>;
  inicioColunas: number[];
  colunasVisiveis: IFaixaVisivel;
  dimensoes: Required<IDimensoesPlanilha>;
  tituloColunaLinhas: string;
  renderizarCabecalhoGrupo?: (grupo: IGrupoExibido) => React.ReactNode;
  onAlternarGrupo: (grupoChave: string) => void;
}

/**
 * Cabeçalho congelado no topo, com até três linhas:
 * 1. grupos de colunas (só quando há grupos; clicar recolhe/expande o grupo, quando ele tem o que recolher);
 * 2. títulos das colunas (as colunas selecionadas ficam destacadas);
 * 3. totais das colunas (só quando a linha de totais está ligada).
 * Uma linha desligada tem altura 0 em `dimensoes` (veja `montarDimensoes`).
 */
const CabecalhoPlanilha: React.FC<ICabecalhoPlanilhaProps> = ({
  store, linhas, colunas, grupos, limitesPorGrupo, inicioColunas, colunasVisiveis, dimensoes, tituloColunaLinhas,
  renderizarCabecalhoGrupo, onAlternarGrupo,
}) => {
  const intervalo = calcularIntervalo(colunas, useSelecao(store));
  const alturaCabecalho = calcularAlturaCabecalho(dimensoes);
  const alturaLinhaTotais = dimensoes.alturaLinhaTotais;
  const alturaCanto = alturaCabecalho - alturaLinhaTotais;

  const indicesColunasVisiveis: number[] = [];
  for (let indice = colunasVisiveis.primeiro; indice <= colunasVisiveis.ultimo; indice++) {
    indicesColunasVisiveis.push(indice);
  }

  const chavesGruposVisiveis = new Set(indicesColunasVisiveis.map((indice) => colunas[indice].grupoChave));
  const gruposVisiveis = grupos.filter((grupo) => chavesGruposVisiveis.has(grupo.chave));

  return (<jss.CabecalhoJss style={{ height: alturaCabecalho }}>
    <jss.CantoJss style={{ width: dimensoes.larguraTituloLinha, height: alturaCanto }}>
      {tituloColunaLinhas}
    </jss.CantoJss>
    {alturaLinhaTotais > 0 && (<>
      <jss.CantoTotaisJss style={{ width: dimensoes.larguraTituloLinha, height: alturaLinhaTotais }}>Total</jss.CantoTotaisJss>
      <LinhaTotais store={store} linhas={linhas} colunas={colunas} indicesColunasVisiveis={indicesColunasVisiveis}
        inicioColunas={inicioColunas} dimensoes={dimensoes} />
    </>)}

    {gruposVisiveis.map((grupo) => {
      const limites = limitesPorGrupo.get(grupo.chave)!;

      return (<jss.CabecalhoGrupoJss
        key={grupo.chave}
        isClicavel={grupo.isRecolhivel}
        role={grupo.isRecolhivel ? 'button' : undefined}
        title={grupo.isRecolhivel ? (grupo.isRecolhido ? 'Clique para expandir' : 'Clique para recolher') : undefined}
        aria-expanded={grupo.isRecolhivel ? !grupo.isRecolhido : undefined}
        style={{ left: dimensoes.larguraTituloLinha + limites.inicio, width: limites.largura, height: dimensoes.alturaGrupo }}
        onClick={() => onAlternarGrupo(grupo.chave)}
      >
        {renderizarCabecalhoGrupo ? renderizarCabecalhoGrupo(grupo) : grupo.descricao}
      </jss.CabecalhoGrupoJss>);
    })}

    {indicesColunasVisiveis.map((indice) => {
      const coluna = colunas[indice];

      return (<jss.TituloColunaJss
        key={coluna.chave}
        isColunaSelecionada={!!intervalo && indice >= intervalo.colunaInicio && indice <= intervalo.colunaFim}
        style={{
          top: dimensoes.alturaGrupo,
          left: dimensoes.larguraTituloLinha + inicioColunas[indice],
          width: coluna.largura,
          height: dimensoes.alturaTituloColuna,
        }}
      >
        {coluna.titulo}
      </jss.TituloColunaJss>);
    })}
  </jss.CabecalhoJss>);
};

interface ILinhaTotaisProps {
  store: PlanilhaStore;
  linhas: ILinha[];
  colunas: IColuna[];
  indicesColunasVisiveis: number[];
  inicioColunas: number[];
  dimensoes: Required<IDimensoesPlanilha>;
}

/**
 * Soma de cada coluna totalizada, considerando todas as linhas (e não só as visíveis na tela).
 * Assina a versão dos valores da store: recalcula a cada valor alterado.
 */
const LinhaTotais: React.FC<ILinhaTotaisProps> = ({ store, linhas, colunas, indicesColunasVisiveis, inicioColunas, dimensoes }) => {
  useVersaoValores(store);

  return (<>
    {indicesColunasVisiveis.map((indice) => {
      const coluna = colunas[indice];
      const total = coluna.isTotalizada
        ? somarColuna(linhas.map((linha) => store.obterCelula(criarChaveCelula(linha.id, coluna.chave))?.valor))
        : null;

      return (<jss.TotalColunaJss
        key={coluna.chave}
        style={{
          top: dimensoes.alturaGrupo + dimensoes.alturaTituloColuna,
          left: dimensoes.larguraTituloLinha + inicioColunas[indice],
          width: coluna.largura,
          height: dimensoes.alturaLinhaTotais,
        }}
      >
        {total === null ? '' : formatarValorCelula(coluna, total)}
      </jss.TotalColunaJss>);
    })}
  </>);
};

export default CabecalhoPlanilha;
