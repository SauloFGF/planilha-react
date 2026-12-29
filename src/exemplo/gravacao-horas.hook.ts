import React from 'react';
import { horasApi } from './api/horas.api';
import { IHorasApi } from './api/horas.contrato';
import { converterAlteracoesEmRequisicao } from './api/horas.conversao';
import { identificacaoColunas } from './dados';
import { ErroApi } from '../api/cliente-http';
import { IAlteracaoCelula, PlanilhaStore, ResultadoEnvioLote, useGravacaoEmLote } from '../planilha';

/** Liga a planilha à API de horas. A fila, os lotes e o reenvio ficam em `useGravacaoEmLote`. */
export function useGravacaoHoras(store: PlanilhaStore, api: IHorasApi = horasApi) {
  const enviarLote = React.useCallback(async (alteracoes: IAlteracaoCelula[]): Promise<ResultadoEnvioLote> => {
    try {
      await api.salvarLote(converterAlteracoesEmRequisicao(alteracoes, identificacaoColunas));
      return { isSucesso: true };
    } catch (falha) {
      if (falha instanceof ErroApi) return { isSucesso: false, mensagemErro: falha.message };

      // Erro de programação: aparece no console, e `useGravacaoEmLote` marca as células com a mensagem padrão.
      console.error(falha);
      throw falha;
    }
  }, [api]);

  return useGravacaoEmLote({ store, enviarLote });
}
