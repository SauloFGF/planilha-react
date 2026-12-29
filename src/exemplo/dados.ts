import { ICelulaInicial, IColuna, IGrupoColunas, ILinha } from '../planilha';

/** Dados inventados: horas de cada pessoa em cada projeto. */

const QUANTIDADE_PESSOAS = 300;
const QUANTIDADE_PROJETOS = 40;

const TURNOS = ['Turno A', 'Turno B'];
const SITUACOES = [
  { valor: 1, texto: 'A fazer' },
  { valor: 2, texto: 'Em curso' },
  { valor: 3, texto: 'Concluído' },
];

export const HORAS_MAXIMAS = 200;

const formatarHoras = (valor: number | null) => (valor === null ? '' : valor.toLocaleString('pt-BR'));
const formatarSituacao = (valor: number | null) => SITUACOES.find((situacao) => situacao.valor === valor)?.texto ?? '';

export const linhas: ILinha[] = Array.from({ length: QUANTIDADE_PESSOAS }, (_, indice) => ({
  id: `pessoa-${indice + 1}`,
  titulo: `Pessoa ${String(indice + 1).padStart(3, '0')}`,
  subtitulo: TURNOS[indice % TURNOS.length],
  isDestaque: indice % 10 === 4,
}));

export const grupos: IGrupoColunas[] = Array.from({ length: QUANTIDADE_PROJETOS }, (_, indice) => ({
  chave: `projeto-${indice + 1}`,
  descricao: `Projeto ${indice + 1}`,
}));

export type CampoHoras = 'planejado' | 'realizado' | 'situacao';

export interface IIdentificacaoColuna {
  projetoId: string;
  campo: CampoHoras;
}

/** De qual projeto e campo é cada coluna. Evita desmontar a chave da coluna na hora de enviar para a API. */
export const identificacaoColunas: ReadonlyMap<string, IIdentificacaoColuna> = new Map(
  grupos.flatMap(({ chave }) => (['planejado', 'realizado', 'situacao'] as const).map((campo) =>
    [`${chave}:${campo}`, { projetoId: chave, campo }] as const))
);

export const colunas: IColuna[] = grupos.flatMap(({ chave }): IColuna[] => [
  { chave: `${chave}:planejado`, grupoChave: chave, titulo: 'Planejado', largura: 80, formatarValor: formatarHoras, isTotalizada: true },
  {
    chave: `${chave}:realizado`, grupoChave: chave, titulo: 'Realizado', largura: 80, formatarValor: formatarHoras,
    isTotalizada: true, isVisivelComGrupoRecolhido: true, editor: { tipo: 'numero' },
  },
  {
    chave: `${chave}:situacao`, grupoChave: chave, titulo: 'Situação', largura: 90, formatarValor: formatarSituacao,
    alinhamento: 'center', editor: { tipo: 'opcoes', opcoes: SITUACOES },
  },
]);

export const celulas: ICelulaInicial[] = linhas.flatMap((linha, linhaIndice) =>
  grupos.flatMap(({ chave }, grupoIndice): ICelulaInicial[] => {
    // Nem toda pessoa participa de todo projeto: sem célula, a planilha mostra "—".
    const isParticipante = (linhaIndice + grupoIndice) % 7 !== 0;
    if (!isParticipante) return [];

    return [
      { linhaId: linha.id, colunaChave: `${chave}:planejado`, valor: 8 + ((linhaIndice * 3 + grupoIndice * 5) % 40) },
      { linhaId: linha.id, colunaChave: `${chave}:realizado`, valor: null, isEditavel: true },
      { linhaId: linha.id, colunaChave: `${chave}:situacao`, valor: 1, isEditavel: true },
    ];
  }));
