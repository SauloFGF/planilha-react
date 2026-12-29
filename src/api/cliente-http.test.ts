import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarClienteHttp, ErroApi } from './cliente-http';

const simularFetch = (resposta: () => Promise<Response>) => {
  const fetchSimulado = vi.fn<typeof fetch>(resposta);
  vi.stubGlobal('fetch', fetchSimulado);
  return fetchSimulado;
};

describe('cliente HTTP', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('monta a requisição e aceita resposta sem corpo', async () => {
    const fetchSimulado = simularFetch(async () => new Response(null, { status: 204 }));
    const cliente = criarClienteHttp({ urlBase: 'https://api.exemplo.com/', obterCabecalhos: () => ({ Authorization: 'Bearer teste' }) });

    await expect(cliente.enviar('PATCH', '/horas/lote', { registros: [] })).resolves.toBeUndefined();

    const [url, opcoes] = fetchSimulado.mock.calls[0];
    expect(url).toBe('https://api.exemplo.com/horas/lote');
    expect(opcoes).toMatchObject({
      method: 'PATCH', body: '{"registros":[]}', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer teste' },
    });
  });

  it.each([
    ['a mensagem da API', 422, '{"title":"Inválido","detail":"O máximo é 200 horas."}', 'O máximo é 200 horas.'],
    ['um texto pelo status quando o corpo não é JSON', 403, '<html>', 'Você não tem permissão para esta alteração.'],
    ['um texto genérico em erro interno', 500, '{"detail":"NullReferenceException"}', 'O servidor encontrou um erro. Tente novamente.'],
  ])('em falha, usa %s', async (_, status, corpo, mensagem) => {
    simularFetch(async () => new Response(corpo, { status }));

    const envio = criarClienteHttp({ urlBase: '' }).enviar('GET', '/horas');
    await expect(envio).rejects.toBeInstanceOf(ErroApi);
    await expect(envio).rejects.toMatchObject({ status, message: mensagem });
  });

  it.each([
    [new TypeError('Failed to fetch'), 'Não foi possível conectar ao servidor.'],
    [new DOMException('', 'TimeoutError'), 'O servidor demorou para responder.'],
  ])('traduz a falha de rede: %s', async (falha, mensagem) => {
    simularFetch(async () => { throw falha; });
    await expect(criarClienteHttp({ urlBase: '' }).enviar('GET', '/horas')).rejects.toThrow(mensagem);
  });
});
