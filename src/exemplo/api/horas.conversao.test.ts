import { describe, expect, it } from 'vitest';
import { converterAlteracoesEmRequisicao } from './horas.conversao';
import { ChaveCelula, IAlteracaoCelula, ValorCelula } from '../../planilha';
import { colunas, identificacaoColunas, linhas } from '../dados';

const criarAlteracao = (linhaIndice: number, colunaChave: string, valorNovo: ValorCelula): IAlteracaoCelula => ({
  chaveCelula: '' as ChaveCelula,
  linha: linhas[linhaIndice],
  coluna: colunas.find((coluna) => coluna.chave === colunaChave)!,
  valorAnterior: null,
  valorNovo,
});

describe('conversão para a API de horas', () => {
  it('junta horas e situação da mesma pessoa e projeto, e separa os demais', () => {
    const { registros } = converterAlteracoesEmRequisicao([
      criarAlteracao(0, 'projeto-1:realizado', 8),
      criarAlteracao(0, 'projeto-1:situacao', 3),
      criarAlteracao(1, 'projeto-1:realizado', 4),
    ], identificacaoColunas);

    expect(registros).toEqual([
      { pessoaId: 'pessoa-1', projetoId: 'projeto-1', horasRealizadas: 8, situacao: 3 },
      { pessoaId: 'pessoa-2', projetoId: 'projeto-1', horasRealizadas: 4 },
    ]);
  });

  it('envia null quando o usuário apaga as horas', () => {
    const { registros } = converterAlteracoesEmRequisicao([criarAlteracao(0, 'projeto-2:realizado', null)], identificacaoColunas);
    expect(registros).toEqual([{ pessoaId: 'pessoa-1', projetoId: 'projeto-2', horasRealizadas: null }]);
  });

  it('falha em vez de ignorar uma coluna que a API não recebe', () => {
    expect(() => converterAlteracoesEmRequisicao([criarAlteracao(0, 'projeto-1:planejado', 1)], identificacaoColunas)).toThrow('projeto-1:planejado');
  });
});
