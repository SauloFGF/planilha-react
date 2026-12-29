import React from 'react';
import { PlanilhaStore } from './planilha.store';
import { ChaveCelula, IAlteracaoCelula } from './tipos';

/** Resposta de `enviarLote`: o servidor valida o lote inteiro, então ou tudo foi salvo ou nada foi. */
export type ResultadoEnvioLote = { isSucesso: true } | { isSucesso: false; mensagemErro: string };

/** Usada quando `enviarLote` falha sem dizer o motivo (ex.: sem conexão). */
const MENSAGEM_ERRO_INESPERADO = 'Não foi possível salvar. A célula será enviada de novo na próxima alteração ou ao clicar em Reenviar.';
/** Tempo padrão para juntar as alterações feitas em sequência (digitação rápida) no mesmo envio. */
const TEMPO_PARA_AGRUPAR_MS = 300;

/** Alterações pela chave da célula. Guarda só a mais recente de cada célula. */
type FilaGravacoes = Map<ChaveCelula, IAlteracaoCelula>;

/**
 * Grava no servidor, em lotes, as células alteradas na planilha. Não conhece a API:
 * quem usa informa `enviarLote`, que monta o corpo, chama o servidor e diz se deu certo.
 *
 * - Junta as alterações feitas em sequência e envia tudo de uma vez (colar 500 células gera 1 envio, e não 500).
 * - Envia um lote de cada vez. O que for alterado durante um envio vai no lote seguinte,
 *   sempre com o valor mais recente de cada célula. Assim uma resposta antiga nunca sobrescreve um valor novo.
 * - Mostra na célula se está salvando ou se deu erro (`marcarSalvando`, `marcarSalvo`, `marcarErro` da store).
 * - Enquanto houver célula salvando, avisa o usuário se ele tentar fechar ou recarregar a página.
 *
 * Células com erro não se perdem: ficam guardadas e são enviadas de novo
 * - junto da próxima alteração do usuário (em qualquer célula);
 * - ou quando a tela pedir, com `reenviarCelulasComErro` (ex.: botão Reenviar).
 *
 * O reenvio vai sempre em um lote separado das alterações novas. Como o servidor recusa o lote inteiro,
 * uma célula que nunca é aceita, misturada às novas, impediria de salvar tudo o que fosse digitado depois.
 *
 * Store nova (ex.: dados recarregados): os erros guardados são descartados, porque reenviar um valor antigo
 * alteraria o servidor sem o usuário ver. Resposta de um envio feito com a store antiga não mexe na nova.
 */
