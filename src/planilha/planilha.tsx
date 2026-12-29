import React from 'react';
import { useAcoesPlanilha } from './acoes-planilha.hook';
import { useAlturaDisponivel } from './altura-disponivel.hook';
import BarraStatus from './barra-status';
import CabecalhoPlanilha from './cabecalho';
import CelulaPlanilha from './celula';
import CelulaAtiva from './celula-ativa';
import { useFaixasVisiveis } from './faixas-visiveis.hook';
import { calcularAlturaCabecalho, calcularInicioColunas, calcularLimitesGrupos, IDimensoesPlanilha, montarDimensoes } from './geometria';
import { useGruposRecolhidos } from './grupos-recolhidos.hook';
import IntervaloSelecionado from './intervalo-selecionado';
import * as jss from './jss';
import { criarChaveCelula, PlanilhaStore } from './planilha.store';
import { encontrarAtalho, isCaractereDigitavel, ModoTeclado } from './teclado';
import { IAlteracaoCelula, IColuna, IGrupoColunas, IGrupoExibido, ILinha } from './tipos';
import TitulosLinhas from './titulos-linhas';

/** Altura da planilha: um valor fixo em pixels (ex.: dentro de um modal) ou ocupar a tela até o fim da janela. */
export type AlturaPlanilha = number | 'preencher-tela';

const TEXTO_PLANILHA_VAZIA = 'Nenhum registro para exibir.';

export interface IPlanilhaProps {
  // #region Conteúdo

  store: PlanilhaStore;
  linhas: ILinha[];
  /** Todas as colunas. A planilha esconde sozinha as dos grupos recolhidos (veja `isVisivelComGrupoRecolhido`). */
  colunas: IColuna[];
  /** Sem grupos, o cabeçalho não tem a linha de grupos e nada pode ser recolhido. */
  grupos?: IGrupoColunas[];

  // #endregion

  // #region Visual

  /** Texto do canto superior esquerdo, acima dos títulos das linhas. */
  tituloColunaLinhas?: string;
  /** Só os tamanhos que mudam; os demais vêm de `DIMENSOES_PADRAO`. */
  dimensoes?: Partial<IDimensoesPlanilha>;
  /** Padrão: `'preencher-tela'`. */
  altura?: AlturaPlanilha;
  /** Linha de totais no cabeçalho, com a soma das colunas `isTotalizada`. */
  isLinhaTotaisVisivel?: boolean;
  /** Mostra no rodapé se as alterações foram salvas (para telas que gravam a cada alteração). */
  isSituacaoGravacaoVisivel?: boolean;
  /** Conteúdo do cabeçalho de cada grupo. Padrão: `grupo.descricao`. */
  renderizarCabecalhoGrupo?: (grupo: IGrupoExibido) => React.ReactNode;

  // #endregion

  // #region Comportamento

  /** Nenhuma célula pode ser editada. Selecionar, navegar, copiar e somar continuam funcionando. */
  isSomenteLeitura?: boolean;
  /** Mostra acima da planilha o botão "Recolher todos / Expandir todos". */
  isRecolherTodosVisivel?: boolean;
  /**
   * Setas, Enter, Tab, Home/End e PageUp/PageDown pulam as células que não podem ser editadas.
   * Shift+setas, Ctrl+A e o mouse continuam alcançando qualquer célula (para ler, copiar e somar).
   */
  isNavegarSomenteEditaveis?: boolean;

  // #endregion

  // #region Eventos

  /**
   * Chamado depois que o usuário altera valores: uma célula (digitação)
   * ou várias de uma vez (colar, preencher para baixo, limpar intervalo).
   */
  onAlterarCelulas: (alteracoes: IAlteracaoCelula[]) => void;

  // #endregion
}

/** Referência fixa: um `[]` novo a cada render recalcularia os grupos à toa. */
const SEM_GRUPOS: IGrupoColunas[] = [];

interface IPosicaoClique {
  linhaIndice: number;
  /** `null` quando o clique foi no título da linha. */
  colunaIndice: number | null;
}

/** Lê os índices gravados na célula (ou no título da linha) que recebeu o clique. */
function obterPosicaoDoClique(evento: React.MouseEvent): IPosicaoClique | null {
  const elemento = (evento.target as HTMLElement).closest<HTMLElement>('[data-linha-indice]');
  if (!elemento) return null;

  return {
    linhaIndice: Number(elemento.dataset.linhaIndice),
    colunaIndice: elemento.dataset.colunaIndice !== undefined ? Number(elemento.dataset.colunaIndice) : null,
  };
}

/**
 * Planilha editável no estilo do Excel, para grandes volumes de dados.
 *
 * - Virtualizada: só desenha as células que aparecem na tela.
 * - Cabeçalho e coluna de títulos congelados.
 * - Grupos de colunas recolhíveis pelo clique no cabeçalho (e, opcionalmente, todos de uma vez).
 * - Teclado conforme o mapa de teclas em `teclado.ts`.
 * - Seleção de intervalo (Shift+setas, Shift+clique ou arrastando), copiar e colar no formato do Excel.
 * - Um único editor flutuante sobre a célula ativa.
 *
 * Esta parte não conhece regra de negócio: tudo chega pronto em `linhas`, `colunas`, `grupos` e na `store`.
 */
