package com.celionascimento.levia.widget;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * As escolhas da pessoa para o widget, guardadas só no aparelho (valem para todos os widgets dele).
 * Nulo em espaço/blocos = "o padrão do servidor", que acompanha o catálogo quando ele ganha bloco novo.
 * Qualquer coisa estranha no armazenamento vira o padrão, nunca erro.
 */
public final class PreferenciasDoWidget {

    public enum TamanhoEscolhido { AUTOMATICO, PEQUENO, MEDIO, GRANDE }

    private static final Pattern ID_DE_BLOCO = Pattern.compile("[a-z0-9-]{1,40}");
    static final int MAXIMO_DE_BLOCOS = 20;

    /** "tudo", "meu", "familia" ou nulo (padrão do servidor). */
    public final String espaco;
    public final boolean esconderValores;
    /** Ids na ordem escolhida; nulo = o padrão do servidor. */
    public final List<String> blocos;
    public final TamanhoEscolhido tamanho;

    public PreferenciasDoWidget(String espaco, boolean esconderValores, List<String> blocos, TamanhoEscolhido tamanho) {
        this.espaco = espacoValido(espaco);
        this.esconderValores = esconderValores;
        this.blocos = blocosValidos(blocos);
        this.tamanho = tamanho == null ? TamanhoEscolhido.AUTOMATICO : tamanho;
    }

    public static PreferenciasDoWidget padrao() {
        return new PreferenciasDoWidget(null, false, null, TamanhoEscolhido.AUTOMATICO);
    }

    public ClienteWidget.Opcoes paraOpcoes() {
        return new ClienteWidget.Opcoes(espaco, esconderValores, blocos);
    }

    /** O tamanho a desenhar: o que a pessoa fixou, ou o que o aparelho informa quando está em automático. */
    public ModeloDoWidget.Tamanho tamanhoFinal(ModeloDoWidget.Tamanho doAparelho) {
        switch (tamanho) {
            case PEQUENO:
                return ModeloDoWidget.Tamanho.PEQUENO;
            case MEDIO:
                return ModeloDoWidget.Tamanho.MEDIO;
            case GRANDE:
                return ModeloDoWidget.Tamanho.GRANDE;
            default:
                return doAparelho;
        }
    }

    public String paraJson() {
        JsonObject o = new JsonObject();
        if (espaco != null) o.addProperty("espaco", espaco);
        o.addProperty("esconderValores", esconderValores);
        if (blocos != null) {
            JsonArray a = new JsonArray();
            for (String b : blocos) a.add(b);
            o.add("blocos", a);
        }
        o.addProperty("tamanho", tamanho.name());
        return o.toString();
    }

    public static PreferenciasDoWidget deJson(String texto) {
        if (texto == null) return padrao();
        try {
            JsonObject o = JsonParser.parseString(texto).getAsJsonObject();
            List<String> blocos = null;
            if (o.has("blocos") && o.get("blocos").isJsonArray()) {
                blocos = new ArrayList<>();
                for (JsonElement el : o.getAsJsonArray("blocos")) if (el.isJsonPrimitive()) blocos.add(el.getAsString());
            }
            TamanhoEscolhido t;
            try {
                t = o.has("tamanho") ? TamanhoEscolhido.valueOf(o.get("tamanho").getAsString()) : TamanhoEscolhido.AUTOMATICO;
            } catch (IllegalArgumentException e) {
                t = TamanhoEscolhido.AUTOMATICO;
            }
            return new PreferenciasDoWidget(
                    o.has("espaco") && o.get("espaco").isJsonPrimitive() ? o.get("espaco").getAsString() : null,
                    o.has("esconderValores") && o.get("esconderValores").isJsonPrimitive() && o.get("esconderValores").getAsBoolean(),
                    blocos, t);
        } catch (RuntimeException e) {
            return padrao();
        }
    }

    public static PreferenciasDoWidget ler(Cofre armazem) {
        return deJson(armazem.ler());
    }

    public void salvar(Cofre armazem) {
        armazem.guardar(paraJson());
    }

    private static String espacoValido(String e) {
        return "tudo".equals(e) || "meu".equals(e) || "familia".equals(e) ? e : null;
    }

    // Só ids de aparência segura, sem repetir, até o limite. Lista vazia vira "padrão" (o servidor também trata vazio como padrão).
    private static List<String> blocosValidos(List<String> entrada) {
        if (entrada == null) return null;
        Set<String> ok = new LinkedHashSet<>();
        for (String id : entrada) {
            if (id != null && ID_DE_BLOCO.matcher(id).matches() && ok.size() < MAXIMO_DE_BLOCOS) ok.add(id);
        }
        return ok.isEmpty() ? null : new ArrayList<>(ok);
    }
}
