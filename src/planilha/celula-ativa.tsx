import React from 'react';
import { IAcoesPlanilha } from './acoes-planilha.hook';
import { calcularAlturaCabecalho, encontrarIndiceColunaAtiva, IDimensoesPlanilha } from './geometria';
import * as jss from './jss';
import { PlanilhaStore, useSelecao } from './planilha.store';
import { IColuna, IEdicao } from './tipos';

interface ICelulaAtivaProps {
  store: PlanilhaStore;
  colunas: IColuna[];
  inicioColunas: number[];
  dimensoes: IDimensoesPlanilha;
  acoes: IAcoesPlanilha;
}

interface IRetangulo {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Aceita só dígitos: as colunas editáveis por número recebem quantidades inteiras. */
function manterSomenteDigitos(texto: string) {
  return texto.replace(/\D/g, '');
}

/**
 * Desenha a moldura da célula ativa e, quando há edição, o editor flutuante.
 *
 * Existe um único editor para a planilha inteira, posicionado sobre a célula ativa.
 * Por isso o foco nunca se perde quando as células saem da tela pela virtualização.
 */
const CelulaAtiva: React.FC<ICelulaAtivaProps> = ({ store, colunas, inicioColunas, dimensoes, acoes }) => {
  const { celulaAtiva, edicao } = useSelecao(store);
  if (!celulaAtiva) return null;

  const colunaIndice = encontrarIndiceColunaAtiva(colunas, celulaAtiva);
  if (colunaIndice < 0) return null;

  const coluna = colunas[colunaIndice];
  const retangulo: IRetangulo = {
    top: calcularAlturaCabecalho(dimensoes) + celulaAtiva.linhaIndice * dimensoes.alturaLinha,
    left: dimensoes.larguraTituloLinha + inicioColunas[colunaIndice],
    width: coluna.largura,
    height: dimensoes.alturaLinha,
  };

  if (!edicao) {
    return <jss.MolduraCelulaAtivaJss style={retangulo} />;
  }

  return (<EditorCelula
    key={`${celulaAtiva.linhaIndice}|${coluna.chave}`}
    coluna={coluna}
    edicao={edicao}
    retangulo={retangulo}
    onAlterarTexto={store.atualizarTextoEdicao}
    onSair={acoes.confirmarEdicao}
  />);
};

interface IEditorCelulaProps {
  coluna: IColuna;
  edicao: IEdicao;
  retangulo: IRetangulo;
  onAlterarTexto: (texto: string) => void;
  /** Chamado quando o editor perde o foco (ex.: clique fora da planilha): confirma o valor. */
  onSair: () => void;
}

/**
 * Campo de edição da célula ativa.
 * As teclas (Enter, Tab, Esc, setas...) não são tratadas aqui: o evento sobe até a planilha,
 * que decide o que fazer pelo mapa de teclas.
 */
const EditorCelula: React.FC<IEditorCelulaProps> = ({ coluna, edicao, retangulo, onAlterarTexto, onSair }) => {
  const campoNumeroRef = React.useRef<HTMLInputElement>(null);
  const campoOpcoesRef = React.useRef<HTMLSelectElement>(null);

  // Foca o campo assim que ele aparece, com o cursor no fim do texto.
  React.useLayoutEffect(() => {
    const campoNumero = campoNumeroRef.current;
    if (campoNumero) {
      campoNumero.focus({ preventScroll: true });
      const fimDoTexto = campoNumero.value.length;
      campoNumero.setSelectionRange(fimDoTexto, fimDoTexto);
      return;
    }

    const campoOpcoes = campoOpcoesRef.current;
    if (campoOpcoes) {
      campoOpcoes.focus({ preventScroll: true });
      // Abre a lista de opções direto, quando o navegador permite.
      try {
        campoOpcoes.showPicker?.();
      } catch {
        // Sem suporte: o usuário abre com o mouse ou troca a opção pelas setas.
      }
    }
  }, []);

  if (coluna.editor?.tipo === 'opcoes') {
    return (<jss.EditorOpcoesJss
      ref={campoOpcoesRef}
      style={retangulo}
      value={edicao.texto}
      aria-label={coluna.titulo}
      onChange={(evento) => onAlterarTexto(evento.target.value)}
      onBlur={onSair}
    >
      {coluna.editor.opcoes.map((opcao) => (
        <option key={opcao.valor} value={opcao.valor}>{opcao.texto}</option>
      ))}
    </jss.EditorOpcoesJss>);
  }

  return (<jss.EditorNumeroJss
    ref={campoNumeroRef}
    style={retangulo}
    type='text'
    inputMode='numeric'
    autoComplete='off'
    value={edicao.texto}
    aria-label={coluna.titulo}
    onChange={(evento) => onAlterarTexto(manterSomenteDigitos(evento.target.value))}
    onBlur={onSair}
  />);
};

export default CelulaAtiva;