const Planilha: React.FC<IPlanilhaProps> = React.memo(({
  store, linhas, colunas: todasAsColunas, grupos: todosOsGrupos = SEM_GRUPOS, tituloColunaLinhas = '', dimensoes: dimensoesInformadas,
  altura: alturaInformada = 'preencher-tela', isLinhaTotaisVisivel = false, isSituacaoGravacaoVisivel = false, renderizarCabecalhoGrupo,
  isSomenteLeitura = false, isRecolherTodosVisivel = false, isNavegarSomenteEditaveis = false, onAlterarCelulas,
}) => {
  const recolhimento = useGruposRecolhidos(todasAsColunas, todosOsGrupos);
  const colunas = recolhimento.colunasVisiveis;
  const grupos = recolhimento.gruposExibidos;

  const containerRef = React.useRef<HTMLDivElement>(null);
  const areaRolagemRef = React.useRef<HTMLDivElement>(null);
  /** Verdadeiro enquanto o botão do mouse está pressionado sobre a planilha (seleção arrastando). */
  const isArrastandoRef = React.useRef(false);
  const alturaDisponivel = useAlturaDisponivel(containerRef, alturaInformada === 'preencher-tela');
  const altura = alturaInformada === 'preencher-tela' ? alturaDisponivel : alturaInformada;

  const isComGrupos = todosOsGrupos.length > 0;
  const dimensoes = React.useMemo(
    () => montarDimensoes({ dimensoes: dimensoesInformadas, isComGrupos, isLinhaTotaisVisivel }),
    [dimensoesInformadas, isComGrupos, isLinhaTotaisVisivel]
  );

  const inicioColunas = React.useMemo(() => calcularInicioColunas(colunas), [colunas]);
  const limitesPorGrupo = React.useMemo(() => calcularLimitesGrupos(colunas, inicioColunas), [colunas, inicioColunas]);
  const faixas = useFaixasVisiveis({ areaRolagemRef, quantidadeLinhas: linhas.length, inicioColunas, dimensoes });
  const acoes = useAcoesPlanilha({
    store, linhas, colunas, inicioColunas, dimensoes, areaRolagemRef, isNavegarSomenteEditaveis, isSomenteLeitura, onAlterarCelulas,
  });
  const isPlanilhaVazia = linhas.length === 0 || colunas.length === 0;

  const alturaCabecalho = calcularAlturaCabecalho(dimensoes);
  const larguraTotal = dimensoes.larguraTituloLinha + inicioColunas[inicioColunas.length - 1];
  const alturaTotal = alturaCabecalho + linhas.length * dimensoes.alturaLinha;

  // Termina a seleção arrastando mesmo se o botão for solto fora da planilha.
  React.useEffect(() => {
    const encerrarArraste = () => {
      isArrastandoRef.current = false;
    };
    window.addEventListener('mouseup', encerrarArraste);
    return () => window.removeEventListener('mouseup', encerrarArraste);
  }, []);

  const handleKeyDown = (evento: React.KeyboardEvent) => {
    store.definirAviso(null);
    const { edicao } = store.obterSelecao();
    const modo: ModoTeclado = edicao ? edicao.origem : 'navegacao';

    const atalho = encontrarAtalho(evento, modo);
    if (atalho) {
      evento.preventDefault();
      atalho.executar(acoes);
      return;
    }

    // Em edição, as demais teclas vão para o campo de texto normalmente.
    if (modo === 'navegacao' && isCaractereDigitavel(evento)) {
      evento.preventDefault();
      acoes.digitarCaractere(evento.key);
    }
  };

  /** Clique no título da linha seleciona a linha (mantendo a coluna); clique na célula seleciona a célula. */
  const selecionarPosicao = (posicao: IPosicaoClique, isEstendendoSelecao: boolean) => {
    const isTituloDaLinha = posicao.colunaIndice === null;
    if (isTituloDaLinha) acoes.selecionarLinha(posicao.linhaIndice, isEstendendoSelecao);
    else acoes.selecionarCelula(posicao.linhaIndice, posicao.colunaIndice!, isEstendendoSelecao);
  };

  const handleMouseDown = (evento: React.MouseEvent) => {
    const isBotaoEsquerdo = evento.button === 0;
    const posicao = obterPosicaoDoClique(evento);
    if (!isBotaoEsquerdo || !posicao) return;

    // Mantém o foco na planilha (o clique não deve ir para o editor nem para fora).
    evento.preventDefault();
    store.definirAviso(null);
    acoes.confirmarEdicao();

    // Shift+clique estende a seleção a partir da âncora atual, como no Excel.
    selecionarPosicao(posicao, evento.shiftKey);
    isArrastandoRef.current = true;
    acoes.focarPlanilha();
  };

  const handleMouseMove = (evento: React.MouseEvent) => {
    const isBotaoEsquerdoPressionado = (evento.buttons & 1) === 1;
    if (!isArrastandoRef.current || !isBotaoEsquerdoPressionado) return;

    const posicao = obterPosicaoDoClique(evento);
    if (posicao) selecionarPosicao(posicao, true);
  };

  // Copiar e colar usam os eventos nativos do navegador. Durante a edição, ficam com o campo de texto.
  const handleCopy = (evento: React.ClipboardEvent) => {
    if (store.obterSelecao().edicao) return;

    const texto = acoes.copiarSelecao();
    if (texto === null) return;

    evento.preventDefault();
    evento.clipboardData.setData('text/plain', texto);
  };

  const handlePaste = (evento: React.ClipboardEvent) => {
    if (store.obterSelecao().edicao) return;

    evento.preventDefault();
    acoes.colar(evento.clipboardData.getData('text/plain'));
  };

  const handleDoubleClick = (evento: React.MouseEvent) => {
    const posicao = obterPosicaoDoClique(evento);
    const isCliqueEmCelula = posicao !== null && posicao.colunaIndice !== null;
    if (isCliqueEmCelula) acoes.editarCelula();
  };

  const celulasVisiveis: React.ReactNode[] = [];
  for (let linhaIndice = faixas.linhas.primeiro; linhaIndice <= faixas.linhas.ultimo; linhaIndice++) {
    const linha = linhas[linhaIndice];

    for (let colunaIndice = faixas.colunas.primeiro; colunaIndice <= faixas.colunas.ultimo; colunaIndice++) {
      const coluna = colunas[colunaIndice];
      const chaveCelula = criarChaveCelula(linha.id, coluna.chave);

      celulasVisiveis.push(<CelulaPlanilha
        key={chaveCelula}
        store={store}
        chaveCelula={chaveCelula}
        coluna={coluna}
        linhaIndice={linhaIndice}
        colunaIndice={colunaIndice}
        topo={alturaCabecalho + linhaIndice * dimensoes.alturaLinha}
        esquerda={dimensoes.larguraTituloLinha + inicioColunas[colunaIndice]}
        altura={dimensoes.alturaLinha}
        isSomenteLeitura={isSomenteLeitura}
        isLinhaDestaque={!!linha.isDestaque}
      />);
    }
  }

  return (<jss.PlanilhaContainerJss ref={containerRef} style={{ height: altura }}>
    {isRecolherTodosVisivel && (<jss.BarraAcoesJss>
      <jss.BotaoJss type='button' disabled={!recolhimento.isAlgumGrupoRecolhivel}
        title={recolhimento.isAlgumGrupoRecolhivel ? undefined : 'Nenhum grupo tem colunas para recolher'}
        onClick={recolhimento.alternarTodos}>
        {recolhimento.isTodosRecolhidos ? 'Expandir todos' : 'Recolher todos'}
      </jss.BotaoJss>
    </jss.BarraAcoesJss>)}
    <jss.AreaRolagemJss
      ref={areaRolagemRef}
      tabIndex={0}
      role='grid'
      aria-rowcount={linhas.length}
      aria-colcount={colunas.length}
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onDoubleClick={handleDoubleClick}
      onCopy={handleCopy}
      onPaste={handlePaste}
    >
      <jss.ConteudoJss style={{ width: larguraTotal, height: alturaTotal }}>
        <CabecalhoPlanilha
          store={store}
          linhas={linhas}
          colunas={colunas}
          grupos={grupos}
          limitesPorGrupo={limitesPorGrupo}
          inicioColunas={inicioColunas}
          colunasVisiveis={faixas.colunas}
          dimensoes={dimensoes}
          tituloColunaLinhas={tituloColunaLinhas}
          renderizarCabecalhoGrupo={renderizarCabecalhoGrupo}
          onAlternarGrupo={recolhimento.alternarGrupo}
        />
        <TitulosLinhas store={store} linhas={linhas} linhasVisiveis={faixas.linhas} dimensoes={dimensoes} />
        {celulasVisiveis}
        {isPlanilhaVazia && (<jss.MensagemPlanilhaVaziaJss style={{ top: alturaCabecalho, left: dimensoes.larguraTituloLinha }}>
          {TEXTO_PLANILHA_VAZIA}
        </jss.MensagemPlanilhaVaziaJss>)}
        <IntervaloSelecionado store={store} colunas={colunas} inicioColunas={inicioColunas} dimensoes={dimensoes} />
        <CelulaAtiva store={store} colunas={colunas} inicioColunas={inicioColunas} dimensoes={dimensoes} acoes={acoes} />
      </jss.ConteudoJss>
    </jss.AreaRolagemJss>
    <BarraStatus store={store} linhas={linhas} colunas={colunas} grupos={grupos} isSituacaoGravacaoVisivel={isSituacaoGravacaoVisivel} />
  </jss.PlanilhaContainerJss>);
});

export default Planilha;
