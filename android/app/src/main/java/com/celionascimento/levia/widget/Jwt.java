package com.celionascimento.levia.widget;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

/** Lê só o nível de segurança (aal1/aal2) do token. Não confere assinatura: quem barra de verdade é o servidor/banco. */
final class Jwt {
    private Jwt() {}

    static String nivel(String token) {
        try {
            String[] partes = token.split("\\.");
            if (partes.length < 2) return null;
            String json = new String(Base64.getUrlDecoder().decode(partes[1]), StandardCharsets.UTF_8);
            JsonObject o = JsonParser.parseString(json).getAsJsonObject();
            return o.has("aal") ? o.get("aal").getAsString() : null;
        } catch (RuntimeException e) {
            return null;
        }
    }
}