export function useGravacaoEmLote(params: {
  store: PlanilhaStore;
  /** Envia as alterações (já com o valor mais recente de cada célula). Não precisa marcar nada na store. */
  enviarLote: (alteracoes: IAlteracaoCelula[]) => Promise<ResultadoEnvioLote>;
  tempoParaAgruparMs?: number;
}) {
  const { store, enviarLote, tempoParaAgruparMs = TEMPO_PARA_AGRUPAR_MS } = params;

  // Sempre a versão mais recente, sem recriar as funções abaixo a cada render da tela.
  const enviarLoteRef = React.useRef(enviarLote);
  enviarLoteRef.current = enviarLote;
  const storeAtualRef = React.useRef(store);
  storeAtualRef.current = store;

  /** Alterações novas do usuário, ainda não enviadas. */
  const alteracoesPendentes = React.useRef<FilaGravacoes>(new Map());
  /** Células com erro que já entraram na fila para serem enviadas de novo. */
  const reenviosPendentes = React.useRef<FilaGravacoes>(new Map());
  /** Células cujo último envio deu erro (com a alteração que não foi salva). */
  const gravacoesComErro = React.useRef<FilaGravacoes>(new Map());

  const isEnviando = React.useRef(false);
  /** Envio em andamento, para quem precisa esperar ele terminar (ex.: antes de sair da tela). */
  const envioEmAndamento = React.useRef<Promise<void>>(Promise.resolve());
  const temporizadorEnvio = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAguardandoEnvio = React.useCallback((chaveCelula: ChaveCelula) =>
    alteracoesPendentes.current.has(chaveCelula) || reenviosPendentes.current.has(chaveCelula), []);

  React.useEffect(() => {
    gravacoesComErro.current.clear();
    reenviosPendentes.current.clear();
  }, [store]);

  // Consulta a store só na hora de fechar: não precisa re-renderizar a tela a cada mudança da gravação.
  React.useEffect(() => {
    const avisarSeEstiverSalvando = (evento: BeforeUnloadEvent) => {
      if (store.obterResumoGravacao().quantidadeSalvando > 0) evento.preventDefault();
    };
    window.addEventListener('beforeunload', avisarSeEstiverSalvando);
    return () => window.removeEventListener('beforeunload', avisarSeEstiverSalvando);
  }, [store]);

  /** Envia um lote e marca cada célula como salva ou com erro. */
  const enviarUmLote = React.useCallback(async (lote: FilaGravacoes) => {
    const storeDoLote = storeAtualRef.current;

    let resultado: ResultadoEnvioLote;
    try {
      resultado = await enviarLoteRef.current([...lote.values()]);
    } catch {
      resultado = { isSucesso: false, mensagemErro: MENSAGEM_ERRO_INESPERADO };
    }

    // A tela trocou de store durante o envio: só atualiza a antiga (que já não aparece) e não guarda erro na nova.
    if (storeDoLote !== storeAtualRef.current) {
      const chavesDoLote = [...lote.keys()];
      if (resultado.isSucesso) storeDoLote.marcarSalvo(chavesDoLote);
      else storeDoLote.marcarErro(chavesDoLote, resultado.mensagemErro);
      return;
    }

    const chavesConcluidas: ChaveCelula[] = [];
    lote.forEach((alteracao, chaveCelula) => {
      // Alterada de novo durante o envio: continua "salvando" e segue no próximo lote.
      if (isAguardandoEnvio(chaveCelula)) return;

      chavesConcluidas.push(chaveCelula);
      if (resultado.isSucesso) gravacoesComErro.current.delete(chaveCelula);
      else gravacoesComErro.current.set(chaveCelula, alteracao);
    });

    if (resultado.isSucesso) storeDoLote.marcarSalvo(chavesConcluidas);
    else storeDoLote.marcarErro(chavesConcluidas, resultado.mensagemErro);
  }, [isAguardandoEnvio]);

  /** Esvazia as filas, um lote por vez: primeiro as alterações novas, depois os reenvios. */
  const enviarFilas = React.useCallback(() => {
    temporizadorEnvio.current = null;
    // Já existe um envio rodando: ele mesmo pega o que entrou nas filas.
    if (isEnviando.current) return envioEmAndamento.current;

    isEnviando.current = true;
    envioEmAndamento.current = (async () => {
      try {
        while (alteracoesPendentes.current.size > 0 || reenviosPendentes.current.size > 0) {
          const fila = alteracoesPendentes.current.size > 0 ? alteracoesPendentes.current : reenviosPendentes.current;
          const lote = new Map(fila);
          fila.clear();
          await enviarUmLote(lote);
        }
      } finally {
        isEnviando.current = false;
      }
    })();

    return envioEmAndamento.current;
  }, [enviarUmLote]);

  /** Coloca na fila de reenvio todas as células com erro que não foram alteradas de novo. */
  const colocarErrosNaFilaDeReenvio = React.useCallback(() => {
    const chavesReenviadas: ChaveCelula[] = [];

    gravacoesComErro.current.forEach((alteracao, chaveCelula) => {
      if (isAguardandoEnvio(chaveCelula)) return;

      reenviosPendentes.current.set(chaveCelula, alteracao);
      chavesReenviadas.push(chaveCelula);
    });

    store.marcarSalvando(chavesReenviadas);
  }, [isAguardandoEnvio, store]);

  /** Recebe as alterações da planilha (`onAlterarCelulas`) e agenda o envio, com o reenvio das células com erro. */
  const gravarAlteracoes = React.useCallback((alteracoes: IAlteracaoCelula[]) => {
    alteracoes.forEach((alteracao) => {
      // O valor novo substitui o que estava com erro ou esperando reenvio.
      gravacoesComErro.current.delete(alteracao.chaveCelula);
      reenviosPendentes.current.delete(alteracao.chaveCelula);
      alteracoesPendentes.current.set(alteracao.chaveCelula, alteracao);
    });

    store.marcarSalvando(alteracoes.map((alteracao) => alteracao.chaveCelula));
    colocarErrosNaFilaDeReenvio();

    const isEnvioAgendado = temporizadorEnvio.current !== null;
    if (!isEnvioAgendado) temporizadorEnvio.current = setTimeout(enviarFilas, tempoParaAgruparMs);
  }, [colocarErrosNaFilaDeReenvio, enviarFilas, store, tempoParaAgruparMs]);

  /**
   * Envia agora as células com erro (e o que estiver esperando na fila) e espera terminar.
   * Retorna `true` quando não sobrou nenhuma célula com erro.
   */
  const reenviarCelulasComErro = React.useCallback(async () => {
    colocarErrosNaFilaDeReenvio();

    if (temporizadorEnvio.current !== null) clearTimeout(temporizadorEnvio.current);
    await enviarFilas();

    return gravacoesComErro.current.size === 0;
  }, [colocarErrosNaFilaDeReenvio, enviarFilas]);

  return { gravarAlteracoes, reenviarCelulasComErro };
}
