import React from 'react';
import { OrigemEdicao } from './tipos';

/**
 * Mapa de teclas da planilha, no estilo do Excel.
 *
 * Cada atalho diz em quais modos vale e qual ação executa.
 * Para criar ou mudar um atalho, basta mexer na lista `ATALHOS`.
 *
 * Copiar (Ctrl+C) e colar (Ctrl+V) não estão nesta lista: usam os eventos nativos
 * `copy` e `paste` do navegador (veja `planilha.tsx`), que dão acesso à área de transferência.
 */

/**
 * - `navegacao`: nenhuma célula em edição; as teclas movem a seleção.
 * - `digitacao` / `edicao`: veja `OrigemEdicao`.
 */
export type ModoTeclado = 'navegacao' | OrigemEdicao;

export type Direcao = 'cima' | 'baixo' | 'esquerda' | 'direita';

/** Ações que os atalhos podem executar. Implementadas pela planilha. */
export interface IAcoesTeclado {
  mover: (direcao: Direcao) => void;
  moverAteBorda: (direcao: Direcao) => void;
  estenderSelecao: (direcao: Direcao) => void;
  estenderSelecaoAteBorda: (direcao: Direcao) => void;
  selecionarTudo: () => void;
  moverUmaPagina: (direcao: 'cima' | 'baixo') => void;
  irParaInicioDaLinha: () => void;
  irParaFimDaLinha: () => void;
  irParaPrimeiraCelula: () => void;
  irParaUltimaCelula: () => void;
  editarCelula: () => void;
  apagarEComecarDigitacao: () => void;
  limparSelecao: () => void;
  preencherParaBaixo: () => void;
  confirmarEdicaoEMover: (direcao: Direcao | null) => void;
  cancelarEdicao: () => void;
}

interface IAtalho {
  descricao: string;
  tecla: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  modos: ModoTeclado[];
  executar: (acoes: IAcoesTeclado) => void;
}

const TODOS_OS_MODOS: ModoTeclado[] = ['navegacao', 'digitacao', 'edicao'];
const NAVEGANDO_OU_DIGITANDO: ModoTeclado[] = ['navegacao', 'digitacao'];

/** Na navegação só move; durante a digitação confirma o valor e depois move. */
function moverOuConfirmar(direcao: Direcao) {
  return (acoes: IAcoesTeclado) => acoes.confirmarEdicaoEMover(direcao);
}

