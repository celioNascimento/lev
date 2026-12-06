package com.celionascimento.levia.widget;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Decide o que o widget desenha em cada tamanho. Puro: recebe a leitura e devolve linhas prontas; quem desenha (RemoteViews)
 * só copia. Regras (combinadas com o Célio em 06/12):
 * PEQUENO = faixa do dia + quantos itens pedem atenção; MÉDIO = faixa + os 3 mais urgentes;
 * GRANDE = faixa + fichas do resumo + urgentes + cartões, os que couberem em {@link #LINHAS_DO_GRANDE}.
 */
public final class ModeloDoWidget {

    public static final int LINHAS_DO_MEDIO = 3;
    public static final int LINHAS_DO_GRANDE = 8;

    public enum Tamanho {
        PEQUENO, MEDIO, GRANDE;

        /** Pelo tamanho que o aparelho informa (dp): uma célula de altura ou duas de largura é pequeno; a partir de ~4 de altura, grande. */
        public static Tamanho deMinimosDp(int larguraDp, int alturaDp) {
            if (alturaDp < 100 || larguraDp < 150) return PEQUENO;
            if (alturaDp < 220) return MEDIO;
            return GRANDE;
        }
    }

    public enum Tom { NENHUM, ATENCAO, RUIM }

    /** O que tocar no widget faz. */
    public enum Acao { ABRIR_APP, RECONECTAR }

    public static final class Linha {
        public final String esquerda;
        public final String direita;
        public final String detalhe;
        public final Tom tom;
        /** Caminho dentro do app (começa com "/"); nulo = só informativa. */
        public final String href;

        Linha(String esquerda, String direita, String detalhe, Tom tom, String href) {
            this.esquerda = esquerda;
            this.direita = direita;
            this.detalhe = detalhe;
            this.tom = tom;
            this.href = href;
        }
    }

    public final String titulo;
    public final String detalhe;
    public final String rodape;
    public final Acao acao;
    public final List<Linha> linhas;

    private ModeloDoWidget(String titulo, String detalhe, String rodape, Acao acao, List<Linha> linhas) {
        this.titulo = titulo;
        this.detalhe = detalhe;
        this.rodape = rodape;
        this.acao = acao;
        this.linhas = linhas;
    }

    // Só caminhos do próprio site: começa com uma barra, sem "//" (outro host), sem espaço nem controle. O app ainda confere de novo (lib/native/link.ts).
    private static final Pattern CAMINHO_SEGURO = Pattern.compile("^/(?!/)[^\\s\\\\]*$");

    public static ModeloDoWidget montar(Leitura leitura, Tamanho tamanho, ZoneId zona) {
        ErroDeWidget.Tipo erro = leitura.erro;
        if (erro == ErroDeWidget.Tipo.SESSAO_EXPIRADA || erro == ErroDeWidget.Tipo.APARELHO_DESCONECTADO) return aviso("Widget desconectado", "Toque para conectar", Acao.RECONECTAR);
        if (erro == ErroDeWidget.Tipo.NAO_CONFIGURADO) return aviso("Widget sem configuração", "Toque para ver o que falta", Acao.RECONECTAR);
        if (erro == ErroDeWidget.Tipo.ACESSO_BLOQUEADO) return aviso("Widget indisponível", erro.mensagem, Acao.ABRIR_APP);
        if (erro == ErroDeWidget.Tipo.VERSAO_NOVA) return aviso("Atualize o Levia", erro.mensagem, Acao.ABRIR_APP);
        if (leitura.payload == null) {
            return aviso("Levia", erro == null ? "Carregando..." : "Sem dados ainda. Vou tentar de novo.", Acao.ABRIR_APP);
        }
        JsonObject p = leitura.payload;
        String hora = hora(texto(p, "geradoEm"), zona);
        String rodape = erro == null && !leitura.doCache
                ? (hora.isEmpty() ? "" : "Atualizado " + hora)
                : (erro == ErroDeWidget.Tipo.REDE ? "Sem conexão" : "Não atualizou") + (hora.isEmpty() ? "" : " · dados de " + hora);

        JsonArray urgentes = lista(p, "urgentes");
        JsonArray proximos = lista(p, "proximos");
        JsonObject faixa = p.has("faixa") && p.get("faixa").isJsonObject() ? p.getAsJsonObject("faixa") : null;
        String titulo = faixa == null ? "Tudo em dia" : texto(faixa, "titulo");
        String detalhe = faixa == null ? "Nada urgente hoje" : texto(faixa, "detalhe");

        if (tamanho == Tamanho.PEQUENO) {
            int n = urgentes.size();
            String contagem = n == 0 ? "Nada urgente" : n + (n == 1 ? " item pede atenção" : " itens pedem atenção");
            return new ModeloDoWidget(titulo, contagem, rodape, Acao.ABRIR_APP, new ArrayList<>());
        }

        List<Linha> linhas = new ArrayList<>();
        JsonArray itens = urgentes.size() > 0 ? urgentes : proximos;
        if (tamanho == Tamanho.MEDIO) {
            acrescentarItens(linhas, itens, LINHAS_DO_MEDIO);
        } else {
            JsonArray fichas = lista(p, "fichas");
            for (int i = 0; i < fichas.size() && i < 2; i++) {
                JsonObject f = fichas.get(i).getAsJsonObject();
                linhas.add(new Linha(texto(f, "rotulo"), texto(f, "valor"), "", "ruim".equals(texto(f, "tom")) ? Tom.RUIM : Tom.NENHUM, caminho(texto(f, "href"))));
            }
            acrescentarItens(linhas, itens, Math.min(4, LINHAS_DO_GRANDE - linhas.size()));
            JsonArray cartoes = lista(p, "cartoes");
            for (int i = 0; i < cartoes.size() && linhas.size() < LINHAS_DO_GRANDE; i++) {
                JsonObject c = cartoes.get(i).getAsJsonObject();
                JsonArray cl = lista(c, "linhas");
                if (cl.size() == 0) continue;
                JsonObject primeira = cl.get(0).getAsJsonObject();
                String descricao = texto(primeira, "descricao");
                String aviso = texto(primeira, "aviso");
                String valor = texto(primeira, "valor");
                linhas.add(new Linha(texto(c, "titulo"), !aviso.isEmpty() ? aviso : valor,
                        texto(primeira, "rotulo") + (descricao.isEmpty() ? "" : " · " + descricao), aviso.isEmpty() ? Tom.NENHUM : Tom.ATENCAO, caminho(texto(primeira, "href"))));
            }
        }
        return new ModeloDoWidget(titulo, detalhe, rodape, Acao.ABRIR_APP, linhas);
    }

    private static ModeloDoWidget aviso(String titulo, String detalhe, Acao acao) {
        return new ModeloDoWidget(titulo, detalhe, "", acao, new ArrayList<>());
    }

    private static void acrescentarItens(List<Linha> linhas, JsonArray itens, int limite) {
        for (int i = 0; i < itens.size() && i < limite; i++) {
            JsonObject it = itens.get(i).getAsJsonObject();
            String tom = texto(it, "tom");
            linhas.add(new Linha(texto(it, "titulo"), texto(it, "quando"), texto(it, "detalhe"),
                    "ruim".equals(tom) ? Tom.RUIM : "atencao".equals(tom) ? Tom.ATENCAO : Tom.NENHUM, caminho(texto(it, "href"))));
        }
    }

    /** Devolve o caminho se for seguro, senão nulo (a linha fica sem toque em vez de abrir algo estranho). */
    static String caminho(String href) {
        return href != null && href.length() <= 300 && CAMINHO_SEGURO.matcher(href).matches() ? href : null;
    }

    static String hora(String iso, ZoneId zona) {
        if (iso.isEmpty()) return "";
        try {
            return DateTimeFormatter.ofPattern("HH:mm").withZone(zona).format(Instant.parse(iso));
        } catch (RuntimeException e) {
            return "";
        }
    }

    private static JsonArray lista(JsonObject o, String chave) {
        if (!o.has(chave) || !o.get(chave).isJsonArray()) return new JsonArray();
        JsonArray limpa = new JsonArray();
        for (JsonElement el : o.getAsJsonArray(chave)) if (el.isJsonObject()) limpa.add(el);
        return limpa;
    }

    private static String texto(JsonObject o, String chave) {
        return o.has(chave) && o.get(chave).isJsonPrimitive() ? o.get(chave).getAsString() : "";
    }
}
