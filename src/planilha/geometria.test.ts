import { describe, expect, it } from 'vitest';
import { calcularFaixasVisiveis, calcularInicioColunas, DIMENSOES_PADRAO, encontrarColunaNaPosicao, somarColuna } from './geometria';
import { IColuna } from './tipos';

const criarColunas = (larguras: number[]): IColuna[] =>
  larguras.map((largura, indice) => ({ chave: String(indice), titulo: '', largura }));

describe('geometria', () => {
  it('calcula onde cada coluna começa e a largura total', () => {
    expect(calcularInicioColunas(criarColunas([80, 50, 70]))).toEqual([0, 80, 130, 200]);
  });

  it.each([[0, 0], [79, 0], [80, 1], [199, 2], [999, 2]])('na posição %i está a coluna %i', (x, coluna) => {
    expect(encontrarColunaNaPosicao([0, 80, 130, 200], x)).toBe(coluna);
  });

  it('soma ignorando vazios e retorna null quando não há valor', () => {
    expect(somarColuna([1, null, undefined, 4])).toBe(5);
    expect(somarColuna([null, undefined])).toBeNull();
  });

  it('desenha só uma parte pequena de uma planilha grande', () => {
    const { linhas, colunas } = calcularFaixasVisiveis({
      scrollTop: 28_000, scrollLeft: 8_000, larguraVisivel: 1_000, alturaVisivel: 600, quantidadeLinhas: 10_000,
      inicioColunas: calcularInicioColunas(criarColunas(Array(500).fill(80))), dimensoes: DIMENSOES_PADRAO, folga: 2,
    });

    expect(linhas.primeiro).toBeLessThanOrEqual(1_000);
    expect(linhas.ultimo).toBeGreaterThan(1_000);
    expect(linhas.ultimo - linhas.primeiro).toBeLessThan(40);
    expect(colunas.primeiro).toBeLessThanOrEqual(100);
    expect(colunas.ultimo - colunas.primeiro).toBeLessThan(25);
  });
});