const ATALHOS: IAtalho[] = [
  // Setas
  { descricao: 'Mover para cima', tecla: 'ArrowUp', modos: NAVEGANDO_OU_DIGITANDO, executar: moverOuConfirmar('cima') },
  { descricao: 'Mover para baixo', tecla: 'ArrowDown', modos: NAVEGANDO_OU_DIGITANDO, executar: moverOuConfirmar('baixo') },
  { descricao: 'Mover para a esquerda', tecla: 'ArrowLeft', modos: NAVEGANDO_OU_DIGITANDO, executar: moverOuConfirmar('esquerda') },
  { descricao: 'Mover para a direita', tecla: 'ArrowRight', modos: NAVEGANDO_OU_DIGITANDO, executar: moverOuConfirmar('direita') },

  // Ctrl + setas: vai até a borda da planilha
  { descricao: 'Ir para a primeira linha', tecla: 'ArrowUp', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.moverAteBorda('cima') },
  { descricao: 'Ir para a última linha', tecla: 'ArrowDown', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.moverAteBorda('baixo') },
  { descricao: 'Ir para a primeira coluna', tecla: 'ArrowLeft', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.moverAteBorda('esquerda') },
  { descricao: 'Ir para a última coluna', tecla: 'ArrowRight', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.moverAteBorda('direita') },

  // Shift + setas: seleciona um intervalo
  { descricao: 'Estender a seleção para cima', tecla: 'ArrowUp', shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecao('cima') },
  { descricao: 'Estender a seleção para baixo', tecla: 'ArrowDown', shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecao('baixo') },
  { descricao: 'Estender a seleção para a esquerda', tecla: 'ArrowLeft', shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecao('esquerda') },
  { descricao: 'Estender a seleção para a direita', tecla: 'ArrowRight', shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecao('direita') },

  // Ctrl + Shift + setas: seleciona até a borda da planilha
  { descricao: 'Selecionar até a primeira linha', tecla: 'ArrowUp', ctrl: true, shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecaoAteBorda('cima') },
  { descricao: 'Selecionar até a última linha', tecla: 'ArrowDown', ctrl: true, shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecaoAteBorda('baixo') },
  { descricao: 'Selecionar até a primeira coluna', tecla: 'ArrowLeft', ctrl: true, shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecaoAteBorda('esquerda') },
  { descricao: 'Selecionar até a última coluna', tecla: 'ArrowRight', ctrl: true, shift: true, modos: ['navegacao'], executar: (acoes) => acoes.estenderSelecaoAteBorda('direita') },
  { descricao: 'Selecionar tudo', tecla: 'a', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.selecionarTudo() },

  // Enter e Tab: confirmam a edição (se houver) e movem
  { descricao: 'Confirmar e descer', tecla: 'Enter', modos: TODOS_OS_MODOS, executar: moverOuConfirmar('baixo') },
  { descricao: 'Confirmar e subir', tecla: 'Enter', shift: true, modos: TODOS_OS_MODOS, executar: moverOuConfirmar('cima') },
  { descricao: 'Confirmar e ir para a direita', tecla: 'Tab', modos: TODOS_OS_MODOS, executar: moverOuConfirmar('direita') },
  { descricao: 'Confirmar e ir para a esquerda', tecla: 'Tab', shift: true, modos: TODOS_OS_MODOS, executar: moverOuConfirmar('esquerda') },

  // Páginas e extremidades
  { descricao: 'Subir uma página', tecla: 'PageUp', modos: ['navegacao'], executar: (acoes) => acoes.moverUmaPagina('cima') },
  { descricao: 'Descer uma página', tecla: 'PageDown', modos: ['navegacao'], executar: (acoes) => acoes.moverUmaPagina('baixo') },
  { descricao: 'Ir para o início da linha', tecla: 'Home', modos: ['navegacao'], executar: (acoes) => acoes.irParaInicioDaLinha() },
  { descricao: 'Ir para o fim da linha', tecla: 'End', modos: ['navegacao'], executar: (acoes) => acoes.irParaFimDaLinha() },
  { descricao: 'Ir para a primeira célula', tecla: 'Home', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.irParaPrimeiraCelula() },
  { descricao: 'Ir para a última célula', tecla: 'End', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.irParaUltimaCelula() },

  // Edição
  { descricao: 'Editar a célula', tecla: 'F2', modos: ['navegacao'], executar: (acoes) => acoes.editarCelula() },
  { descricao: 'Abrir a lista de opções', tecla: 'ArrowDown', alt: true, modos: ['navegacao'], executar: (acoes) => acoes.editarCelula() },
  { descricao: 'Limpar as células selecionadas', tecla: 'Delete', modos: ['navegacao'], executar: (acoes) => acoes.limparSelecao() },
  { descricao: 'Preencher para baixo', tecla: 'd', ctrl: true, modos: ['navegacao'], executar: (acoes) => acoes.preencherParaBaixo() },
  { descricao: 'Apagar e começar a digitar', tecla: 'Backspace', modos: ['navegacao'], executar: (acoes) => acoes.apagarEComecarDigitacao() },
  { descricao: 'Cancelar a edição', tecla: 'Escape', modos: ['digitacao', 'edicao'], executar: (acoes) => acoes.cancelarEdicao() },
];

/** Procura o atalho que corresponde à tecla pressionada no modo atual. */
export function encontrarAtalho(evento: React.KeyboardEvent, modo: ModoTeclado): IAtalho | undefined {
  const isCtrl = evento.ctrlKey || evento.metaKey;

  // Compara sem diferenciar maiúsculas: com Caps Lock ligado, Ctrl+A chega como "A".
  const tecla = evento.key.toLowerCase();

  return ATALHOS.find((atalho) => atalho.tecla.toLowerCase() === tecla
    && !!atalho.ctrl === isCtrl
    && !!atalho.shift === evento.shiftKey
    && !!atalho.alt === evento.altKey
    && atalho.modos.includes(modo));
}

/** Tecla de um único caractere visível, sem Ctrl/Alt (ex.: "5"). Começa a digitação como no Excel. */
export function isCaractereDigitavel(evento: React.KeyboardEvent) {
  return evento.key.length === 1 && !evento.ctrlKey && !evento.metaKey && !evento.altKey;
}
