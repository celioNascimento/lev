package com.celionascimento.levia.widget;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

/**
 * De onde o widget tira os dados: lê do servidor, guarda a última leitura boa (cifrada, no {@link Cofre}) e a devolve quando
 * a rede falha. Sem sessão, não mostra dado nenhum, nem o que ficou no cache.
 */
public final class FonteDoWidget {
    private final ClienteWidget cliente;
    private final GerenteDeSessao sessao;
    private final Cofre cache;

    public FonteDoWidget(ClienteWidget cliente, GerenteDeSessao sessao, Cofre cache) {
        this.cliente = cliente;
        this.sessao = sessao;
        this.cache = cache;
    }

    /** Vai ao servidor. Sucesso substitui o cache; falha devolve o cache junto com o motivo. */
    public Leitura atualizar(ClienteWidget.Opcoes opcoes) {
        if (!sessao.temSessao()) {
            limpar();
            return Leitura.falhou(ErroDeWidget.Tipo.SESSAO_EXPIRADA, null);
        }
        try {
            JsonObject payload = cliente.buscar(opcoes);
            cache.guardar(payload.toString());
            return Leitura.nova(payload);
        } catch (ErroDeWidget e) {
            // Sessão encerrada pelo servidor ou conta bloqueada: dado antigo não deve continuar na tela.
            if (e.tipo == ErroDeWidget.Tipo.SESSAO_EXPIRADA || e.tipo == ErroDeWidget.Tipo.ACESSO_BLOQUEADO) limpar();
            return Leitura.falhou(e.tipo, e.tipo == ErroDeWidget.Tipo.SESSAO_EXPIRADA || e.tipo == ErroDeWidget.Tipo.ACESSO_BLOQUEADO ? null : lerCache());
        }
    }

    /** Sem rede: só o que está guardado. Serve para redesenhar quando a pessoa muda o tamanho do widget. */
    public Leitura doCache() {
        if (!sessao.temSessao()) {
            limpar();
            return Leitura.falhou(ErroDeWidget.Tipo.SESSAO_EXPIRADA, null);
        }
        return Leitura.doCache(lerCache());
    }

    public void limpar() {
        cache.apagar();
    }

    private JsonObject lerCache() {
        String texto = cache.ler();
        if (texto == null) return null;
        try {
            return JsonParser.parseString(texto).getAsJsonObject();
        } catch (RuntimeException e) {
            cache.apagar();
            return null;
        }
    }
}
