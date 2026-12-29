import React from 'react';
import { ChaveCelula, ICelula, ICelulaAtiva, ICelulaInicial, IEdicao, IResumoGravacao, ISelecao, IValorCelula, ValorCelula } from './tipos';

type Ouvinte = () => void;

const SEPARADOR_CHAVE_CELULA = '|';

/** Uso interno da planilha. A tela recebe as chaves prontas e não precisa montar. */
export function criarChaveCelula(linhaId: string, colunaChave: string): ChaveCelula {
  return `${linhaId}${SEPARADOR_CHAVE_CELULA}${colunaChave}` as ChaveCelula;
}

function isMesmaCelula(celulaA: ICelulaAtiva | null, celulaB: ICelulaAtiva | null) {
  return celulaA?.linhaIndice === celulaB?.linhaIndice && celulaA?.colunaChave === celulaB?.colunaChave;
}

function montarMapaCelulas(celulasIniciais: readonly ICelulaInicial[]) {
  const celulas = new Map<ChaveCelula, ICelula>();
  for (const { linhaId, colunaChave, valor, isEditavel = false } of celulasIniciais) {
    celulas.set(criarChaveCelula(linhaId, colunaChave), { valor, isEditavel });
  }
  return celulas;
}

/**
 * Guarda o estado da planilha fora do React.
 *
 * Cada componente assina só o pedaço que usa (uma célula, a seleção ou o resumo de gravação).
 * Assim, digitar em uma célula re-renderiza apenas aquela célula, e não a planilha inteira.
 *
 * O que a tela usa:
 * - `obterValor` para ler um valor;
 * - `definirValores` quando o valor muda fora da digitação (ex.: o servidor recalculou);
 * - `marcarSalvando`, `marcarSalvo` e `marcarErro` para mostrar a gravação nas células;
 * - `definirAviso` para uma mensagem curta no rodapé.
 * O restante (seleção, edição, assinaturas) é da própria planilha.
 */
export class PlanilhaStore {
  private readonly celulas: Map<ChaveCelula, ICelula>;
  private readonly ouvintesPorCelula = new Map<ChaveCelula, Set<Ouvinte>>();

  private selecao: ISelecao = { celulaAtiva: null, ancora: null, edicao: null };
  private readonly ouvintesSelecao = new Set<Ouvinte>();

  private readonly celulasSalvando = new Set<ChaveCelula>();
  private readonly celulasComErro = new Set<ChaveCelula>();
  private resumoGravacao: IResumoGravacao = { quantidadeSalvando: 0, quantidadeComErro: 0 };
  private readonly ouvintesGravacao = new Set<Ouvinte>();

  /** Muda a cada valor alterado em qualquer célula. Quem soma colunas assina esta versão. */
  private versaoValores = 0;
  private readonly ouvintesValores = new Set<Ouvinte>();

  private aviso: string | null = null;
  private readonly ouvintesAviso = new Set<Ouvinte>();

  constructor(celulasIniciais: readonly ICelulaInicial[]) {
    this.celulas = montarMapaCelulas(celulasIniciais);
  }

  // #region Valores (usado pela tela)

  /** Valor atual da célula. `undefined` quando a linha não tem célula para a coluna. */
  obterValor = (linhaId: string, colunaChave: string): ValorCelula | undefined =>
    this.celulas.get(criarChaveCelula(linhaId, colunaChave))?.valor;

  /**
   * Troca valores de células que já existem, sem avisar `onAlterarCelulas` (não foi o usuário que digitou).
   * Também é o caminho da própria planilha ao gravar o que o usuário digitou, colou ou apagou.
   */
  definirValores = (valores: readonly IValorCelula[]) => {
    this.alterarCelulas(valores.map(({ linhaId, colunaChave, valor, isEditavel }) => ({
      chaveCelula: criarChaveCelula(linhaId, colunaChave),
      alteracao: isEditavel === undefined ? { valor } : { valor, isEditavel },
    })));
  };

  // #endregion

  // #region Situação da gravação (usado pela tela)

