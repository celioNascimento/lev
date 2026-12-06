package com.celionascimento.levia.widget;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;

/** Uma frase-resumo do payload, só para a tela de teste conferir que a leitura funciona de ponta a ponta. */
final class ResumoDoPayload {
    private ResumoDoPayload() {}

    static String resumir(JsonObject payload) {
        String faixa = "sem faixa";
        if (payload.has("faixa") && payload.get("faixa").isJsonObject()) {
            JsonObject f = payload.getAsJsonObject("faixa");
            faixa = texto(f, "titulo") + " - " + texto(f, "detalhe");
        }
        return "Leitura ok.\nFaixa: " + faixa + "\nUrgentes: " + contar(payload, "urgentes") + " | Próximos: " + contar(payload, "proximos");
    }

    private static String texto(JsonObject o, String chave) {
        return o.has(chave) && o.get(chave).isJsonPrimitive() ? o.get(chave).getAsString() : "";
    }

    private static int contar(JsonObject payload, String chave) {
        if (!payload.has(chave) || !payload.get(chave).isJsonArray()) return 0;
        JsonArray a = payload.getAsJsonArray(chave);
        return a.size();
    }
}
