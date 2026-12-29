import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResultadoEnvioLote, useGravacaoEmLote } from './gravacao-em-lote.hook';
import { criarChaveCelula, PlanilhaStore } from './planilha.store';
import { IAlteracaoCelula } from './tipos';

const SUCESSO: ResultadoEnvioLote = { isSucesso: true };
const FALHA: ResultadoEnvioLote = { isSucesso: false, mensagemErro: 'Recusado' };

const criarAlteracao = (linhaId: string, valorNovo: number): IAlteracaoCelula => ({
  chaveCelula: criarChaveCelula(linhaId, 'horas'),
  linha: { id: linhaId, titulo: linhaId },
  coluna: { chave: 'horas', titulo: 'Horas', largura: 80 },
  valorAnterior: null,
  valorNovo,
});

function montar() {
  const store = new PlanilhaStore(['a', 'b'].map((linhaId) => ({ linhaId, colunaChave: 'horas', valor: null, isEditavel: true })));
  const enviarLote = vi.fn<(alteracoes: IAlteracaoCelula[]) => Promise<ResultadoEnvioLote>>().mockResolvedValue(SUCESSO);
  const { result } = renderHook(() => useGravacaoEmLote({ store, enviarLote }));
  const valoresEnviados = () => enviarLote.mock.calls.map(([alteracoes]) => alteracoes.map(({ linha, valorNovo }) => [linha.id, valorNovo]));
  return { store, enviarLote, gravacao: result.current, valoresEnviados };
}

const avancar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useGravacaoEmLote', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('junta alterações seguidas em um envio, com o último valor de cada célula', async () => {
    const { store, gravacao, valoresEnviados } = montar();

    gravacao.gravarAlteracoes([criarAlteracao('a', 1)]);
    gravacao.gravarAlteracoes([criarAlteracao('a', 12), criarAlteracao('b', 5)]);
    expect(store.obterResumoGravacao().quantidadeSalvando).toBe(2);
    await avancar(300);

    expect(valoresEnviados()).toEqual([[['a', 12], ['b', 5]]]);
    expect(store.obterResumoGravacao()).toEqual({ quantidadeSalvando: 0, quantidadeComErro: 0 });
  });

  it('o que muda durante um envio vai no lote seguinte', async () => {
    const { store, enviarLote, gravacao, valoresEnviados } = montar();
    enviarLote.mockImplementationOnce(() => new Promise((resolve) => setTimeout(() => resolve(SUCESSO), 1_000)));

    gravacao.gravarAlteracoes([criarAlteracao('a', 1)]);
    await avancar(400);
    gravacao.gravarAlteracoes([criarAlteracao('a', 2)]);
    await avancar(400);
    expect(valoresEnviados()).toEqual([[['a', 1]]]);
    await avancar(1_000);

    expect(valoresEnviados()).toEqual([[['a', 1]], [['a', 2]]]);
    expect(store.obterResumoGravacao().quantidadeSalvando).toBe(0);
  });

  it('marca o erro e reenvia quando a tela pede', async () => {
    const { store, enviarLote, gravacao } = montar();
    enviarLote.mockResolvedValueOnce(FALHA);

    gravacao.gravarAlteracoes([criarAlteracao('a', 1)]);
    await avancar(300);
    expect(store.obterCelula(criarChaveCelula('a', 'horas'))).toMatchObject({ statusGravacao: 'erro', mensagemErro: 'Recusado' });

    await act(async () => { expect(await gravacao.reenviarCelulasComErro()).toBe(true); });
    expect(store.obterResumoGravacao().quantidadeComErro).toBe(0);
  });

  it('envia a célula com erro separada da alteração nova', async () => {
    const { enviarLote, gravacao, valoresEnviados } = montar();
    enviarLote.mockResolvedValueOnce(FALHA);

    gravacao.gravarAlteracoes([criarAlteracao('a', 999)]);
    await avancar(300);
    gravacao.gravarAlteracoes([criarAlteracao('b', 5)]);
    await avancar(300);

    expect(valoresEnviados()).toEqual([[['a', 999]], [['b', 5]], [['a', 999]]]);
  });
});
