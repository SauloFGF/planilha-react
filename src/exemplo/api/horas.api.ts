import { IHorasApi } from './horas.contrato';
import { criarHorasApiSimulada } from './horas.api-simulada';
import { criarClienteHttp, IClienteHttp } from '../../api/cliente-http';

export function criarHorasApi(cliente: IClienteHttp): IHorasApi {
  return {
    salvarLote: (requisicao) => cliente.enviar('PATCH', '/horas/lote', requisicao),
  };
}

const urlApi = import.meta.env.VITE_API_URL;

/** Com `VITE_API_URL`, usa a API real; sem ela, a simulada. Para autenticar, informe `obterCabecalhos` ao cliente. */
export const horasApi: IHorasApi = urlApi ? criarHorasApi(criarClienteHttp({ urlBase: urlApi })) : criarHorasApiSimulada();
