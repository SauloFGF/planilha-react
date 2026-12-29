import React from 'react';
import { converterMatrizEmTexto, converterTextoColadoEmValor, converterTextoEmMatriz } from './area-transferencia';
import { calcularIntervalo, calcularLinhasPorPagina, encontrarIndiceColunaAtiva, IDimensoesPlanilha, rolarAteCelula } from './geometria';
import {
  IPosicao, procurarEditavelMaisDistante, procurarEditavelNaPagina, procurarPrimeiraEditavel, procurarProximaEditavel, procurarUltimaEditavel,
} from './navegacao';
import { criarChaveCelula, PlanilhaStore } from './planilha.store';
import { formatarValorCelula, isCelulaEditavel } from './regras-celula';
import { Direcao, IAcoesTeclado } from './teclado';
import { IAlteracaoCelula, ICelula, IColuna, IIntervalo, ILinha, ValorCelula } from './tipos';

interface INovoValor extends IPosicao {
  valor: ValorCelula;
}

const DESLOCAMENTO_POR_DIRECAO: Record<Direcao, IPosicao> = {
  cima: { linhaIndice: -1, colunaIndice: 0 },
  baixo: { linhaIndice: 1, colunaIndice: 0 },
  esquerda: { linhaIndice: 0, colunaIndice: -1 },
  direita: { linhaIndice: 0, colunaIndice: 1 },
};

export interface IAcoesPlanilha extends IAcoesTeclado {
  /** Com `isEstendendoSelecao`, mantém a âncora e seleciona o intervalo até a célula (Shift+clique, arrastar). */
  selecionarCelula: (linhaIndice: number, colunaIndice: number, isEstendendoSelecao?: boolean) => void;
  /** Seleciona a linha mantendo a coluna atual. */
  selecionarLinha: (linhaIndice: number, isEstendendoSelecao?: boolean) => void;
  digitarCaractere: (caractere: string) => void;
  confirmarEdicao: () => void;
  focarPlanilha: () => void;
  /** Texto do intervalo selecionado no formato do Excel, ou `null` se nada estiver selecionado. */
  copiarSelecao: () => string | null;
  colar: (texto: string) => void;
}

/** Converte o texto digitado no editor em valor da célula. Texto vazio vira célula vazia. */
export function converterTextoEmValor(texto: string): ValorCelula {
  const textoSemEspacos = texto.trim();
  if (textoSemEspacos === '') return null;

  const valor = Number(textoSemEspacos);
  return Number.isFinite(valor) ? valor : null;
}

/** Todas as posições de um intervalo, linha por linha. */
function listarPosicoes(intervalo: IIntervalo): IPosicao[] {
  const posicoes: IPosicao[] = [];
  for (let linhaIndice = intervalo.linhaInicio; linhaIndice <= intervalo.linhaFim; linhaIndice++) {
    for (let colunaIndice = intervalo.colunaInicio; colunaIndice <= intervalo.colunaFim; colunaIndice++) {
      posicoes.push({ linhaIndice, colunaIndice });
    }
  }
  return posicoes;
}

function montarAvisoColagem(quantidadeAlterada: number, quantidadeIgnorada: number) {
  const alteradas = quantidadeAlterada === 1 ? '1 célula alterada' : `${quantidadeAlterada} células alteradas`;
  if (quantidadeIgnorada === 0) return `Colado: ${alteradas}.`;

  const ignorados = quantidadeIgnorada === 1 ? '1 valor ignorado' : `${quantidadeIgnorada} valores ignorados`;
  return `Colado: ${alteradas}, ${ignorados} (célula não editável ou valor inválido).`;
}

/**
 * Tudo o que o usuário pode fazer na planilha (teclado, mouse e área de transferência).
 *
 * As ações leem o estado atual direto da store no momento em que são executadas,
 * então não precisam ser recriadas a cada mudança de seleção.
 */
