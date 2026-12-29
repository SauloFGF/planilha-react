import { ICelulaAtiva, IColuna, IIntervalo, ISelecao, ValorCelula } from './tipos';

/**
 * Cálculos de posição e tamanho da planilha.
 *
 * Como a altura das linhas e a largura das colunas são fixas, a posição de qualquer
 * célula é calculada por conta, sem precisar medir nada no DOM.
 *
 * Coordenadas: "área de dados" é a parte rolável, sem a coluna de títulos das linhas
 * (à esquerda) e sem o cabeçalho (no topo), que ficam congelados.
 */
export interface IDimensoesPlanilha {
  alturaLinha: number;
  /** Altura da primeira linha do cabeçalho (grupos de colunas). */
  alturaGrupo: number;
  /** Altura da segunda linha do cabeçalho (títulos das colunas). */
  alturaTituloColuna: number;
  /** Altura da terceira linha do cabeçalho (totais das colunas). Ausente ou 0: sem linha de totais. */
  alturaLinhaTotais?: number;
  /** Largura da coluna congelada com os títulos das linhas. */
  larguraTituloLinha: number;
}

/** Tamanhos usados quando a tela não informa outros. */
export const DIMENSOES_PADRAO: Required<IDimensoesPlanilha> = {
  alturaLinha: 28,
  alturaGrupo: 58,
  alturaTituloColuna: 26,
  alturaLinhaTotais: 26,
  larguraTituloLinha: 190,
};

/**
 * Tamanhos que a planilha usa de fato: os padrões, trocados pelos que a tela informou.
 * Sem grupos, a linha de grupos some (altura 0). Sem a linha de totais, ela também some.
 */
export function montarDimensoes(params: {
  dimensoes?: Partial<IDimensoesPlanilha>;
  isComGrupos: boolean;
  isLinhaTotaisVisivel: boolean;
}): Required<IDimensoesPlanilha> {
  const { dimensoes, isComGrupos, isLinhaTotaisVisivel } = params;
  const dimensoesInformadas = { ...DIMENSOES_PADRAO, ...dimensoes };

  return {
    ...dimensoesInformadas,
    alturaGrupo: isComGrupos ? dimensoesInformadas.alturaGrupo : 0,
    alturaLinhaTotais: isLinhaTotaisVisivel ? dimensoesInformadas.alturaLinhaTotais : 0,
  };
}

/** Altura total do cabeçalho congelado (grupos + títulos das colunas + totais). */
export function calcularAlturaCabecalho(dimensoes: IDimensoesPlanilha) {
  return dimensoes.alturaGrupo + dimensoes.alturaTituloColuna + (dimensoes.alturaLinhaTotais ?? 0);
}

/**
 * Soma dos valores de uma coluna em todas as linhas.
 * Retorna `null` quando nenhuma linha tem valor (a planilha mostra a célula vazia).
 */
export function somarColuna(valores: Iterable<number | null | undefined>): number | null {
  let soma: number | null = null;
  for (const valor of valores) {
    if (valor === null || valor === undefined) continue;
    soma = (soma ?? 0) + valor;
  }
  return soma;
}

export interface IFaixaVisivel {
  primeiro: number;
  ultimo: number;
}

/**
 * Posição horizontal de início de cada coluna dentro da área de dados.
 * O array tem uma posição a mais no final, com a largura total das colunas.
 */
export function calcularInicioColunas(colunas: IColuna[]): number[] {
  const inicios = [0];
  for (const coluna of colunas) {
    inicios.push(inicios[inicios.length - 1] + coluna.largura);
  }
  return inicios;
}

export interface ILimitesGrupo {
  inicio: number;
  largura: number;
}

