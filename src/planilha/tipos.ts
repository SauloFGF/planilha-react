/**
 * Tipos da planilha genérica.
 *
 * A planilha não conhece regra de negócio.
 * Ela só sabe desenhar linhas × colunas, navegar pelo teclado e editar células.
 * Quem usa a planilha monta estas estruturas a partir dos próprios dados.
 */

/** Valor de uma célula. `null` representa célula vazia. */
export type ValorCelula = number | null;

export type StatusGravacao = 'salvando' | 'erro';

/**
 * Identificador de uma célula dentro da planilha.
 * É opaco: a tela recebe pronto (ex.: em `IAlteracaoCelula`) e devolve à store, sem montar nem desmontar.
 */
export type ChaveCelula = string & { readonly __chaveCelula: true };

/** Célula como a tela informa ao criar a store. Posição sem célula = a linha não tem item para a coluna ("—"). */
export interface ICelulaInicial {
  linhaId: string;
  colunaChave: string;
  valor: ValorCelula;
  /** Padrão: falso. Só vale se a coluna também tiver `editor`. */
  isEditavel?: boolean;
}

/** Valor novo de uma célula que já existe. `isEditavel` ausente mantém o atual. */
export interface IValorCelula {
  linhaId: string;
  colunaChave: string;
  valor: ValorCelula;
  isEditavel?: boolean;
}

/** Estado interno de uma célula na store. */
export interface ICelula {
  valor: ValorCelula;
  isEditavel: boolean;
  statusGravacao?: StatusGravacao;
  mensagemErro?: string;
}

export interface IOpcaoCelula {
  valor: number;
  texto: string;
}

/**
 * Como a célula da coluna é editada:
 * - `numero`: digitando um número inteiro (0 ou mais);
 * - `opcoes`: escolhendo uma das `opcoes` (a coluna nunca fica vazia).
 */
export type EditorColuna =
  | { tipo: 'numero' }
  | { tipo: 'opcoes'; opcoes: readonly IOpcaoCelula[] };

export type TipoEditor = EditorColuna['tipo'];

export interface IColuna {
  /** Identificador único da coluna em toda a planilha. */
  chave: string;
  /** Grupo ao qual a coluna pertence (primeira linha do cabeçalho). Sem grupos na planilha, fica vazio. */
  grupoChave?: string;
  /** Texto da segunda linha do cabeçalho. */
  titulo: string;
  largura: number;
  /** Quando ausente, a coluna é somente leitura. */
  editor?: EditorColuna;
  /** Texto mostrado na célula, nos totais e ao copiar. Padrão: o número sem formatação (vazio quando `null`). */
  formatarValor?: (valor: ValorCelula) => string;
  alinhamento?: 'left' | 'center' | 'right';
  /** Mostra a soma da coluna (todas as linhas) na linha de totais do cabeçalho. */
  isTotalizada?: boolean;
  /**
   * Continua aparecendo quando o grupo é recolhido (ex.: só a coluna editável).
   * Um grupo só pode ser recolhido quando tem colunas assim e colunas para esconder.
   */
  isVisivelComGrupoRecolhido?: boolean;
}

export interface IGrupoColunas {
  chave: string;
  /** Descrição exibida na barra de status e, por padrão, no cabeçalho do grupo. */
  descricao: string;
}

/** Grupo como está na tela, calculado pela planilha (recolhido ou não, quantas colunas aparecem). */
export interface IGrupoExibido extends IGrupoColunas {
  isRecolhido: boolean;
  /** Falso quando o grupo não tem o que esconder: o clique no cabeçalho não faz nada. */
  isRecolhivel: boolean;
  /** Quantas colunas do grupo aparecem agora. Com 1, o cabeçalho tem a largura de uma coluna só. */
  quantidadeColunas: number;
}

export interface ILinha {
  id: string;
  titulo: string;
  /** Informação curta exibida ao lado do título, em destaque menor (ex.: "Turno A"). */
  subtitulo?: string;
  /** Pinta a linha inteira com a cor de destaque (título e células). */
  isDestaque?: boolean;
}

/**
 * Célula selecionada. A coluna é guardada pela chave (e não pelo índice)
 * porque as colunas mudam quando um grupo é recolhido ou expandido.
 */
export interface ICelulaAtiva {
  linhaIndice: number;
  colunaChave: string;
  grupoChave?: string;
}

/**
 * Como a edição começou, igual ao Excel:
 * - `digitacao`: o usuário começou digitando sobre a célula; as setas confirmam e movem.
 * - `edicao`: o usuário entrou com F2 ou duplo clique; as setas movem o cursor do texto.
 */
export type OrigemEdicao = 'digitacao' | 'edicao';

export interface IEdicao {
  texto: string;
  origem: OrigemEdicao;
}

/**
 * Seleção atual, igual ao Excel:
 * - `celulaAtiva`: célula com a moldura, onde a digitação acontece;
 * - `ancora`: canto onde a seleção de intervalo começou (Shift+setas, Shift+clique ou arrastando o mouse).
 *   Quando só uma célula está selecionada, a âncora é a própria célula ativa.
 */
export interface ISelecao {
  celulaAtiva: ICelulaAtiva | null;
  ancora: ICelulaAtiva | null;
  edicao: IEdicao | null;
}

/** Retângulo selecionado, em índices de linha e coluna (inclusivos). */
export interface IIntervalo {
  linhaInicio: number;
  linhaFim: number;
  colunaInicio: number;
  colunaFim: number;
}

export interface IResumoGravacao {
  quantidadeSalvando: number;
  quantidadeComErro: number;
}

export interface IAlteracaoCelula {
  /** Use para marcar a gravação na store (`marcarSalvando`, `marcarSalvo`, `marcarErro`). */
  chaveCelula: ChaveCelula;
  linha: ILinha;
  coluna: IColuna;
  valorAnterior: ValorCelula;
  valorNovo: ValorCelula;
}
