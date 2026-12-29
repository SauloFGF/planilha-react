/**
 * Cliente HTTP mínimo sobre o `fetch`. Não conhece nenhuma rota:
 * cuida do endereço base, do JSON, do tempo limite e de transformar qualquer falha em `ErroApi`.
 */

const TEMPO_LIMITE_PADRAO_MS = 15_000;

const MENSAGEM_SEM_CONEXAO = 'Não foi possível conectar ao servidor.';
const MENSAGEM_TEMPO_ESGOTADO = 'O servidor demorou para responder.';

const MENSAGEM_POR_STATUS: Record<number, string> = {
  401: 'Sua sessão expirou. Entre novamente.',
  403: 'Você não tem permissão para esta alteração.',
  404: 'Registro não encontrado.',
  409: 'O registro foi alterado por outra pessoa. Atualize a tela.',
};

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Falha de uma chamada. `message` pode ser mostrada ao usuário. */
export class ErroApi extends Error {
  /** Ausente quando não houve resposta (sem conexão ou tempo esgotado). */
  readonly status?: number;

  constructor(mensagem: string, status?: number) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
  }
}

export interface IConfiguracaoClienteHttp {
  urlBase: string;
  tempoLimiteMs?: number;
  /** Chamado a cada requisição, para o token estar sempre atual (ex.: `Authorization`). */
  obterCabecalhos?: () => Record<string, string> | Promise<Record<string, string>>;
}

export interface IClienteHttp {
  enviar: <TResposta = void>(metodo: MetodoHttp, caminho: string, corpo?: unknown) => Promise<TResposta>;
}

/** Usa a mensagem da API (`detail` ou `title` do Problem Details, RFC 9457); sem ela, um texto pelo status. */
async function lerMensagemErro(resposta: Response): Promise<string> {
  const mensagemPadrao = MENSAGEM_POR_STATUS[resposta.status] ?? `O servidor recusou a operação (${resposta.status}).`;

  // Em erro interno, o texto da API é técnico e não ajuda o usuário.
  if (resposta.status >= 500) return 'O servidor encontrou um erro. Tente novamente.';

  try {
    const problema = await resposta.json() as { detail?: unknown; title?: unknown } | null;
    const mensagem = problema?.detail ?? problema?.title;
    return typeof mensagem === 'string' && mensagem !== '' ? mensagem : mensagemPadrao;
  } catch {
    return mensagemPadrao;
  }
}

function converterFalhaDeRede(falha: unknown): ErroApi {
  if (falha instanceof ErroApi) return falha;

  const isTempoEsgotado = falha instanceof DOMException && falha.name === 'TimeoutError';
  return new ErroApi(isTempoEsgotado ? MENSAGEM_TEMPO_ESGOTADO : MENSAGEM_SEM_CONEXAO);
}

export function criarClienteHttp(configuracao: IConfiguracaoClienteHttp): IClienteHttp {
  const { tempoLimiteMs = TEMPO_LIMITE_PADRAO_MS, obterCabecalhos } = configuracao;
  const urlBase = configuracao.urlBase.replace(/\/+$/, '');

  return {
    enviar: async <TResposta>(metodo: MetodoHttp, caminho: string, corpo?: unknown) => {
      const cabecalhos = await obterCabecalhos?.();

      try {
        const resposta = await fetch(`${urlBase}${caminho}`, {
          method: metodo,
          headers: {
            Accept: 'application/json',
            ...(corpo !== undefined && { 'Content-Type': 'application/json' }),
            ...cabecalhos,
          },
          body: corpo === undefined ? undefined : JSON.stringify(corpo),
          signal: AbortSignal.timeout(tempoLimiteMs),
        });

        if (!resposta.ok) throw new ErroApi(await lerMensagemErro(resposta), resposta.status);

        const texto = await resposta.text();
        return (texto === '' ? undefined : JSON.parse(texto)) as TResposta;
      } catch (falha) {
        throw converterFalhaDeRede(falha);
      }
    },
  };
}
