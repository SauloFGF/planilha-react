import React from 'react';
import { celulas, colunas, grupos, HORAS_MAXIMAS, linhas } from './dados';
import { useGravacaoHoras } from './gravacao-horas.hook';
import { Planilha, usePlanilhaStore, useResumoGravacao } from '../planilha';

const Exemplo: React.FC = () => {
  const [isSomenteLeitura, setIsSomenteLeitura] = React.useState(false);
  const [isNavegarSomenteEditaveis, setIsNavegarSomenteEditaveis] = React.useState(false);

  const store = usePlanilhaStore(celulas);
  const { gravarAlteracoes, reenviarCelulasComErro } = useGravacaoHoras(store);
  const { quantidadeSalvando, quantidadeComErro } = useResumoGravacao(store);

  return (<main style={{ padding: 16 }}>
    <h1 style={{ margin: '0 0 4px', fontSize: '1.3rem' }}>Horas por projeto</h1>
    <p style={{ margin: '0 0 12px' }}>
      Dados inventados: {linhas.length} pessoas × {colunas.length} colunas. Digite mais de {HORAS_MAXIMAS} horas para ver um erro de gravação.
    </p>
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', minHeight: 28, marginBottom: 8 }}>
      <label>
        <input type='checkbox' checked={isSomenteLeitura} onChange={(evento) => setIsSomenteLeitura(evento.target.checked)} /> Somente leitura
      </label>
      <label>
        <input type='checkbox' checked={isNavegarSomenteEditaveis}
          onChange={(evento) => setIsNavegarSomenteEditaveis(evento.target.checked)} /> Pular células não editáveis
      </label>
      {quantidadeComErro > 0 && (
        <button type='button' disabled={quantidadeSalvando > 0} onClick={reenviarCelulasComErro}>Reenviar ({quantidadeComErro})</button>
      )}
    </div>
    <Planilha
      store={store}
      linhas={linhas}
      colunas={colunas}
      grupos={grupos}
      tituloColunaLinhas='Pessoas'
      isLinhaTotaisVisivel
      isRecolherTodosVisivel
      isSituacaoGravacaoVisivel={!isSomenteLeitura}
      isSomenteLeitura={isSomenteLeitura}
      isNavegarSomenteEditaveis={isNavegarSomenteEditaveis}
      onAlterarCelulas={gravarAlteracoes}
    />
  </main>);
};

export default Exemplo;
