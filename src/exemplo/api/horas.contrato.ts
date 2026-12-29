/** Contrato com a API de horas. Veja `docs/api.md`. */

export interface IRegistroHoras {
  pessoaId: string;
  projetoId: string;
  /** Ausente: não mudou. `null`: o usuário apagou o valor. */
  horasRealizadas?: number | null;
  /** Ausente: não mudou. */
  situacao?: number;
}

export interface ISalvarHorasRequest {
  registros: IRegistroHoras[];
}

/**
 * O que a tela precisa da API. A tela não sabe se fala com a API real ou com a simulada.
 * Rejeita com `ErroApi` quando o lote não é salvo.
 */
export interface IHorasApi {
  salvarLote: (requisicao: ISalvarHorasRequest) => Promise<void>;
}
