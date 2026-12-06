package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class FonteDoWidgetTest {

    private static final long AGORA = 10_000_000L;

    private final Falsos.CofreEmMemoria cofre = new Falsos.CofreEmMemoria();
    private final Falsos.CofreEmMemoria cache = new Falsos.CofreEmMemoria();
    private final Falsos.HttpFalso http = new Falsos.HttpFalso();
    private final GerenteDeSessao gerente = new GerenteDeSessao(cofre, new AuthSupabase(http, "https://abc.supabase.co", "k", () -> AGORA), () -> AGORA);
    private final FonteDoWidget fonte = new FonteDoWidget(new ClienteWidget(http, gerente, "https://levia.exemplo.com"), gerente, cache);

    private void conectado() {
        gerente.salvar(new Sessao("a1", "r1", AGORA + 600_000));
    }

    @Test
    public void leituraBoaVaiParaOCache() {
        conectado();
        http.responde(200, "{\"versao\":1,\"urgentes\":[]}");
        Leitura l = fonte.atualizar(ClienteWidget.Opcoes.padrao());
        assertNull(l.erro);
        assertNotNull(cache.ler());
        assertEquals(1, fonte.doCache().payload.get("versao").getAsInt());
    }

    @Test
    public void semRedeDevolveOCacheComOMotivo() {
        conectado();
        http.responde(200, "{\"versao\":1}").cai();
        fonte.atualizar(ClienteWidget.Opcoes.padrao());
        Leitura l = fonte.atualizar(ClienteWidget.Opcoes.padrao());
        assertEquals(ErroDeWidget.Tipo.REDE, l.erro);
        assertNotNull(l.payload);
        assertTrue(l.doCache);
    }

    @Test
    public void semSessaoNaoMostraNemOCacheEOLimpa() {
        cache.guardar("{\"versao\":1}");
        Leitura l = fonte.doCache();
        assertEquals(ErroDeWidget.Tipo.SESSAO_EXPIRADA, l.erro);
        assertNull(l.payload);
        assertNull(cache.ler());
    }

    @Test
    public void sessaoEncerradaOuContaBloqueadaApagaOCache() {
        conectado();
        http.responde(200, "{\"versao\":1}");
        fonte.atualizar(ClienteWidget.Opcoes.padrao());
        http.responde(403, "{}");
        Leitura l = fonte.atualizar(ClienteWidget.Opcoes.padrao());
        assertEquals(ErroDeWidget.Tipo.ACESSO_BLOQUEADO, l.erro);
        assertNull(l.payload);
        assertNull(cache.ler());
    }

    @Test
    public void cacheCorrompidoViraSemDado() {
        conectado();
        cache.guardar("lixo");
        Leitura l = fonte.doCache();
        assertNull(l.payload);
        assertNull(cache.ler());
    }

    @Test
    public void aparelhoDesconectadoPeloSiteLimpaOCacheENaoMostraDadoAntigo() {
        conectado();
        http.responde(200, "{\"versao\":1}").responde(403, "{\"erro\":\"aparelho-desconectado\"}");
        fonte.atualizar(ClienteWidget.Opcoes.padrao());
        assertNotNull(cache.ler());
        Leitura l = fonte.atualizar(ClienteWidget.Opcoes.padrao());
        assertEquals(ErroDeWidget.Tipo.APARELHO_DESCONECTADO, l.erro);
        assertNull(l.payload);
        assertNull(cache.ler());
    }
}
