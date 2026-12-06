package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import com.google.gson.JsonObject;
import java.util.Arrays;
import org.junit.Test;

public class ClienteWidgetTest {

    private static final long AGORA = 10_000_000L;

    private final Falsos.CofreEmMemoria cofre = new Falsos.CofreEmMemoria();
    private final Falsos.HttpFalso http = new Falsos.HttpFalso();
    private final GerenteDeSessao gerente = new GerenteDeSessao(cofre, new AuthSupabase(http, "https://abc.supabase.co", "k", () -> AGORA), () -> AGORA);
    private final ClienteWidget cliente = new ClienteWidget(http, gerente, "https://levia.exemplo.com/");

    private void conectado() {
        gerente.salvar(new Sessao("a1", "r1", AGORA + 600_000));
    }

    private void falhaCom(ErroDeWidget.Tipo esperado) {
        try {
            cliente.buscar(ClienteWidget.Opcoes.padrao());
            fail("deveria falhar com " + esperado);
        } catch (ErroDeWidget e) {
            assertEquals(esperado, e.tipo);
        }
    }

    @Test
    public void leOPayloadComOTokenNoCabecalho() throws Exception {
        conectado();
        http.responde(200, "{\"versao\":1,\"urgentes\":[]}");
        JsonObject p = cliente.buscar(ClienteWidget.Opcoes.padrao());
        assertEquals(1, p.get("versao").getAsInt());
        assertEquals("https://levia.exemplo.com/api/widget", http.chamadas.get(0).url);
        assertEquals("Bearer a1", http.chamadas.get(0).cabecalhos.get("Authorization"));
    }

    @Test
    public void montaAsOpcoesNaConsulta() {
        assertEquals("", ClienteWidget.consulta(ClienteWidget.Opcoes.padrao()));
        assertEquals("?espaco=meu&valores=0&blocos=saldo%2Cfatura", ClienteWidget.consulta(new ClienteWidget.Opcoes("meu", true, Arrays.asList("saldo", "fatura"))));
    }

    @Test
    public void recusadoComUm401RenovaEPedeDeNovo() throws Exception {
        conectado();
        http.responde(401, "{\"erro\":\"sem-login\"}")
                .responde(200, Falsos.sessaoJson("a2", "r2", 3600))
                .responde(200, "{\"versao\":1}");
        assertNotNull(cliente.buscar(ClienteWidget.Opcoes.padrao()));
        assertEquals("Bearer a2", http.chamadas.get(2).cabecalhos.get("Authorization"));
    }

