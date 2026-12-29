import React from 'react';

const ALTURA_MINIMA = 320;
const MARGEM_INFERIOR = 24;

/**
 * Altura para o elemento ocupar a tela do ponto onde ele começa até o fim da janela.
 * Recalcula quando a janela muda de tamanho. Com `isAtivo` falso (a tela deu uma altura fixa), não faz nada.
 */
export function useAlturaDisponivel(elementoRef: React.RefObject<HTMLElement | null>, isAtivo: boolean) {
  const [altura, setAltura] = React.useState(ALTURA_MINIMA);

  React.useLayoutEffect(() => {
    if (!isAtivo) return;

    const calcularAltura = () => {
      const elemento = elementoRef.current;
      if (!elemento) return;

      const topoNaJanela = elemento.getBoundingClientRect().top + window.scrollY;
      setAltura(Math.max(ALTURA_MINIMA, window.innerHeight - topoNaJanela - MARGEM_INFERIOR));
    };

    calcularAltura();
    window.addEventListener('resize', calcularAltura);
    return () => window.removeEventListener('resize', calcularAltura);
  }, [elementoRef, isAtivo]);

  return altura;
}
