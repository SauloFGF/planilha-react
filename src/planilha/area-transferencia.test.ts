import { describe, expect, it } from 'vitest';
import { converterMatrizEmTexto, converterTextoColadoEmValor, converterTextoEmMatriz } from './area-transferencia';
import { IColuna } from './tipos';

const colunaNumero: IColuna = { chave: 'horas', titulo: 'Horas', largura: 80, editor: { tipo: 'numero' } };
const colunaOpcoes: IColuna = {
  chave: 'situacao', titulo: 'Situação', largura: 80, editor: { tipo: 'opcoes', opcoes: [{ valor: 2, texto: 'Em curso' }] },
};

describe('copiar e colar', () => {
  it('lê o texto do Excel sem criar uma linha a mais no fim', () => {
    expect(converterTextoEmMatriz('1\t2\r\n3\t4\r\n')).toEqual([['1', '2'], ['3', '4']]);
  });

  it('o texto copiado volta igual ao ser colado', () => {
    const matriz = [['1', ''], ['3', '4']];
    expect(converterTextoEmMatriz(converterMatrizEmTexto(matriz))).toEqual(matriz);
  });

  it.each([['15', 15], ['1.500', 1500], [' 7 ', 7], ['', null], ['1,5', undefined], ['-3', undefined], ['abc', undefined]])(
    'coluna de número converte "%s" em %s', (texto, esperado) => {
      expect(converterTextoColadoEmValor(texto, colunaNumero)).toBe(esperado);
    });

  it.each([['em CURSO', 2], ['2', 2], ['Outra', undefined], ['', undefined]])(
    'coluna de opções converte "%s" em %s', (texto, esperado) => {
      expect(converterTextoColadoEmValor(texto, colunaOpcoes)).toBe(esperado);
    });
});
