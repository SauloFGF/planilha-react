import { IHorasApi } from './horas.contrato';
import { ErroApi } from '../../api/cliente-http';
import { HORAS_MAXIMAS } from '../dados';

const DEMORA_PADRAO_MS = 600;

/** Responde como a API real: demora um pouco e recusa o lote inteiro quando há horas acima do limite. */
export function criarHorasApiSimulada(demoraMs = DEMORA_PADRAO_MS): IHorasApi {
  return {
    salvarLote: async ({ registros }) => {
      await new Promise((resolve) => setTimeout(resolve, demoraMs));

      const isAcimaDoLimite = registros.some(({ horasRealizadas }) => (horasRealizadas ?? 0) > HORAS_MAXIMAS);
      if (isAcimaDoLimite) throw new ErroApi(`O máximo é ${HORAS_MAXIMAS} horas.`, 422);
    },
  };
}
