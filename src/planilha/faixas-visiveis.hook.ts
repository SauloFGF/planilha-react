import React from 'react';
import { calcularFaixasVisiveis, IDimensoesPlanilha } from './geometria';

/** Linhas e colunas extras desenhadas fora da tela, para a rolagem ficar suave. */
const FOLGA = 2;

interface IAreaVisivel {
  scrollTop: number;
  scrollLeft: number;
  largura: number;
  altura: number;
}

/**
 * Virtualização: acompanha a rolagem e o tamanho da área da planilha
 * e devolve só as linhas e colunas que precisam ser desenhadas.
 */
export function useFaixasVisiveis(params: {
  areaRolagemRef: React.RefObject<HTMLDivElement | null>;
  quantidadeLinhas: number;
  inicioColunas: number[];
  dimensoes: IDimensoesPlanilha;
}) {
  const { areaRolagemRef, quantidadeLinhas, inicioColunas, dimensoes } = params;
  const [areaVisivel, setAreaVisivel] = React.useState<IAreaVisivel>({ scrollTop: 0, scrollLeft: 0, largura: 0, altura: 0 });

  React.useEffect(() => {
    const areaRolagem = areaRolagemRef.current;
    if (!areaRolagem) return;

    let quadroAgendado: number | null = null;

    // Atualiza no máximo uma vez por quadro da tela, mesmo com muitos eventos de rolagem.
    const atualizarAreaVisivel = () => {
      if (quadroAgendado !== null) return;
      quadroAgendado = requestAnimationFrame(() => {
        quadroAgendado = null;
        setAreaVisivel({
          scrollTop: areaRolagem.scrollTop,
          scrollLeft: areaRolagem.scrollLeft,
          largura: areaRolagem.clientWidth,
          altura: areaRolagem.clientHeight,
        });
      });
    };

    atualizarAreaVisivel();
    areaRolagem.addEventListener('scroll', atualizarAreaVisivel, { passive: true });
    const observadorTamanho = new ResizeObserver(atualizarAreaVisivel);
    observadorTamanho.observe(areaRolagem);

    return () => {
      areaRolagem.removeEventListener('scroll', atualizarAreaVisivel);
      observadorTamanho.disconnect();
      if (quadroAgendado !== null) cancelAnimationFrame(quadroAgendado);
    };
  }, [areaRolagemRef]);

  return React.useMemo(() => calcularFaixasVisiveis({
    scrollTop: areaVisivel.scrollTop,
    scrollLeft: areaVisivel.scrollLeft,
    larguraVisivel: areaVisivel.largura,
    alturaVisivel: areaVisivel.altura,
    quantidadeLinhas,
    inicioColunas,
    dimensoes,
    folga: FOLGA,
  }), [areaVisivel, quantidadeLinhas, inicioColunas, dimensoes]);
}