    @Test
    public void umSegundo401DepoisDeRenovarPedeParaReconectarSemApagarASessao() {
        conectado();
        http.responde(401, "{}").responde(200, Falsos.sessaoJson("a2", "r2", 3600)).responde(401, "{}");
        falhaCom(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        assertNotNull(cofre.ler());
    }

    @Test
    public void renovacaoRecusadaApagaESessaoExpirada() {
        conectado();
        http.responde(401, "{}").responde(400, "{}");
        falhaCom(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        assertNull(cofre.ler());
    }

    @Test
    public void contaBloqueadaNaoApagaASessao() {
        conectado();
        http.responde(403, "{\"erro\":\"acesso-bloqueado\"}");
        falhaCom(ErroDeWidget.Tipo.ACESSO_BLOQUEADO);
        assertNotNull(cofre.ler());
    }

    @Test
    public void erroDoServidorELimiteEQuedaDeRede() {
        conectado();
        http.responde(500, "{}");
        falhaCom(ErroDeWidget.Tipo.SERVIDOR);
        http.responde(429, "{}");
        falhaCom(ErroDeWidget.Tipo.LIMITE);
        http.cai();
        falhaCom(ErroDeWidget.Tipo.REDE);
        http.responde(302, "");
        falhaCom(ErroDeWidget.Tipo.SERVIDOR);
    }

    @Test
    public void versaoMaisNovaPedeAtualizacaoEVersaoInvalidaEServidor() {
        conectado();
        http.responde(200, "{\"versao\":2}");
        falhaCom(ErroDeWidget.Tipo.VERSAO_NOVA);
        http.responde(200, "{\"urgentes\":[]}");
        falhaCom(ErroDeWidget.Tipo.SERVIDOR);
        http.responde(200, "não é json");
        falhaCom(ErroDeWidget.Tipo.SERVIDOR);
    }

    @Test
    public void semSessaoNaoChamaARede() {
        falhaCom(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        assertTrue(http.chamadas.isEmpty());
    }

    @Test
    public void naoAceitaSiteSemHttps() {
        try {
            new ClienteWidget(http, gerente, "http://levia.exemplo.com");
            fail();
        } catch (IllegalArgumentException esperado) {
            assertTrue(true);
        }
    }

    @Test
    public void aparelhoDesconectadoPeloSiteEsqueceASessaoEPedeParaConectar() {
        conectado();
        http.responde(403, "{\"erro\":\"aparelho-desconectado\"}");
        falhaCom(ErroDeWidget.Tipo.APARELHO_DESCONECTADO);
        assertNull(cofre.ler());
    }

    @Test
    public void contaBloqueadaComOCorpoEstranhoTambemNaoApagaASessao() {
        conectado();
        http.responde(403, "{\"erro\":\"acesso-bloqueado\"}");
        falhaCom(ErroDeWidget.Tipo.ACESSO_BLOQUEADO);
        assertNotNull(cofre.ler());
        http.responde(403, "não é json");
        falhaCom(ErroDeWidget.Tipo.ACESSO_BLOQUEADO);
    }

    @Test
    public void registraOAparelhoComONomeEOModeloEDevolveOsAvisos() throws Exception {
        http.responde(200, "{\"ok\":true,\"avisos\":[\"O aparelho \\\"A\\\" foi desconectado por Ana.\"]}");
        java.util.List<String> avisos = cliente.registrarAparelho("tok", "Celular", "Pixel 8");
        assertEquals(1, avisos.size());
        assertEquals("O aparelho \"A\" foi desconectado por Ana.", avisos.get(0));
        Falsos.Chamada c = http.chamadas.get(0);
        assertEquals("POST", c.metodo);
        assertEquals("https://levia.exemplo.com/api/widget/aparelho", c.url);
        assertEquals("Bearer tok", c.cabecalhos.get("Authorization"));
        assertEquals("{\"nome\":\"Celular\",\"modelo\":\"Pixel 8\"}", c.corpo);
    }

    @Test
    public void registroSemAvisosOuComRespostaEstranhaDaListaVazia() throws Exception {
        http.responde(200, "{\"ok\":true,\"avisos\":[]}");
        assertTrue(cliente.registrarAparelho("tok", "A", null).isEmpty());
        assertEquals("{\"nome\":\"A\"}", http.chamadas.get(0).corpo);
        http.responde(200, "lixo");
        assertTrue(cliente.registrarAparelho("tok", "A", "").isEmpty());
    }

    private void registroFalhaCom(int status, String corpo, ErroDeWidget.Tipo esperado) {
        http.responde(status, corpo);
        try {
            cliente.registrarAparelho("tok", "A", null);
            fail("deveria falhar com " + esperado);
        } catch (ErroDeWidget e) {
            assertEquals(esperado, e.tipo);
        }
    }

    @Test
    public void registroRecusadoViraOErroCerto() {
        registroFalhaCom(409, "{}", ErroDeWidget.Tipo.LIMITE_DE_APARELHOS);
        registroFalhaCom(400, "{}", ErroDeWidget.Tipo.NOME_DO_APARELHO);
        registroFalhaCom(401, "{}", ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        registroFalhaCom(403, "{\"erro\":\"aparelho-desconectado\"}", ErroDeWidget.Tipo.SESSAO_EXPIRADA);
        registroFalhaCom(403, "{\"erro\":\"acesso-bloqueado\"}", ErroDeWidget.Tipo.ACESSO_BLOQUEADO);
        registroFalhaCom(429, "{}", ErroDeWidget.Tipo.LIMITE);
        registroFalhaCom(500, "{}", ErroDeWidget.Tipo.SERVIDOR);
    }

    @Test
    public void registroSemRedeViraErroDeRede() {
        http.cai();
        try {
            cliente.registrarAparelho("tok", "A", null);
            fail();
        } catch (ErroDeWidget e) {
            assertEquals(ErroDeWidget.Tipo.REDE, e.tipo);
        }
    }

    @Test
    public void removerEsteAparelhoUsaODeleteComOTokenDaSessao() throws Exception {
        conectado();
        http.responde(200, "{\"ok\":true}");
        cliente.removerEsteAparelho();
        Falsos.Chamada c = http.chamadas.get(0);
        assertEquals("DELETE", c.metodo);
        assertEquals("https://levia.exemplo.com/api/widget/aparelho", c.url);
        assertEquals("Bearer a1", c.cabecalhos.get("Authorization"));
        assertNull(c.corpo);
    }

    @Test
    public void removerQuandoOServidorJaEncerrouNaoEErro() throws Exception {
        conectado();
        http.responde(401, "{}");
        cliente.removerEsteAparelho();
        http.responde(403, "{}");
        cliente.removerEsteAparelho();
    }
}
