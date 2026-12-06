package com.celionascimento.levia.widget;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;

/**
 * Fala com o Supabase Auth (REST) para o widget: entrar com senha, confirmar o código (2FA/TOTP), renovar e sair.
 * Cada entrada cria uma sessão independente da do app, então o widget não derruba (nem é derrubado por) o app.
 * Nada aqui escreve senha, código ou token em log.
 */
public final class AuthSupabase {

    /** O que o primeiro passo (senha) devolve: a sessão ainda sem código (aal1) e os fatores TOTP já verificados. */
    public static final class Entrada {
        public final Sessao sessao;
        public final List<String> fatoresTotp;

        Entrada(Sessao sessao, List<String> fatoresTotp) {
            this.sessao = sessao;
            this.fatoresTotp = fatoresTotp;
        }
    }

    private static final Pattern ID_SEGURO = Pattern.compile("[A-Za-z0-9-]{8,64}");

    private final Http http;
    private final String base;
    private final String chave;
    private final LongSupplier agoraMs;

    public AuthSupabase(Http http, String urlDoSupabase, String chavePublicavel, LongSupplier agoraMs) {
        if (urlDoSupabase == null || !urlDoSupabase.startsWith("https://") || chavePublicavel == null || chavePublicavel.isEmpty()) {
            throw new IllegalArgumentException("Supabase não configurado");
        }
        this.http = http;
        this.base = urlDoSupabase.replaceAll("/+$", "") + "/auth/v1";
        this.chave = chavePublicavel;
        this.agoraMs = agoraMs;
    }

    public Entrada entrar(String email, String senha) throws ErroDeWidget {
        JsonObject corpo = new JsonObject();
        corpo.addProperty("email", email);
        corpo.addProperty("password", senha);
        Http.Resposta r = enviar("POST", "/token?grant_type=password", null, corpo.toString());
        if (r.status == 400 || r.status == 401 || r.status == 422) throw new ErroDeWidget(ErroDeWidget.Tipo.CREDENCIAIS_INVALIDAS);
        JsonObject json = aceitar(r);
        List<String> fatores = new ArrayList<>();
        JsonObject usuario = objeto(json, "user");
        JsonArray lista = usuario != null && usuario.has("factors") && usuario.get("factors").isJsonArray() ? usuario.getAsJsonArray("factors") : null;
        if (lista != null) {
            for (JsonElement el : lista) {
                if (!el.isJsonObject()) continue;
                JsonObject f = el.getAsJsonObject();
                if ("totp".equals(texto(f, "factor_type")) && "verified".equals(texto(f, "status")) && ID_SEGURO.matcher(texto(f, "id")).matches()) {
                    fatores.add(texto(f, "id"));
                }
            }
        }
        return new Entrada(lerSessao(json), fatores);
    }

    /** Segundo passo: troca a sessão sem código por uma com código (aal2). Recusa qualquer coisa que não volte como aal2. */
    public Sessao confirmarCodigo(Sessao semCodigo, String fatorId, String codigo) throws ErroDeWidget {
        if (fatorId == null || !ID_SEGURO.matcher(fatorId).matches()) throw new ErroDeWidget(ErroDeWidget.Tipo.SEM_SEGUNDO_FATOR);
        Http.Resposta desafio = enviar("POST", "/factors/" + fatorId + "/challenge", semCodigo.tokenDeAcesso, "{}");
        String desafioId = texto(aceitar(desafio), "id");
        if (desafioId.isEmpty()) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);

        JsonObject corpo = new JsonObject();
        corpo.addProperty("challenge_id", desafioId);
        corpo.addProperty("code", codigo);
        Http.Resposta r = enviar("POST", "/factors/" + fatorId + "/verify", semCodigo.tokenDeAcesso, corpo.toString());
        if (r.status == 400 || r.status == 422) throw new ErroDeWidget(ErroDeWidget.Tipo.CODIGO_INVALIDO);
        Sessao sessao = lerSessao(aceitar(r));
        if (!"aal2".equals(Jwt.nivel(sessao.tokenDeAcesso))) throw new ErroDeWidget(ErroDeWidget.Tipo.SEM_SEGUNDO_FATOR);
        return sessao;
    }

    /** O token de renovação vale uma vez só: quem chama precisa guardar o novo antes de usar a sessão. */
    public Sessao renovar(String tokenDeRenovacao) throws ErroDeWidget {
        JsonObject corpo = new JsonObject();
        corpo.addProperty("refresh_token", tokenDeRenovacao);
        Http.Resposta r = enviar("POST", "/token?grant_type=refresh_token", null, corpo.toString());
        if (r.status == 400 || r.status == 401 || r.status == 403 || r.status == 422) throw new ErroDeWidget(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        return lerSessao(aceitar(r));
    }

    /** Encerra só esta sessão no servidor. Melhor esforço: falha de rede aqui não impede desconectar localmente. */
    public void sair(String tokenDeAcesso) {
        try {
            enviar("POST", "/logout?scope=local", tokenDeAcesso, "{}");
        } catch (ErroDeWidget ignorado) {
            // a sessão local já foi apagada por quem chamou
        }
    }

    private Http.Resposta enviar(String metodo, String caminho, String bearer, String corpo) throws ErroDeWidget {
        Map<String, String> cab = new HashMap<>();
        cab.put("apikey", chave);
        cab.put("Content-Type", "application/json");
        cab.put("Accept", "application/json");
        if (bearer != null) cab.put("Authorization", "Bearer " + bearer);
        try {
            return http.enviar(metodo, base + caminho, cab, corpo);
        } catch (IOException e) {
            throw new ErroDeWidget(ErroDeWidget.Tipo.REDE);
        }
    }

    /** 2xx passa; o resto vira o erro certo. Quem quer tratar 400/401 especialmente olha antes de chamar. */
    private JsonObject aceitar(Http.Resposta r) throws ErroDeWidget {
        if (r.status == 429) throw new ErroDeWidget(ErroDeWidget.Tipo.LIMITE);
        if (r.status < 200 || r.status >= 300) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
        try {
            return JsonParser.parseString(r.corpo).getAsJsonObject();
        } catch (RuntimeException e) {
            throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
        }
    }

    private Sessao lerSessao(JsonObject json) throws ErroDeWidget {
        String acesso = texto(json, "access_token");
        String renovacao = texto(json, "refresh_token");
        long segundos = json.has("expires_in") && json.get("expires_in").isJsonPrimitive() ? json.get("expires_in").getAsLong() : 0;
        if (acesso.isEmpty() || renovacao.isEmpty() || segundos <= 0) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
        return new Sessao(acesso, renovacao, agoraMs.getAsLong() + segundos * 1000);
    }

    private static JsonObject objeto(JsonObject o, String chave) {
        return o.has(chave) && o.get(chave).isJsonObject() ? o.getAsJsonObject(chave) : null;
    }

    private static String texto(JsonObject o, String chave) {
        return o.has(chave) && o.get(chave).isJsonPrimitive() ? o.get(chave).getAsString() : "";
    }
}