export function useAcoesPlanilha(params: {
  store: PlanilhaStore;
  linhas: ILinha[];
  colunas: IColuna[];
  inicioColunas: number[];
  dimensoes: IDimensoesPlanilha;
  areaRolagemRef: React.RefObject<HTMLDivElement | null>;
  /** Setas, Enter, Tab, Home/End e PageUp/PageDown pulam as células que não podem ser editadas. */
  isNavegarSomenteEditaveis: boolean;
  /** Nenhuma célula pode ser editada (a seleção, a navegação e o copiar continuam funcionando). */
  isSomenteLeitura: boolean;
  onAlterarCelulas: (alteracoes: IAlteracaoCelula[]) => void;
}): IAcoesPlanilha {
  const {
    store, linhas, colunas, inicioColunas, dimensoes, areaRolagemRef, isNavegarSomenteEditaveis, isSomenteLeitura, onAlterarCelulas,
  } = params;

  return React.useMemo(() => {
    const ultimaLinha = linhas.length - 1;
    const ultimaColuna = colunas.length - 1;
    const isPlanilhaVazia = linhas.length === 0 || colunas.length === 0;
    const tamanho = { quantidadeLinhas: linhas.length, quantidadeColunas: colunas.length };
    // Em somente leitura nenhuma célula é editável: pular as não editáveis deixaria a seleção parada.
    const isPularNaoEditaveis = isNavegarSomenteEditaveis && !isSomenteLeitura;
    const isEditavelNaPlanilha = (celula: ICelula | undefined, coluna: IColuna) =>
      isCelulaEditavel(celula, coluna, isSomenteLeitura);

    // #region Seleção

    /** Posição (índices) da célula ativa, ou `null` se nada estiver selecionado. */
    const obterPosicaoAtiva = (): IPosicao | null => {
      const { celulaAtiva } = store.obterSelecao();
      if (!celulaAtiva) return null;

      const colunaIndice = encontrarIndiceColunaAtiva(colunas, celulaAtiva);

      return {
        linhaIndice: Math.min(celulaAtiva.linhaIndice, ultimaLinha),
        colunaIndice: Math.max(0, colunaIndice),
      };
    };

    /** Intervalo selecionado, limitado ao tamanho atual da planilha. */
    const obterIntervalo = (): IIntervalo | null => {
      if (isPlanilhaVazia) return null;

      const intervalo = calcularIntervalo(colunas, store.obterSelecao());
      if (!intervalo) return null;

      return {
        ...intervalo,
        linhaInicio: Math.min(intervalo.linhaInicio, ultimaLinha),
        linhaFim: Math.min(intervalo.linhaFim, ultimaLinha),
      };
    };

    const criarCelulaAtiva = (posicao: IPosicao) => {
      const coluna = colunas[posicao.colunaIndice];
      return { linhaIndice: posicao.linhaIndice, colunaChave: coluna.chave, grupoChave: coluna.grupoChave };
    };

    const focarPlanilha = () => areaRolagemRef.current?.focus({ preventScroll: true });

    const selecionarCelula = (linhaIndice: number, colunaIndice: number, isEstendendoSelecao = false) => {
      if (isPlanilhaVazia) return;

      const linhaLimitada = Math.min(Math.max(linhaIndice, 0), ultimaLinha);
      const colunaLimitada = Math.min(Math.max(colunaIndice, 0), ultimaColuna);
      const celulaDestino = criarCelulaAtiva({ linhaIndice: linhaLimitada, colunaIndice: colunaLimitada });

      const { ancora } = store.obterSelecao();
      const novaAncora = isEstendendoSelecao && ancora ? ancora : celulaDestino;
      store.selecionarIntervalo(novaAncora, celulaDestino);

      if (areaRolagemRef.current) {
        rolarAteCelula(areaRolagemRef.current, { linhaIndice: linhaLimitada, colunaIndice: colunaLimitada, inicioColunas, dimensoes });
      }
    };

    /** Seleciona a partir da posição ativa (ou da primeira célula, se nada estiver selecionado). */
    const selecionarAPartirDaAtiva = (calcularDestino: (atual: IPosicao) => IPosicao, isEstendendoSelecao = false) => {
      const atual = obterPosicaoAtiva() ?? { linhaIndice: 0, colunaIndice: 0 };
      const destino = calcularDestino(atual);
      selecionarCelula(destino.linhaIndice, destino.colunaIndice, isEstendendoSelecao);
    };

    const calcularVizinha = (direcao: Direcao) => (atual: IPosicao): IPosicao => {
      const deslocamento = DESLOCAMENTO_POR_DIRECAO[direcao];
      return {
        linhaIndice: atual.linhaIndice + deslocamento.linhaIndice,
        colunaIndice: atual.colunaIndice + deslocamento.colunaIndice,
      };
    };

    const calcularBorda = (direcao: Direcao) => (atual: IPosicao): IPosicao => {
      switch (direcao) {
        case 'cima': return { ...atual, linhaIndice: 0 };
        case 'baixo': return { ...atual, linhaIndice: ultimaLinha };
        case 'esquerda': return { ...atual, colunaIndice: 0 };
        case 'direita': return { ...atual, colunaIndice: ultimaColuna };
      }
    };

    // #endregion

    // #region Navegação (setas, Enter, Tab, Home/End, PageUp/PageDown)

    const isPosicaoEditavel = (posicao: IPosicao) => {
      const coluna = colunas[posicao.colunaIndice];
      const celula = store.obterCelula(criarChaveCelula(linhas[posicao.linhaIndice].id, coluna.chave));
      return isEditavelNaPlanilha(celula, coluna);
    };

    /**
     * Com `isNavegarSomenteEditaveis` (e fora do somente leitura): seleciona a célula editável que `procurar` encontrar.
     * Sem nenhuma editável no caminho, a seleção fica onde está. Sem seleção, começa pela primeira editável.
     */
    const navegarAteEditavel = (procurar: (atual: IPosicao) => IPosicao | null) => {
      if (isPlanilhaVazia) return;

      const atual = obterPosicaoAtiva();
      const destino = atual ? procurar(atual) : procurarPrimeiraEditavel(tamanho, isPosicaoEditavel);
      if (destino) selecionarCelula(destino.linhaIndice, destino.colunaIndice);
    };

    const mover = (direcao: Direcao) => {
      if (isPularNaoEditaveis) navegarAteEditavel((atual) => procurarProximaEditavel(atual, direcao, tamanho, isPosicaoEditavel));
      else selecionarAPartirDaAtiva(calcularVizinha(direcao));
    };

    const moverAteBorda = (direcao: Direcao) => {
      if (isPularNaoEditaveis) navegarAteEditavel((atual) => procurarEditavelMaisDistante(atual, direcao, tamanho, isPosicaoEditavel));
      else selecionarAPartirDaAtiva(calcularBorda(direcao));
    };

    const moverUmaPagina = (direcao: 'cima' | 'baixo') => {
      const areaRolagem = areaRolagemRef.current;
      if (!areaRolagem) return;

      const linhasPorPagina = calcularLinhasPorPagina(areaRolagem, dimensoes);
      const deslocamento = direcao === 'cima' ? -linhasPorPagina : linhasPorPagina;

      if (isPularNaoEditaveis) {
        navegarAteEditavel((atual) => procurarEditavelNaPagina(atual, atual.linhaIndice + deslocamento, tamanho, isPosicaoEditavel));
      } else {
        selecionarAPartirDaAtiva((atual) => ({ ...atual, linhaIndice: atual.linhaIndice + deslocamento }));
      }
    };

    const irParaPrimeiraCelula = () => {
      if (isPularNaoEditaveis) navegarAteEditavel(() => procurarPrimeiraEditavel(tamanho, isPosicaoEditavel));
      else selecionarCelula(0, 0);
    };

    const irParaUltimaCelula = () => {
      if (isPularNaoEditaveis) navegarAteEditavel(() => procurarUltimaEditavel(tamanho, isPosicaoEditavel));
      else selecionarCelula(ultimaLinha, ultimaColuna);
    };

    // #endregion

    // #region Seleção de intervalo

    /** Igual ao Excel: a célula ativa vai para a primeira célula e o intervalo cobre a planilha inteira. */
    const selecionarTudo = () => {
      if (isPlanilhaVazia) return;

      const ultimaCelula = criarCelulaAtiva({ linhaIndice: ultimaLinha, colunaIndice: ultimaColuna });
      const primeiraCelula = criarCelulaAtiva({ linhaIndice: 0, colunaIndice: 0 });
      store.selecionarIntervalo(ultimaCelula, primeiraCelula);
    };

    // #endregion

    // #region Gravação de valores

    /**
     * Grava vários valores de uma vez e avisa quem usa a planilha em uma única chamada.
     * Ignora células que não existem, que não são editáveis ou cujo valor não mudou.
     * Retorna quantas células foram alteradas.
     */
    const gravarValores = (novosValores: INovoValor[]) => {
      const alteracoes: IAlteracaoCelula[] = [];

      for (const { linhaIndice, colunaIndice, valor } of novosValores) {
        const linha = linhas[linhaIndice];
        const coluna = colunas[colunaIndice];
        const chaveCelula = criarChaveCelula(linha.id, coluna.chave);
        const celula = store.obterCelula(chaveCelula);

        if (!celula || !isEditavelNaPlanilha(celula, coluna) || celula.valor === valor) continue;

        alteracoes.push({ chaveCelula, linha, coluna, valorAnterior: celula.valor, valorNovo: valor });
      }

      if (alteracoes.length === 0) return 0;

      // Uma gravação só na store: os totais e a soma da seleção recalculam uma vez.
      store.definirValores(alteracoes.map(({ linha, coluna, valorNovo }) => ({ linhaId: linha.id, colunaChave: coluna.chave, valor: valorNovo })));
      onAlterarCelulas(alteracoes);
      return alteracoes.length;
    };

    const gravarValorNaCelulaAtiva = (valor: ValorCelula) => {
      const posicao = obterPosicaoAtiva();
      if (!posicao || isPlanilhaVazia) return;

      gravarValores([{ ...posicao, valor }]);
    };

    /** Apaga os valores do intervalo. Só limpa colunas de número: uma coluna de opções nunca fica vazia. */
    const limparSelecao = () => {
      const intervalo = obterIntervalo();
      if (!intervalo) return;

      const novosValores = listarPosicoes(intervalo)
        .filter((posicao) => colunas[posicao.colunaIndice].editor?.tipo === 'numero')
        .map((posicao) => ({ ...posicao, valor: null }));

      gravarValores(novosValores);
    };

    /**
     * Ctrl+D, igual ao Excel: copia a primeira linha do intervalo para as linhas de baixo.
     * Com uma única linha selecionada, copia o valor da linha de cima.
     */
    const preencherParaBaixo = () => {
      const intervalo = obterIntervalo();
      if (!intervalo) return;

      const isUmaLinhaSo = intervalo.linhaInicio === intervalo.linhaFim;
      const linhaOrigem = isUmaLinhaSo ? intervalo.linhaInicio - 1 : intervalo.linhaInicio;
      if (linhaOrigem < 0) return;

      const novosValores: INovoValor[] = [];
      for (let colunaIndice = intervalo.colunaInicio; colunaIndice <= intervalo.colunaFim; colunaIndice++) {
        const celulaOrigem = store.obterCelula(criarChaveCelula(linhas[linhaOrigem].id, colunas[colunaIndice].chave));
        if (!celulaOrigem) continue;

        for (let linhaIndice = linhaOrigem + 1; linhaIndice <= intervalo.linhaFim; linhaIndice++) {
          novosValores.push({ linhaIndice, colunaIndice, valor: celulaOrigem.valor });
        }
      }

      gravarValores(novosValores);
    };

    // #endregion

    // #region Copiar e colar

    const copiarSelecao = () => {
      const intervalo = obterIntervalo();
      if (!intervalo) return null;

      const matriz: string[][] = [];
      for (let linhaIndice = intervalo.linhaInicio; linhaIndice <= intervalo.linhaFim; linhaIndice++) {
        const textosDaLinha: string[] = [];

        for (let colunaIndice = intervalo.colunaInicio; colunaIndice <= intervalo.colunaFim; colunaIndice++) {
          const coluna = colunas[colunaIndice];
          const celula = store.obterCelula(criarChaveCelula(linhas[linhaIndice].id, coluna.chave));
          textosDaLinha.push(celula ? formatarValorCelula(coluna, celula.valor) : '');
        }

        matriz.push(textosDaLinha);
      }

      return converterMatrizEmTexto(matriz);
    };

    /**
     * Cola a partir do canto superior esquerdo da seleção, igual ao Excel.
     * Um único valor colado sobre um intervalo preenche o intervalo inteiro.
     * Depois de colar, seleciona a área alterada e mostra o resultado na barra de status.
     */
    const colar = (texto: string) => {
      const intervalo = obterIntervalo();
      if (!intervalo) return;

      const matriz = converterTextoEmMatriz(texto);
      const isValorUnico = matriz.length === 1 && matriz[0].length === 1;
      const quantidadeColunasColadas = Math.max(...matriz.map((linha) => linha.length));

      const destino: IIntervalo = isValorUnico ? intervalo : {
        linhaInicio: intervalo.linhaInicio,
        colunaInicio: intervalo.colunaInicio,
        linhaFim: Math.min(intervalo.linhaInicio + matriz.length - 1, ultimaLinha),
        colunaFim: Math.min(intervalo.colunaInicio + quantidadeColunasColadas - 1, ultimaColuna),
      };

      const novosValores: INovoValor[] = [];
      let quantidadeIgnorada = 0;

      for (const posicao of listarPosicoes(destino)) {
        const textoColado = isValorUnico
          ? matriz[0][0]
          : matriz[posicao.linhaIndice - destino.linhaInicio][posicao.colunaIndice - destino.colunaInicio];
        // Linha colada mais curta que as outras: não há valor para esta coluna.
        if (textoColado === undefined) continue;

        const coluna = colunas[posicao.colunaIndice];
        const celula = store.obterCelula(criarChaveCelula(linhas[posicao.linhaIndice].id, coluna.chave));
        const valor = isEditavelNaPlanilha(celula, coluna) ? converterTextoColadoEmValor(textoColado, coluna) : undefined;

        if (valor === undefined) {
          // Texto vazio não conta como ignorado: não havia nada para colar ali.
          if (textoColado.trim() !== '') quantidadeIgnorada++;
          continue;
        }

        novosValores.push({ ...posicao, valor });
      }

      const quantidadeAlterada = gravarValores(novosValores);

      const cantoSuperiorEsquerdo = criarCelulaAtiva({ linhaIndice: destino.linhaInicio, colunaIndice: destino.colunaInicio });
      const cantoInferiorDireito = criarCelulaAtiva({ linhaIndice: destino.linhaFim, colunaIndice: destino.colunaFim });
      store.selecionarIntervalo(cantoInferiorDireito, cantoSuperiorEsquerdo);
      store.definirAviso(montarAvisoColagem(quantidadeAlterada, quantidadeIgnorada));
    };

    // #endregion

    // #region Edição

    /** Célula ativa com tudo o que é preciso para editá-la. */
    const obterCelulaAtiva = () => {
      const posicao = obterPosicaoAtiva();
      if (!posicao || isPlanilhaVazia) return null;

      const coluna = colunas[posicao.colunaIndice];
      const celula = store.obterCelula(criarChaveCelula(linhas[posicao.linhaIndice].id, coluna.chave));
      return { coluna, celula, isEditavel: isEditavelNaPlanilha(celula, coluna) };
    };

    const confirmarEdicao = () => {
      const { edicao } = store.obterSelecao();
      if (!edicao) return;

      store.encerrarEdicao();
      gravarValorNaCelulaAtiva(converterTextoEmValor(edicao.texto));
    };

    const confirmarEdicaoEMover = (direcao: Direcao | null) => {
      confirmarEdicao();
      if (direcao) mover(direcao);
      focarPlanilha();
    };

    const cancelarEdicao = () => {
      store.encerrarEdicao();
      focarPlanilha();
    };

    const editarCelula = () => {
      const ativa = obterCelulaAtiva();
      if (!ativa?.isEditavel) return;

      store.iniciarEdicao({ texto: ativa.celula?.valor?.toString() ?? '', origem: 'edicao' });
    };

    const apagarEComecarDigitacao = () => {
      const ativa = obterCelulaAtiva();
      if (!ativa?.isEditavel || ativa.coluna.editor?.tipo !== 'numero') return;

      store.iniciarEdicao({ texto: '', origem: 'digitacao' });
    };

    /**
     * Tecla de caractere com a planilha em navegação:
     * - coluna de número: um dígito começa a digitação (substituindo o valor, como no Excel);
     * - coluna de opções: o dígito N escolhe direto a N-ésima opção.
     */
    const digitarCaractere = (caractere: string) => {
      const ativa = obterCelulaAtiva();
      if (!ativa?.isEditavel) return;

      const isDigito = /^\d$/.test(caractere);
      if (!isDigito) return;

      const { editor } = ativa.coluna;
      if (editor?.tipo === 'numero') {
        store.iniciarEdicao({ texto: caractere, origem: 'digitacao' });
        return;
      }

      const opcaoEscolhida = editor?.tipo === 'opcoes' ? editor.opcoes[Number(caractere) - 1] : undefined;
      if (opcaoEscolhida) gravarValorNaCelulaAtiva(opcaoEscolhida.valor);
    };

    // #endregion

    return {
      selecionarCelula,
      selecionarLinha: (linhaIndice: number, isEstendendoSelecao = false) =>
        selecionarAPartirDaAtiva((atual) => ({ ...atual, linhaIndice }), isEstendendoSelecao),
      mover,
      moverAteBorda,
      estenderSelecao: (direcao: Direcao) => selecionarAPartirDaAtiva(calcularVizinha(direcao), true),
      estenderSelecaoAteBorda: (direcao: Direcao) => selecionarAPartirDaAtiva(calcularBorda(direcao), true),
      selecionarTudo,
      moverUmaPagina,
      irParaInicioDaLinha: () => moverAteBorda('esquerda'),
      irParaFimDaLinha: () => moverAteBorda('direita'),
      irParaPrimeiraCelula,
      irParaUltimaCelula,
      editarCelula,
      apagarEComecarDigitacao,
      limparSelecao,
      preencherParaBaixo,
      digitarCaractere,
      confirmarEdicao,
      confirmarEdicaoEMover,
      cancelarEdicao,
      focarPlanilha,
      copiarSelecao,
      colar,
    };
  }, [store, linhas, colunas, inicioColunas, dimensoes, areaRolagemRef, isNavegarSomenteEditaveis, isSomenteLeitura, onAlterarCelulas]);
}