/** Posição e largura de cada grupo de colunas (para desenhar a primeira linha do cabeçalho). */
export function calcularLimitesGrupos(colunas: IColuna[], inicioColunas: number[]): Map<string, ILimitesGrupo> {
  const limitesPorGrupo = new Map<string, ILimitesGrupo>();

  colunas.forEach((coluna, indice) => {
    if (coluna.grupoChave === undefined) return;

    const limites = limitesPorGrupo.get(coluna.grupoChave);
    if (limites) {
      limites.largura += coluna.largura;
    } else {
      limitesPorGrupo.set(coluna.grupoChave, { inicio: inicioColunas[indice], largura: coluna.largura });
    }
  });

  return limitesPorGrupo;
}

/** Índice da coluna que contém a posição horizontal `x` (busca binária). */
export function encontrarColunaNaPosicao(inicioColunas: number[], x: number): number {
  const ultimaColuna = inicioColunas.length - 2;
  let menor = 0;
  let maior = ultimaColuna;

  while (menor < maior) {
    const meio = Math.ceil((menor + maior) / 2);
    if (inicioColunas[meio] <= x) menor = meio;
    else maior = meio - 1;
  }

  return Math.max(0, menor);
}

/**
 * Calcula quais linhas e colunas aparecem na tela.
 * `folga` desenha algumas linhas/colunas a mais para a rolagem não mostrar espaço em branco.
 */
export function calcularFaixasVisiveis(params: {
  scrollTop: number;
  scrollLeft: number;
  larguraVisivel: number;
  alturaVisivel: number;
  quantidadeLinhas: number;
  inicioColunas: number[];
  dimensoes: IDimensoesPlanilha;
  folga: number;
}): { linhas: IFaixaVisivel; colunas: IFaixaVisivel } {
  const { scrollTop, scrollLeft, larguraVisivel, alturaVisivel, quantidadeLinhas, inicioColunas, dimensoes, folga } = params;
  const quantidadeColunas = inicioColunas.length - 1;

  const alturaDados = Math.max(0, alturaVisivel - calcularAlturaCabecalho(dimensoes));
  const primeiraLinha = Math.floor(scrollTop / dimensoes.alturaLinha);
  const ultimaLinha = Math.ceil((scrollTop + alturaDados) / dimensoes.alturaLinha);

  const larguraDados = Math.max(0, larguraVisivel - dimensoes.larguraTituloLinha);
  const primeiraColuna = encontrarColunaNaPosicao(inicioColunas, scrollLeft);
  const ultimaColuna = encontrarColunaNaPosicao(inicioColunas, scrollLeft + larguraDados);

  return {
    linhas: {
      primeiro: Math.max(0, primeiraLinha - folga),
      ultimo: Math.min(quantidadeLinhas - 1, ultimaLinha + folga),
    },
    colunas: {
      primeiro: Math.max(0, primeiraColuna - folga),
      ultimo: Math.min(quantidadeColunas - 1, ultimaColuna + folga),
    },
  };
}

/**
 * Rola o mínimo necessário para a célula ficar inteira na tela,
 * descontando o cabeçalho e a coluna congelados.
 */
export function rolarAteCelula(areaRolagem: HTMLElement, params: {
  linhaIndice: number;
  colunaIndice: number;
  inicioColunas: number[];
  dimensoes: IDimensoesPlanilha;
}) {
  const { linhaIndice, colunaIndice, inicioColunas, dimensoes } = params;

  const celulaTopo = linhaIndice * dimensoes.alturaLinha;
  const celulaBase = celulaTopo + dimensoes.alturaLinha;
  const celulaEsquerda = inicioColunas[colunaIndice];
  const celulaDireita = inicioColunas[colunaIndice + 1];

  const alturaDados = areaRolagem.clientHeight - calcularAlturaCabecalho(dimensoes);
  const larguraDados = areaRolagem.clientWidth - dimensoes.larguraTituloLinha;

  let scrollTop = areaRolagem.scrollTop;
  if (celulaTopo < scrollTop) scrollTop = celulaTopo;
  else if (celulaBase > scrollTop + alturaDados) scrollTop = celulaBase - alturaDados;

  let scrollLeft = areaRolagem.scrollLeft;
  if (celulaEsquerda < scrollLeft) scrollLeft = celulaEsquerda;
  else if (celulaDireita > scrollLeft + larguraDados) scrollLeft = celulaDireita - larguraDados;

  if (scrollTop !== areaRolagem.scrollTop || scrollLeft !== areaRolagem.scrollLeft) {
    areaRolagem.scrollTo({ top: scrollTop, left: scrollLeft });
  }
}

