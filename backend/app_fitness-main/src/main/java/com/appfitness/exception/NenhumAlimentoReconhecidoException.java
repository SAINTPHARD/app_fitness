package com.appfitness.exception;

/** Indica que a análise foi concluída, mas não identificou comida na imagem. */
public class NenhumAlimentoReconhecidoException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public NenhumAlimentoReconhecidoException() {
        super("Não foi possível identificar alimentos na imagem.");
    }
}
