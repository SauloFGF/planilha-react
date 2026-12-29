import styled from '@emotion/styled';

/** Cor usada pura ou com transparência. */
function criarCor(hex: string) {
  const [vermelho, verde, azul] = [1, 3, 5].map((inicio) => parseInt(hex.slice(inicio, inicio + 2), 16));
  return { hex, toRgba: (opacidade: number) => `rgba(${vermelho}, ${verde}, ${azul}, ${opacidade})` };
}

// Para mudar o tema da planilha, basta trocar as cores daqui.
const corDestaque = criarCor('#2563eb');
const corErro = criarCor('#dc2626');
const corSucesso = criarCor('#15803d');

const corBorda = '#dcdfe4';
const corFundoCabecalho = '#f7f7f7';
const corTextoSecundario = '#64748b';

/** Célula que não pode ser editada: cinza forte, para contrastar com as células brancas editáveis. */
const corFundoSomenteLeitura = '#e2e5ea';
const corTextoSomenteLeitura = '#334155';
const corBordaSomenteLeitura = '#cbd0d8';

/** Linha em destaque (`ILinha.isDestaque`). As células editáveis ficam mais claras, para continuar fácil de ver onde digitar. */
const corFundoLinhaDestaque = '#fdebc8';
const corFundoEditavelLinhaDestaque = '#fffaf0';

// Camadas: o que fica congelado precisa ficar por cima das células que passam por baixo.
const CAMADA_CELULAS = 1;
const CAMADA_DESTAQUE = 2;
const CAMADA_EDITOR = 3;
const CAMADA_TITULOS_LINHAS = 4;
const CAMADA_CABECALHO = 5;
const CAMADA_CANTO = 6;

export const PlanilhaContainerJss = styled.div({
  display: 'flex',
  flexDirection: 'column',
  border: `1px solid ${corBorda}`,
  borderRadius: 8,
  overflow: 'hidden',
  background: '#fff',
});

/** Barra acima da planilha com as ações opcionais (ex.: recolher todos). */
export const BarraAcoesJss = styled.div({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  padding: 6,
  background: corFundoCabecalho,
  borderBottom: `1px solid ${corBorda}`,
});

export const BotaoJss = styled.button({
  padding: '4px 10px',
  font: 'inherit',
  fontSize: '0.8rem',
  color: corDestaque.hex,
  background: '#fff',
  border: `1px solid ${corDestaque.hex}`,
  borderRadius: 6,
  cursor: 'pointer',

  '&:disabled': {
    opacity: 0.5,
    cursor: 'default',
  },
});

/** Área que rola. Recebe o foco para capturar o teclado quando nenhuma célula está em edição. */
export const AreaRolagemJss = styled.div({
  position: 'relative',
  overflow: 'auto',
  flex: 1,
  outline: 'none',
  fontSize: '0.8rem',
  userSelect: 'none',
});

/** Ocupa o tamanho total da planilha, para a barra de rolagem ter o tamanho certo. */
export const ConteudoJss = styled.div({
  position: 'relative',
});

/** Texto mostrado na área de dados quando não há linhas ou colunas. */
export const MensagemPlanilhaVaziaJss = styled.div({
  position: 'absolute',
  padding: 12,
  color: corTextoSecundario,
  whiteSpace: 'nowrap',
});

// #region Cabeçalho (congelado no topo)

export const CabecalhoJss = styled.div({
  position: 'sticky',
  top: 0,
  zIndex: CAMADA_CABECALHO,
  background: corFundoCabecalho,
});

export const CantoJss = styled.div({
  position: 'sticky',
  left: 0,
  zIndex: CAMADA_CANTO,
  display: 'flex',
  alignItems: 'flex-end',
  padding: '0 8px 6px',
  boxSizing: 'border-box',
  background: corFundoCabecalho,
  borderRight: `1px solid ${corBorda}`,
  borderBottom: `1px solid ${corBorda}`,
  fontWeight: 600,
});

/** `div` e não `button`: um botão roubaria o foco da planilha e o teclado pararia de funcionar. */
export const CabecalhoGrupoJss = styled.div<{ isClicavel: boolean }>(({ isClicavel }) => ({
  position: 'absolute',
  top: 0,
  boxSizing: 'border-box',
  padding: '4px 6px',
  overflow: 'hidden',
  background: corFundoCabecalho,
  borderRight: `1px solid ${corBorda}`,
  borderBottom: `1px solid ${corBorda}`,
  cursor: isClicavel ? 'pointer' : 'default',

  '&:hover': {
    background: isClicavel ? '#eceef1' : corFundoCabecalho,
  },
}));

export const TituloColunaJss = styled.div<{ isColunaSelecionada: boolean }>(({ isColunaSelecionada }) => ({
  position: 'absolute',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 600,
  color: isColunaSelecionada ? corDestaque.hex : corTextoSecundario,
  background: isColunaSelecionada ? corDestaque.toRgba(0.12) : corFundoCabecalho,
  borderRight: `1px solid ${corBorda}`,
  borderBottom: `1px solid ${corBorda}`,
}));

/** Canto da linha de totais, abaixo do canto do cabeçalho. */
export const CantoTotaisJss = styled.div({
  position: 'sticky',
  left: 0,
  zIndex: CAMADA_CANTO,
  display: 'flex',
  alignItems: 'center',
  padding: '0 8px',
  boxSizing: 'border-box',
  background: corFundoCabecalho,
  borderRight: `1px solid ${corBorda}`,
  borderBottom: `2px solid ${corBorda}`,
  fontWeight: 600,
});

