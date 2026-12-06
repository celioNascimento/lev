package com.celionascimento.levia.widget;

import java.io.IOException;
import java.util.Map;

/** Porta de rede da lógica do widget. Em produção é {@link HttpUrlConnectionHttp}; nos testes, um falso. */
public interface Http {

    final class Resposta {
        public final int status;
        public final String corpo;

        public Resposta(int status, String corpo) {
            this.status = status;
            this.corpo = corpo == null ? "" : corpo;
        }
    }

    /** Falha de rede (sem conexão, tempo esgotado...) vira {@link IOException}; qualquer status HTTP vira {@link Resposta}. */
    Resposta enviar(String metodo, String url, Map<String, String> cabecalhos, String corpo) throws IOException;
}
