package com.appfitness.exception;

/**
 * Indica que o provedor de IA não conseguiu processar uma imagem enviada.
 */
public class ErroAnaliseImagemException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public ErroAnaliseImagemException(String message, Throwable cause) {
        super(message, cause);
    }
}
