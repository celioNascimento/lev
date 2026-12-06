package com.celionascimento.levia.widget;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

/** A sessão própria do widget. {@code expiraEmMs} é o instante (época, ms) em que o token de acesso deixa de valer. */
public final class Sessao {
    public final String tokenDeAcesso;
    public final String tokenDeRenovacao;
    public final long expiraEmMs;

    public Sessao(String tokenDeAcesso, String tokenDeRenovacao, long expiraEmMs) {
        this.tokenDeAcesso = tokenDeAcesso;
        this.tokenDeRenovacao = tokenDeRenovacao;
        this.expiraEmMs = expiraEmMs;
    }

    public String paraJson() {
        JsonObject o = new JsonObject();
        o.addProperty("a", tokenDeAcesso);
        o.addProperty("r", tokenDeRenovacao);
        o.addProperty("e", expiraEmMs);
        return o.toString();
    }

    /** Nulo se o texto não for uma sessão completa (dado corrompido nunca vira exceção). */
    public static Sessao deJson(String texto) {
        try {
            JsonObject o = JsonParser.parseString(texto).getAsJsonObject();
            String a = o.get("a").getAsString();
            String r = o.get("r").getAsString();
            long e = o.get("e").getAsLong();
            return a.isEmpty() || r.isEmpty() ? null : new Sessao(a, r, e);
        } catch (RuntimeException e) {
            return null;
        }
    }
}
