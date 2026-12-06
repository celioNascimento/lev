package com.celionascimento.levia.widget;

import com.google.gson.JsonObject;

/** O que o widget sabe agora: dados (novos ou do cache) e, se a última tentativa falhou, por quê. */
public final class Leitura {
    /** Nulo = ainda não há dado nenhum. */
    public final JsonObject payload;
    /** Nulo = a última tentativa deu certo. */
    public final ErroDeWidget.Tipo erro;
    /** Os dados vieram do cache (não da leitura de agora)? */
    public final boolean doCache;

    private Leitura(JsonObject payload, ErroDeWidget.Tipo erro, boolean doCache) {
        this.payload = payload;
        this.erro = erro;
        this.doCache = doCache;
    }

    public static Leitura nova(JsonObject payload) {
        return new Leitura(payload, null, false);
    }

    public static Leitura falhou(ErroDeWidget.Tipo erro, JsonObject cache) {
        return new Leitura(cache, erro, cache != null);
    }

    public static Leitura doCache(JsonObject cache) {
        return new Leitura(cache, null, cache != null);
    }
}
