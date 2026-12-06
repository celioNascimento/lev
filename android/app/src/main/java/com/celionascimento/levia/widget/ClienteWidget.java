package com.celionascimento.levia.widget;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Lê o {@code /api/widget} do site com a sessão do widget. Renova uma vez se o servidor recusar o token. */
public final class ClienteWidget {

    /** Versão do contrato que este app entende (ver {@code VERSAO_DO_WIDGET} em lib/widget/payload.ts). */
    static final int VERSAO_SUPORTADA = 1;

    public static final class Opcoes {
        public final String espaco; // "tudo", "meu", "familia" ou nulo (o servidor decide)
        public final boolean esconderValores;
        public final List<String> blocos; // nulo = padrão do servidor

        public Opcoes(String espaco, boolean esconderValores, List<String> blocos) {
            this.espaco = espaco;
            this.esconderValores = esconderValores;
            this.blocos = blocos;
        }

        public static Opcoes padrao() {
            return new Opcoes(null, false, null);
        }
    }

    private final Http http;
    private final GerenteDeSessao sessao;
    private final String siteUrl;

    public ClienteWidget(Http http, GerenteDeSessao sessao, String siteUrl) {
        if (siteUrl == null || !siteUrl.startsWith("https://")) throw new IllegalArgumentException("Site não configurado");
        this.http = http;
        this.sessao = sessao;
        this.siteUrl = siteUrl.replaceAll("/+$", "");
    }

    public JsonObject buscar(Opcoes opcoes) throws ErroDeWidget {
        String url = siteUrl + "/api/widget" + consulta(opcoes);
        String token = sessao.tokenValido();
        Http.Resposta r = pedir(url, token);
        if (r.status == 401) {
            token = sessao.renovarSeAindaForEste(token);
            r = pedir(url, token);
            // Renovou e o servidor ainda não aceita: não apaga a sessão (pode ser falha passageira), só pede para reconectar.
            if (r.status == 401) throw new ErroDeWidget(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        }
        if (r.status == 403) {
            // Aparelho revogado (ou nunca registrado): a sessão não serve mais, então esquece aqui e pede para conectar de novo.
            if (motivoDo403(r.corpo).equals("aparelho-desconectado")) {
                sessao.descartar();
                throw new ErroDeWidget(ErroDeWidget.Tipo.APARELHO_DESCONECTADO);
            }
            throw new ErroDeWidget(ErroDeWidget.Tipo.ACESSO_BLOQUEADO);
        }
        if (r.status == 429) throw new ErroDeWidget(ErroDeWidget.Tipo.LIMITE);
        if (r.status != 200) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
        try {
            JsonObject payload = JsonParser.parseString(r.corpo).getAsJsonObject();
            int versao = payload.has("versao") ? payload.get("versao").getAsInt() : 0;
            if (versao > VERSAO_SUPORTADA) throw new ErroDeWidget(ErroDeWidget.Tipo.VERSAO_NOVA);
            if (versao < 1) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
            return payload;
        } catch (RuntimeException e) {
            throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
        }
    }

    /**
     * Apresenta este aparelho ao servidor logo depois do pareamento (antes de guardar a sessão). Devolve os avisos de aparelhos
     * que outra pessoa da família desconectou. Limite de 5 aparelhos e nome inválido viram erro com a frase certa.
     */
    public List<String> registrarAparelho(String token, String nome, String modelo) throws ErroDeWidget {
        JsonObject corpo = new JsonObject();
        corpo.addProperty("nome", nome);
        if (modelo != null && !modelo.isEmpty()) corpo.addProperty("modelo", modelo);
        Http.Resposta r = enviarAparelho("POST", token, corpo.toString());
        if (r.status == 409) throw new ErroDeWidget(ErroDeWidget.Tipo.LIMITE_DE_APARELHOS);
        if (r.status == 400) throw new ErroDeWidget(ErroDeWidget.Tipo.NOME_DO_APARELHO);
        if (r.status == 403 && motivoDo403(r.corpo).equals("acesso-bloqueado")) throw new ErroDeWidget(ErroDeWidget.Tipo.ACESSO_BLOQUEADO);
        if (r.status == 401 || r.status == 403) throw new ErroDeWidget(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        if (r.status == 429) throw new ErroDeWidget(ErroDeWidget.Tipo.LIMITE);
        if (r.status != 200) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
        java.util.ArrayList<String> avisos = new java.util.ArrayList<>();
        try {
            JsonObject json = JsonParser.parseString(r.corpo).getAsJsonObject();
            if (json.has("avisos") && json.get("avisos").isJsonArray()) {
                for (com.google.gson.JsonElement el : json.getAsJsonArray("avisos")) {
                    if (el.isJsonPrimitive()) avisos.add(el.getAsString());
                }
            }
        } catch (RuntimeException e) {
            // o registro deu certo; só os avisos não puderam ser lidos
        }
        return avisos;
    }

    /** Pede ao servidor para esquecer este aparelho e encerrar a sessão dele. Quem chama ignora falhas (sem rede, por exemplo). */
    public void removerEsteAparelho() throws ErroDeWidget {
        Http.Resposta r = enviarAparelho("DELETE", sessao.tokenValido(), null);
        if (r.status == 429) throw new ErroDeWidget(ErroDeWidget.Tipo.LIMITE);
        if (r.status != 200 && r.status != 401 && r.status != 403) throw new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR);
    }

    private Http.Resposta enviarAparelho(String metodo, String token, String corpo) throws ErroDeWidget {
        Map<String, String> cab = new HashMap<>();
        cab.put("Authorization", "Bearer " + token);
        cab.put("Accept", "application/json");
        if (corpo != null) cab.put("Content-Type", "application/json");
        try {
            return http.enviar(metodo, siteUrl + "/api/widget/aparelho", cab, corpo);
        } catch (IOException e) {
            throw new ErroDeWidget(ErroDeWidget.Tipo.REDE);
        }
    }

    /** O campo "erro" do corpo de um 403 ("acesso-bloqueado" ou "aparelho-desconectado"); vazio se não der para ler. */
    static String motivoDo403(String corpo) {
        try {
            JsonObject json = JsonParser.parseString(corpo).getAsJsonObject();
            return json.has("erro") && json.get("erro").isJsonPrimitive() ? json.get("erro").getAsString() : "";
        } catch (RuntimeException e) {
            return "";
        }
    }

    private Http.Resposta pedir(String url, String token) throws ErroDeWidget {
        Map<String, String> cab = new HashMap<>();
        cab.put("Authorization", "Bearer " + token);
        cab.put("Accept", "application/json");
        try {
            return http.enviar("GET", url, cab, null);
        } catch (IOException e) {
            throw new ErroDeWidget(ErroDeWidget.Tipo.REDE);
        }
    }

    static String consulta(Opcoes o) {
        StringBuilder q = new StringBuilder();
        if (o.espaco != null) anexar(q, "espaco", o.espaco);
        if (o.esconderValores) anexar(q, "valores", "0");
        if (o.blocos != null) anexar(q, "blocos", String.join(",", o.blocos));
        return q.toString();
    }

    private static void anexar(StringBuilder q, String chave, String valor) {
        // URLEncoder.encode(String, Charset) só existe a partir do Android 13; o de nome de codificação funciona em todos.
        try {
            q.append(q.length() == 0 ? '?' : '&').append(chave).append('=').append(URLEncoder.encode(valor, "UTF-8"));
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
    }
}