/** Quantas linhas inteiras cabem na área de dados (usado no PageUp/PageDown). */
export function calcularLinhasPorPagina(areaRolagem: HTMLElement, dimensoes: IDimensoesPlanilha) {
  const alturaDados = areaRolagem.clientHeight - calcularAlturaCabecalho(dimensoes);
  return Math.max(1, Math.floor(alturaDados / dimensoes.alturaLinha) - 1);
}

/**
 * Índice da coluna da célula ativa. Se a coluna sumiu (grupo recolhido),
 * usa a primeira coluna que sobrou do mesmo grupo. Retorna -1 se não encontrar.
 */
export function encontrarIndiceColunaAtiva(colunas: IColuna[], celulaAtiva: ICelulaAtiva): number {
  const indice = colunas.findIndex((coluna) => coluna.chave === celulaAtiva.colunaChave);
  if (indice >= 0) return indice;

  // Coluna sem grupo não tem para onde voltar.
  if (celulaAtiva.grupoChave === undefined) return -1;
  return colunas.findIndex((coluna) => coluna.grupoChave === celulaAtiva.grupoChave);
}

/**
 * Retângulo entre a âncora e a célula ativa, em índices.
 * Retorna `null` quando nada está selecionado ou a coluna não existe mais.
 */
export function calcularIntervalo(colunas: IColuna[], selecao: ISelecao): IIntervalo | null {
  const { celulaAtiva, ancora } = selecao;
  if (!celulaAtiva) return null;

  const colunaAtivaIndice = encontrarIndiceColunaAtiva(colunas, celulaAtiva);
  if (colunaAtivaIndice < 0) return null;

  const ancoraOuAtiva = ancora ?? celulaAtiva;
  const colunaAncoraIndice = encontrarIndiceColunaAtiva(colunas, ancoraOuAtiva);
  const colunaAncoraValida = colunaAncoraIndice < 0 ? colunaAtivaIndice : colunaAncoraIndice;

  return {
    linhaInicio: Math.min(ancoraOuAtiva.linhaIndice, celulaAtiva.linhaIndice),
    linhaFim: Math.max(ancoraOuAtiva.linhaIndice, celulaAtiva.linhaIndice),
    colunaInicio: Math.min(colunaAncoraValida, colunaAtivaIndice),
    colunaFim: Math.max(colunaAncoraValida, colunaAtivaIndice),
  };
}

export function contarCelulasDoIntervalo(intervalo: IIntervalo) {
  return (intervalo.linhaFim - intervalo.linhaInicio + 1) * (intervalo.colunaFim - intervalo.colunaInicio + 1);
}

/**
 * Soma das células do intervalo, igual ao rodapé do Excel.
 * Só entram as colunas totalizadas (as mesmas da linha de totais): somar códigos, como os de uma coluna de opções, não faz sentido.
 * Retorna `null` quando não há nenhum valor para somar.
 */
export function somarIntervalo(
  intervalo: IIntervalo,
  colunas: IColuna[],
  obterValor: (linhaIndice: number, coluna: IColuna) => ValorCelula | undefined
): number | null {
  function* valoresSomaveis() {
    for (let colunaIndice = intervalo.colunaInicio; colunaIndice <= intervalo.colunaFim; colunaIndice++) {
      const coluna = colunas[colunaIndice];
      if (!coluna.isTotalizada) continue;

      for (let linhaIndice = intervalo.linhaInicio; linhaIndice <= intervalo.linhaFim; linhaIndice++) {
        yield obterValor(linhaIndice, coluna);
      }
    }
  }

  return somarColuna(valoresSomaveis());
}