  marcarSalvando = (chavesCelulas: readonly ChaveCelula[]) => {
    this.alterarCelulas(chavesCelulas.map((chaveCelula) => ({
      chaveCelula, alteracao: { statusGravacao: 'salvando', mensagemErro: undefined },
    })));
  };

  marcarSalvo = (chavesCelulas: readonly ChaveCelula[]) => {
    this.alterarCelulas(chavesCelulas.map((chaveCelula) => ({
      chaveCelula, alteracao: { statusGravacao: undefined, mensagemErro: undefined },
    })));
  };

  marcarErro = (chavesCelulas: readonly ChaveCelula[], mensagemErro: string) => {
    this.alterarCelulas(chavesCelulas.map((chaveCelula) => ({
      chaveCelula, alteracao: { statusGravacao: 'erro', mensagemErro },
    })));
  };

  // #endregion

  // #region Células (uso interno da planilha)

  obterCelula = (chaveCelula: ChaveCelula): ICelula | undefined => this.celulas.get(chaveCelula);

  obterVersaoValores = () => this.versaoValores;

  assinarValores = (ouvinte: Ouvinte) => {
    this.ouvintesValores.add(ouvinte);
    return () => {
      this.ouvintesValores.delete(ouvinte);
    };
  };

  assinarCelula = (chaveCelula: ChaveCelula, ouvinte: Ouvinte) => {
    let ouvintes = this.ouvintesPorCelula.get(chaveCelula);
    if (!ouvintes) {
      ouvintes = new Set();
      this.ouvintesPorCelula.set(chaveCelula, ouvintes);
    }
    ouvintes.add(ouvinte);

    return () => {
      ouvintes.delete(ouvinte);
      if (ouvintes.size === 0) this.ouvintesPorCelula.delete(chaveCelula);
    };
  };

  /**
   * Aplica várias alterações e avisa cada ouvinte uma vez só no fim
   * (colar 500 células recalcula os totais 1 vez, e não 500). Chave que não existe é ignorada.
   */
  private alterarCelulas(alteracoes: { chaveCelula: ChaveCelula; alteracao: Partial<ICelula> }[]) {
    const celulasAlteradas: ChaveCelula[] = [];
    let isValorMudou = false;
    let isResumoMudou = false;

    for (const { chaveCelula, alteracao } of alteracoes) {
      const celulaAtual = this.celulas.get(chaveCelula);
      if (!celulaAtual) continue;

      const celulaNova = { ...celulaAtual, ...alteracao };
      this.celulas.set(chaveCelula, celulaNova);
      celulasAlteradas.push(chaveCelula);
      if (celulaNova.valor !== celulaAtual.valor) isValorMudou = true;
      if (this.atualizarResumoGravacao(chaveCelula, celulaNova)) isResumoMudou = true;
    }

    celulasAlteradas.forEach((chaveCelula) => this.ouvintesPorCelula.get(chaveCelula)?.forEach((ouvinte) => ouvinte()));

    if (isValorMudou) {
      this.versaoValores++;
      this.ouvintesValores.forEach((ouvinte) => ouvinte());
    }

    if (isResumoMudou) {
      this.resumoGravacao = { quantidadeSalvando: this.celulasSalvando.size, quantidadeComErro: this.celulasComErro.size };
      this.ouvintesGravacao.forEach((ouvinte) => ouvinte());
    }
  }

  // #endregion

  // #region Seleção e edição

  obterSelecao = () => this.selecao;

  assinarSelecao = (ouvinte: Ouvinte) => {
    this.ouvintesSelecao.add(ouvinte);
    return () => {
      this.ouvintesSelecao.delete(ouvinte);
    };
  };

  /** Seleciona do canto `ancora` até a `celulaAtiva`. Para uma célula só, passe a mesma célula nos dois. */
  selecionarIntervalo = (ancora: ICelulaAtiva, celulaAtiva: ICelulaAtiva) => {
    const atual = this.selecao;
    const isMesmaSelecao = isMesmaCelula(atual.ancora, ancora) && isMesmaCelula(atual.celulaAtiva, celulaAtiva);
    if (isMesmaSelecao) return;

    this.alterarSelecao({ celulaAtiva, ancora, edicao: null });
  };

