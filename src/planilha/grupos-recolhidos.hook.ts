import React from 'react';
import { IColuna, IGrupoColunas, IGrupoExibido } from './tipos';

const NENHUM_GRUPO_RECOLHIDO: ReadonlySet<string> = new Set();

/**
 * Grupos que podem ser recolhidos: têm ao menos uma coluna que continua visível
 * (`isVisivelComGrupoRecolhido`) e ao menos uma para esconder.
 * Grupo com uma coluna só, ou sem nenhuma coluna marcada, não tem o que recolher.
 */
export function listarGruposRecolhiveis(colunas: IColuna[]): Set<string> {
  const gruposComColunaVisivel = new Set<string>();
  const gruposComColunaParaEsconder = new Set<string>();

  for (const coluna of colunas) {
    if (coluna.grupoChave === undefined) continue;

    if (coluna.isVisivelComGrupoRecolhido) gruposComColunaVisivel.add(coluna.grupoChave);
    else gruposComColunaParaEsconder.add(coluna.grupoChave);
  }

  return new Set([...gruposComColunaVisivel].filter((grupoChave) => gruposComColunaParaEsconder.has(grupoChave)));
}

/** Colunas que aparecem na tela: dos grupos recolhidos, só as marcadas com `isVisivelComGrupoRecolhido`. */
export function filtrarColunasVisiveis(colunas: IColuna[], gruposRecolhidos: ReadonlySet<string>): IColuna[] {
  if (gruposRecolhidos.size === 0) return colunas;
  return colunas.filter((coluna) => coluna.grupoChave === undefined
    || !gruposRecolhidos.has(coluna.grupoChave)
    || coluna.isVisivelComGrupoRecolhido);
}

/**
 * Recolher e expandir os grupos de colunas da planilha.
 *
 * Quando as colunas recebidas mudam (ex.: o usuário escolheu outro modo de colunas),
 * todos os grupos voltam abertos. Assim a troca de modo sempre aparece na tela.
 */
export function useGruposRecolhidos(colunas: IColuna[], grupos: IGrupoColunas[]) {
  // Os recolhidos são guardados junto das colunas em que foram escolhidos: colunas novas = nenhum recolhido.
  const [estado, setEstado] = React.useState(() => ({ colunasDeOrigem: colunas, recolhidos: NENHUM_GRUPO_RECOLHIDO }));
  const gruposRecolhidos = estado.colunasDeOrigem === colunas ? estado.recolhidos : NENHUM_GRUPO_RECOLHIDO;

  // Só recolhe grupo que a tela informou: coluna com `grupoChave` de um grupo que não veio não tem cabeçalho para clicar.
  const gruposRecolhiveis = React.useMemo(() => {
    const chavesGrupos = new Set(grupos.map((grupo) => grupo.chave));
    return new Set([...listarGruposRecolhiveis(colunas)].filter((grupoChave) => chavesGrupos.has(grupoChave)));
  }, [colunas, grupos]);
  const colunasVisiveis = React.useMemo(() => filtrarColunasVisiveis(colunas, gruposRecolhidos), [colunas, gruposRecolhidos]);

  const gruposExibidos = React.useMemo((): IGrupoExibido[] => {
    const quantidadeColunasPorGrupo = new Map<string, number>();
    colunasVisiveis.forEach((coluna) => {
      if (coluna.grupoChave === undefined) return;
      quantidadeColunasPorGrupo.set(coluna.grupoChave, (quantidadeColunasPorGrupo.get(coluna.grupoChave) ?? 0) + 1);
    });

    return grupos.map((grupo) => ({
      ...grupo,
      isRecolhido: gruposRecolhidos.has(grupo.chave),
      isRecolhivel: gruposRecolhiveis.has(grupo.chave),
      quantidadeColunas: quantidadeColunasPorGrupo.get(grupo.chave) ?? 0,
    }));
  }, [grupos, colunasVisiveis, gruposRecolhidos, gruposRecolhiveis]);

  const isTodosRecolhidos = gruposRecolhiveis.size > 0 && [...gruposRecolhiveis].every((grupoChave) => gruposRecolhidos.has(grupoChave));

  const alterarRecolhidos = (recolhidos: ReadonlySet<string>) => setEstado({ colunasDeOrigem: colunas, recolhidos });

  const alternarGrupo = (grupoChave: string) => {
    if (!gruposRecolhiveis.has(grupoChave)) return;

    const recolhidos = new Set(gruposRecolhidos);
    if (recolhidos.has(grupoChave)) recolhidos.delete(grupoChave);
    else recolhidos.add(grupoChave);
    alterarRecolhidos(recolhidos);
  };

  const alternarTodos = () => alterarRecolhidos(isTodosRecolhidos ? NENHUM_GRUPO_RECOLHIDO : new Set(gruposRecolhiveis));

  return {
    colunasVisiveis,
    gruposExibidos,
    isAlgumGrupoRecolhivel: gruposRecolhiveis.size > 0,
    isTodosRecolhidos,
    alternarGrupo,
    alternarTodos,
  };
}
