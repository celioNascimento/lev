package com.celionascimento.levia.widget;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * A lista editável da tela "Personalizar": os blocos que o servidor oferece, ligados ou não, numa ordem que a pessoa pode mudar.
 * Só mexe em memória (a tela desenha e chama estes métodos).
 */
public final class ListaDeBlocos {

    public static final class Bloco {
        public final String id;
        public final String rotulo;
        public final boolean padrao;
        public boolean ligado;
        // Posição no catálogo do servidor (a ordem "de fábrica"), para saber se a escolha é igual ao padrão.
        final int posicaoNoCatalogo;

        Bloco(String id, String rotulo, boolean padrao, int posicaoNoCatalogo) {
            this.id = id;
            this.rotulo = rotulo;
            this.padrao = padrao;
            this.posicaoNoCatalogo = posicaoNoCatalogo;
        }
    }

    private static final Pattern ID_SEGURO = Pattern.compile("[a-z0-9-]{1,40}");

    private final List<Bloco> itens = new ArrayList<>();

    private ListaDeBlocos() {}

    public List<Bloco> itens() {
        return itens;
    }

    /**
     * {@code disponiveis} é o campo do payload (ordem do catálogo). {@code escolhidos} é o que a pessoa tinha salvo (nulo = padrão):
     * os escolhidos, na ordem dela, ficam ligados no começo; o resto vem desligado, na ordem do catálogo.
     */
    public static ListaDeBlocos montar(JsonArray disponiveis, List<String> escolhidos) {
        List<Bloco> catalogo = new ArrayList<>();
        Set<String> vistos = new LinkedHashSet<>();
        if (disponiveis != null) {
            for (JsonElement el : disponiveis) {
                if (!el.isJsonObject()) continue;
                JsonObject o = el.getAsJsonObject();
                String id = texto(o, "id");
                if (!ID_SEGURO.matcher(id).matches() || !vistos.add(id)) continue;
                String rotulo = texto(o, "rotulo");
                catalogo.add(new Bloco(id, rotulo.isEmpty() ? id : rotulo, o.has("padrao") && o.get("padrao").isJsonPrimitive() && o.get("padrao").getAsBoolean(), catalogo.size()));
            }
        }
        ListaDeBlocos lista = new ListaDeBlocos();
        Set<String> usados = new LinkedHashSet<>();
        if (escolhidos != null) {
            for (String id : escolhidos) {
                for (Bloco b : catalogo) {
                    if (b.id.equals(id) && usados.add(id)) {
                        b.ligado = true;
                        lista.itens.add(b);
                    }
                }
            }
        }
        if (lista.itens.isEmpty()) for (Bloco b : catalogo) b.ligado = b.padrao;
        for (Bloco b : catalogo) if (!usados.contains(b.id) && !lista.itens.contains(b)) lista.itens.add(b);
        return lista;
    }

    public void alternar(int posicao) {
        if (posicao >= 0 && posicao < itens.size()) itens.get(posicao).ligado = !itens.get(posicao).ligado;
    }

    /** Move um bloco para cima (-1) ou para baixo (+1). Nas pontas não faz nada. */
    public void mover(int posicao, int passo) {
        int destino = posicao + passo;
        if (posicao < 0 || posicao >= itens.size() || destino < 0 || destino >= itens.size()) return;
        Bloco b = itens.remove(posicao);
        itens.add(destino, b);
    }

    public int quantosLigados() {
        int n = 0;
        for (Bloco b : itens) if (b.ligado) n++;
        return n;
    }

    /**
     * O que gravar: os ligados na ordem atual, ou nulo quando é exatamente o padrão do catálogo (assim, bloco novo do servidor
     * continua aparecendo para quem nunca mexeu). Vazio (nada ligado) também devolve nulo: quem chama precisa barrar antes.
     */
    public List<String> escolha() {
        List<String> ligados = new ArrayList<>();
        for (Bloco b : itens) if (b.ligado) ligados.add(b.id);
        List<String> padrao = new ArrayList<>();
        for (Bloco b : ordemDoCatalogo()) if (b.padrao) padrao.add(b.id);
        return ligados.isEmpty() || ligados.equals(padrao) ? null : ligados;
    }

    private List<Bloco> ordemDoCatalogo() {
        List<Bloco> copia = new ArrayList<>(itens);
        copia.sort((a, b) -> Integer.compare(a.posicaoNoCatalogo, b.posicaoNoCatalogo));
        return copia;
    }

    private static String texto(JsonObject o, String chave) {
        return o.has(chave) && o.get(chave).isJsonPrimitive() ? o.get(chave).getAsString() : "";
    }
}