  iniciarEdicao = (edicao: IEdicao) => {
    if (!this.selecao.celulaAtiva) return;
    this.alterarSelecao({ ...this.selecao, edicao });
  };

  atualizarTextoEdicao = (texto: string) => {
    if (!this.selecao.edicao) return;
    this.alterarSelecao({ ...this.selecao, edicao: { ...this.selecao.edicao, texto } });
  };

  encerrarEdicao = () => {
    if (!this.selecao.edicao) return;
    this.alterarSelecao({ ...this.selecao, edicao: null });
  };

  private alterarSelecao(selecao: ISelecao) {
    this.selecao = selecao;
    this.ouvintesSelecao.forEach((ouvinte) => ouvinte());
  }

  // #endregion

  // #region Resumo de gravação

  obterResumoGravacao = () => this.resumoGravacao;

  assinarResumoGravacao = (ouvinte: Ouvinte) => {
    this.ouvintesGravacao.add(ouvinte);
    return () => {
      this.ouvintesGravacao.delete(ouvinte);
    };
  };

  /** Atualiza os conjuntos de "salvando" e "com erro". Retorna se algum deles mudou. */
  private atualizarResumoGravacao(chaveCelula: ChaveCelula, celula: ICelula) {
    const isSalvando = celula.statusGravacao === 'salvando';
    const isComErro = celula.statusGravacao === 'erro';

    const mudouSalvando = isSalvando !== this.celulasSalvando.has(chaveCelula);
    const mudouErro = isComErro !== this.celulasComErro.has(chaveCelula);
    if (!mudouSalvando && !mudouErro) return false;

    if (isSalvando) this.celulasSalvando.add(chaveCelula); else this.celulasSalvando.delete(chaveCelula);
    if (isComErro) this.celulasComErro.add(chaveCelula); else this.celulasComErro.delete(chaveCelula);
    return true;
  }

  // #endregion

  // #region Aviso

  /** Mensagem curta mostrada na barra de status (ex.: valores ignorados ao colar). */
  obterAviso = () => this.aviso;

  assinarAviso = (ouvinte: Ouvinte) => {
    this.ouvintesAviso.add(ouvinte);
    return () => {
      this.ouvintesAviso.delete(ouvinte);
    };
  };

  definirAviso = (aviso: string | null) => {
    if (this.aviso === aviso) return;

    this.aviso = aviso;
    this.ouvintesAviso.forEach((ouvinte) => ouvinte());
  };

  // #endregion
}

// #region Hooks de leitura

/** `null` quando não há célula para assinar (ex.: nada selecionado). */
export function useCelula(store: PlanilhaStore, chaveCelula: ChaveCelula | null) {
  const assinar = React.useCallback(
    (ouvinte: Ouvinte) => (chaveCelula === null ? () => {} : store.assinarCelula(chaveCelula, ouvinte)),
    [store, chaveCelula]
  );
  const obter = React.useCallback(() => (chaveCelula === null ? undefined : store.obterCelula(chaveCelula)), [store, chaveCelula]);
  return React.useSyncExternalStore(assinar, obter);
}

/** Re-renderiza quando qualquer valor muda (usado pela linha de totais). */
export function useVersaoValores(store: PlanilhaStore) {
  return React.useSyncExternalStore(store.assinarValores, store.obterVersaoValores);
}

export function useSelecao(store: PlanilhaStore) {
  return React.useSyncExternalStore(store.assinarSelecao, store.obterSelecao);
}

/**
 * Cria a store a partir das células informadas pela tela.
 * Uma lista nova (ex.: dados recarregados) cria uma store nova: seleção, erros e avisos começam do zero.
 */
export function usePlanilhaStore(celulasIniciais: readonly ICelulaInicial[]) {
  return React.useMemo(() => new PlanilhaStore(celulasIniciais), [celulasIniciais]);
}

export function useResumoGravacao(store: PlanilhaStore) {
  return React.useSyncExternalStore(store.assinarResumoGravacao, store.obterResumoGravacao);
}

export function useAviso(store: PlanilhaStore) {
  return React.useSyncExternalStore(store.assinarAviso, store.obterAviso);
}

// #endregion