export const TotalColunaJss = styled.div({
  position: 'absolute',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  padding: '0 6px',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  fontWeight: 600,
  background: corFundoCabecalho,
  borderRight: `1px solid ${corBorda}`,
  borderBottom: `2px solid ${corBorda}`,
});

// #endregion

// #region Coluna de títulos das linhas (congelada à esquerda)

function obterFundoTituloLinha(isLinhaSelecionada: boolean, isDestaque: boolean) {
  if (isLinhaSelecionada) return corDestaque.toRgba(0.12);
  return isDestaque ? corFundoLinhaDestaque : corFundoCabecalho;
}

export const ColunaTitulosLinhasJss = styled.div({
  position: 'sticky',
  left: 0,
  zIndex: CAMADA_TITULOS_LINHAS,
  background: corFundoCabecalho,
});

export const TituloLinhaJss = styled.div<{ isLinhaSelecionada: boolean; isDestaque: boolean }>(({ isLinhaSelecionada, isDestaque }) => ({
  position: 'absolute',
  left: 0,
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '0 8px',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  fontWeight: 600,
  color: isLinhaSelecionada ? corDestaque.hex : 'inherit',
  background: obterFundoTituloLinha(isLinhaSelecionada, isDestaque),
  borderRight: `1px solid ${corBorda}`,
  borderBottom: `1px solid ${corBorda}`,
}));

/** Título da linha: encolhe com reticências para o subtítulo continuar visível. */
export const TextoTituloLinhaJss = styled.span({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

export const SubtituloLinhaJss = styled.span({
  flexShrink: 0,
  fontSize: '0.85em',
  fontWeight: 400,
  color: corTextoSecundario,
});

// #endregion

// #region Células

function obterFundoCelula(isEditavel: boolean, isLinhaDestaque: boolean) {
  if (isLinhaDestaque) return isEditavel ? corFundoEditavelLinhaDestaque : corFundoLinhaDestaque;
  return isEditavel ? '#fff' : corFundoSomenteLeitura;
}

export const CelulaJss = styled.div<{
  isEditavel: boolean; alinhamento: 'left' | 'center' | 'right'; isComErro: boolean; isSalvando: boolean; isLinhaDestaque: boolean;
}>(
  ({ isEditavel, alinhamento, isComErro, isSalvando, isLinhaDestaque }) => ({
    position: 'absolute',
    zIndex: CAMADA_CELULAS,
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: alinhamento === 'left' ? 'flex-start' : alinhamento === 'right' ? 'flex-end' : 'center',
    padding: '0 6px',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    color: isEditavel ? 'inherit' : corTextoSomenteLeitura,
    fontStyle: isSalvando ? 'italic' : 'normal',
    background: obterFundoCelula(isEditavel, isLinhaDestaque),
    borderRight: `1px solid ${isEditavel ? corBorda : corBordaSomenteLeitura}`,
    borderBottom: `1px solid ${isEditavel ? corBorda : corBordaSomenteLeitura}`,
    boxShadow: isComErro ? `inset 0 0 0 2px ${corErro.hex}` : 'none',
  })
);

/** Moldura da célula ativa. Não captura o mouse para o clique chegar na célula. */
export const MolduraCelulaAtivaJss = styled.div({
  position: 'absolute',
  zIndex: CAMADA_DESTAQUE,
  boxSizing: 'border-box',
  border: `2px solid ${corDestaque.hex}`,
  pointerEvents: 'none',
});

/** Intervalo selecionado (Shift+setas, arrastar...). Não captura o mouse para o clique chegar na célula. */
export const IntervaloSelecionadoJss = styled.div({
  position: 'absolute',
  zIndex: CAMADA_DESTAQUE,
  boxSizing: 'border-box',
  border: `1px solid ${corDestaque.hex}`,
  background: corDestaque.toRgba(0.1),
  pointerEvents: 'none',
});

// #endregion

// #region Editor

const estiloEditor = {
  position: 'absolute' as const,
  zIndex: CAMADA_EDITOR,
  boxSizing: 'border-box' as const,
  padding: '0 6px',
  font: 'inherit',
  border: `2px solid ${corDestaque.hex}`,
  outline: 'none',
  background: '#fff',
};

export const EditorNumeroJss = styled.input({
  ...estiloEditor,
  textAlign: 'right',
});

export const EditorOpcoesJss = styled.select({
  ...estiloEditor,
  padding: '0 2px',
});

// #endregion

// #region Barra de status

export const BarraStatusJss = styled.div({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 16,
  minHeight: 30,
  padding: '4px 10px',
  fontSize: '0.8rem',
  color: corTextoSecundario,
  background: corFundoCabecalho,
  borderTop: `1px solid ${corBorda}`,
});

export const BarraStatusInformacoesJss = styled.div({
  display: 'flex',
  gap: 16,
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',

  strong: {
    color: '#0f172a',
  },
});

/** Lado direito da barra: seleção (quantidade e soma) e situação da gravação. Nunca encolhe. */
export const BarraStatusResumoJss = styled.div({
  display: 'flex',
  alignItems: 'center',
  gap: 16,
  flexShrink: 0,
  whiteSpace: 'nowrap',

  strong: {
    color: '#0f172a',
  },
});

export const BarraStatusGravacaoJss = styled.span<{ situacao: 'salvo' | 'salvando' | 'erro' }>(({ situacao }) => ({
  flexShrink: 0,
  fontWeight: 600,
  color: situacao === 'erro' ? corErro.hex : situacao === 'salvando' ? corTextoSecundario : corSucesso.hex,
}));

// #endregion
