import { IRegistroHoras, ISalvarHorasRequest } from './horas.contrato';
import { IAlteracaoCelula } from '../../planilha';
import { CampoHoras, IIdentificacaoColuna } from '../dados';

/** A parte do registro que cada coluna editável altera. */
const CONVERTER_POR_CAMPO: Partial<Record<CampoHoras, (alteracao: IAlteracaoCelula) => Partial<IRegistroHoras>>> = {
  realizado: ({ valorNovo }) => ({ horasRealizadas: valorNovo }),
  situacao: ({ valorNovo }) => (valorNovo === null ? {} : { situacao: valorNovo }),
};

/**
 * Converte células alteradas no corpo da API.
 * A planilha trabalha por célula e a API por registro: horas e situação da mesma pessoa e projeto viram um registro só.
 */
export function converterAlteracoesEmRequisicao(
  alteracoes: readonly IAlteracaoCelula[],
  identificacaoColunas: ReadonlyMap<string, IIdentificacaoColuna>
): ISalvarHorasRequest {
  const registros = new Map<string, IRegistroHoras>();

  for (const alteracao of alteracoes) {
    const identificacao = identificacaoColunas.get(alteracao.coluna.chave);
    const converter = identificacao && CONVERTER_POR_CAMPO[identificacao.campo];
    // Ignorar em silêncio marcaria a célula como salva sem ter sido enviada.
    if (!converter) throw new Error(`Coluna sem conversão para a API: ${alteracao.coluna.chave}`);

    const pessoaId = alteracao.linha.id;
    const { projetoId } = identificacao;
    const chave = JSON.stringify([pessoaId, projetoId]);
    registros.set(chave, { pessoaId, projetoId, ...registros.get(chave), ...converter(alteracao) });
  }

  return { registros: [...registros.values()] };
}
