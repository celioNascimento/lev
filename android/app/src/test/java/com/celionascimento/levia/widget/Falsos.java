package com.celionascimento.levia.widget;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;

/** Rede e cofre falsos para os testes. */
final class Falsos {
    private Falsos() {}

    static final class Chamada {
        final String metodo;
        final String url;
        final Map<String, String> cabecalhos;
        final String corpo;

        Chamada(String metodo, String url, Map<String, String> cabecalhos, String corpo) {
            this.metodo = metodo;
            this.url = url;
            this.cabecalhos = cabecalhos;
            this.corpo = corpo;
        }
    }

    static final class HttpFalso implements Http {
        final Deque<Object> respostas = new ArrayDeque<>();
        final List<Chamada> chamadas = new ArrayList<>();

        HttpFalso responde(int status, String corpo) {
            respostas.add(new Resposta(status, corpo));
            return this;
        }

        HttpFalso cai() {
            respostas.add(new IOException("sem rede"));
            return this;
        }

        @Override
        public Resposta enviar(String metodo, String url, Map<String, String> cabecalhos, String corpo) throws IOException {
            chamadas.add(new Chamada(metodo, url, cabecalhos, corpo));
            Object proxima = respostas.poll();
            if (proxima == null) throw new AssertionError("chamada inesperada: " + metodo + " " + url);
            if (proxima instanceof IOException) throw (IOException) proxima;
            return (Resposta) proxima;
        }
    }

    static final class CofreEmMemoria implements Cofre {
        String texto;

        @Override
        public String ler() {
            return texto;
        }

        @Override
        public void guardar(String t) {
            texto = t;
        }

        @Override
        public void apagar() {
            texto = null;
        }
    }

    /** Um JWT de mentira só com o claim aal (sem assinatura: o app não confere). */
    static String jwt(String aal) {
        String miolo = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(("{\"aal\":\"" + aal + "\"}").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        return "cabecalho." + miolo + ".assinatura";
    }

    static String sessaoJson(String acesso, String renovacao, int expiraEm) {
        return "{\"access_token\":\"" + acesso + "\",\"refresh_token\":\"" + renovacao + "\",\"expires_in\":" + expiraEm + "}";
    }
}
