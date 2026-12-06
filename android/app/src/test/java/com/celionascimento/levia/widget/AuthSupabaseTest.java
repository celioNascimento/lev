package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

public class AuthSupabaseTest {

    private static final String ID_FATOR = "11111111-2222-3333-4444-555555555555";
    private static final long AGORA = 1_000_000L;

    private AuthSupabase auth(Falsos.HttpFalso http) {
        return new AuthSupabase(http, "https://abc.supabase.co/", "chave-publicavel", () -> AGORA);
    }

    private interface Acao {
        void rodar() throws ErroDeWidget;
    }

    private static void falhaCom(ErroDeWidget.Tipo esperado, Acao acao) {
        try {
            acao.rodar();
            fail("deveria falhar com " + esperado);
        } catch (ErroDeWidget e) {
            assertEquals(esperado, e.tipo);
        }
    }

    private static String respostaDeEntrada(String fatores) {
        return "{\"access_token\":\"" + Falsos.jwt("aal1") + "\",\"refresh_token\":\"r1\",\"expires_in\":3600,\"user\":{\"factors\":" + fatores + "}}";
    }

    @Test
    public void entrarDevolveSessaoEFatoresTotpVerificados() throws Exception {
        Falsos.HttpFalso http = new Falsos.HttpFalso().responde(200, respostaDeEntrada(
                "[{\"id\":\"" + ID_FATOR + "\",\"factor_type\":\"totp\",\"status\":\"verified\"},"
                        + "{\"id\":\"99999999-2222-3333-4444-555555555555\",\"factor_type\":\"totp\",\"status\":\"unverified\"},"
                        + "{\"id\":\"88888888-2222-3333-4444-555555555555\",\"factor_type\":\"phone\",\"status\":\"verified\"}]"));
        AuthSupabase.Entrada e = auth(http).entrar("a@b.com", "segredo");
        assertEquals(1, e.fatoresTotp.size());
        assertEquals(ID_FATOR, e.fatoresTotp.get(0));
        assertEquals("r1", e.sessao.tokenDeRenovacao);
        assertEquals(AGORA + 3_600_000L, e.sessao.expiraEmMs);
        Falsos.Chamada c = http.chamadas.get(0);
        assertEquals("https://abc.supabase.co/auth/v1/token?grant_type=password", c.url);
        assertEquals("chave-publicavel", c.cabecalhos.get("apikey"));
    }

    @Test
    public void entrarSemFatoresDevolveListaVazia() throws Exception {
        Falsos.HttpFalso http = new Falsos.HttpFalso().responde(200, "{\"access_token\":\"a\",\"refresh_token\":\"r\",\"expires_in\":60,\"user\":{}}");
        assertTrue(auth(http).entrar("a@b.com", "s").fatoresTotp.isEmpty());
    }

    @Test
    public void ignoraFatorComIdEstranho() throws Exception {
        Falsos.HttpFalso http = new Falsos.HttpFalso().responde(200, respostaDeEntrada("[{\"id\":\"../admin\",\"factor_type\":\"totp\",\"status\":\"verified\"}]"));
        assertTrue(auth(http).entrar("a@b.com", "s").fatoresTotp.isEmpty());
    }

    @Test
    public void senhaErradaViraCredenciaisInvalidas() {
        falhaCom(ErroDeWidget.Tipo.CREDENCIAIS_INVALIDAS, () -> auth(new Falsos.HttpFalso().responde(400, "{}")).entrar("a@b.com", "x"));
    }

    @Test
    public void muitasTentativasViramLimite() {
        falhaCom(ErroDeWidget.Tipo.LIMITE, () -> auth(new Falsos.HttpFalso().responde(429, "{}")).entrar("a@b.com", "x"));
    }

    @Test
    public void semRedeViraRede() {
        falhaCom(ErroDeWidget.Tipo.REDE, () -> auth(new Falsos.HttpFalso().cai()).entrar("a@b.com", "x"));
    }

    @Test
    public void respostaSemTokensViraServidor() {
        falhaCom(ErroDeWidget.Tipo.SERVIDOR, () -> auth(new Falsos.HttpFalso().responde(200, "{\"user\":{}}")).entrar("a@b.com", "x"));
        falhaCom(ErroDeWidget.Tipo.SERVIDOR, () -> auth(new Falsos.HttpFalso().responde(200, "isto não é json")).entrar("a@b.com", "x"));
    }

    @Test
    public void confirmarCodigoTrocaPorSessaoAal2() throws Exception {
        Falsos.HttpFalso http = new Falsos.HttpFalso()
                .responde(200, "{\"id\":\"desafio-123456\"}")
                .responde(200, Falsos.sessaoJson(Falsos.jwt("aal2"), "r2", 3600));
        Sessao semCodigo = new Sessao(Falsos.jwt("aal1"), "r1", AGORA + 1000);
        Sessao com = auth(http).confirmarCodigo(semCodigo, ID_FATOR, "123456");
        assertEquals("r2", com.tokenDeRenovacao);
        assertEquals("https://abc.supabase.co/auth/v1/factors/" + ID_FATOR + "/challenge", http.chamadas.get(0).url);
        assertEquals("Bearer " + semCodigo.tokenDeAcesso, http.chamadas.get(0).cabecalhos.get("Authorization"));
        assertTrue(http.chamadas.get(1).corpo.contains("\"challenge_id\":\"desafio-123456\""));
        assertTrue(http.chamadas.get(1).corpo.contains("\"code\":\"123456\""));
    }

    @Test
    public void codigoErradoViraCodigoInvalido() {
        Falsos.HttpFalso http = new Falsos.HttpFalso().responde(200, "{\"id\":\"desafio-123456\"}").responde(400, "{}");
        falhaCom(ErroDeWidget.Tipo.CODIGO_INVALIDO, () -> auth(http).confirmarCodigo(new Sessao("a", "r", 1), ID_FATOR, "000000"));
    }

    @Test
    public void recusaSessaoQueNaoVoltouComoAal2() {
        Falsos.HttpFalso http = new Falsos.HttpFalso()
                .responde(200, "{\"id\":\"desafio-123456\"}")
                .responde(200, Falsos.sessaoJson(Falsos.jwt("aal1"), "r2", 3600));
        falhaCom(ErroDeWidget.Tipo.SEM_SEGUNDO_FATOR, () -> auth(http).confirmarCodigo(new Sessao("a", "r", 1), ID_FATOR, "123456"));
    }

    @Test
    public void recusaFatorComIdPerigosoSemChamarARede() {
        Falsos.HttpFalso http = new Falsos.HttpFalso();
        falhaCom(ErroDeWidget.Tipo.SEM_SEGUNDO_FATOR, () -> auth(http).confirmarCodigo(new Sessao("a", "r", 1), "../../x", "123456"));
        assertTrue(http.chamadas.isEmpty());
    }

    @Test
    public void renovarDevolveSessaoNova() throws Exception {
        Falsos.HttpFalso http = new Falsos.HttpFalso().responde(200, Falsos.sessaoJson("novo", "r3", 100));
        Sessao s = auth(http).renovar("r2");
        assertEquals("novo", s.tokenDeAcesso);
        assertEquals("https://abc.supabase.co/auth/v1/token?grant_type=refresh_token", http.chamadas.get(0).url);
        assertTrue(http.chamadas.get(0).corpo.contains("\"refresh_token\":\"r2\""));
    }

    @Test
    public void renovacaoRecusadaViraSessaoExpiradaMasFalhaTemporariaNao() {
        falhaCom(ErroDeWidget.Tipo.SESSAO_EXPIRADA, () -> auth(new Falsos.HttpFalso().responde(400, "{}")).renovar("r"));
        falhaCom(ErroDeWidget.Tipo.SERVIDOR, () -> auth(new Falsos.HttpFalso().responde(503, "{}")).renovar("r"));
        falhaCom(ErroDeWidget.Tipo.REDE, () -> auth(new Falsos.HttpFalso().cai()).renovar("r"));
    }

    @Test
    public void sairNuncaLancaErro() {
        Falsos.HttpFalso http = new Falsos.HttpFalso().cai();
        auth(http).sair("token");
        assertEquals("https://abc.supabase.co/auth/v1/logout?scope=local", http.chamadas.get(0).url);
    }

    @Test
    public void naoAceitaSupabaseSemHttpsOuSemChave() {
        try {
            new AuthSupabase(new Falsos.HttpFalso(), "http://abc.supabase.co", "k", () -> 0);
            fail();
        } catch (IllegalArgumentException esperado) {
            assertFalse(esperado.getMessage().isEmpty());
        }
        try {
            new AuthSupabase(new Falsos.HttpFalso(), "https://abc.supabase.co", "", () -> 0);
            fail();
        } catch (IllegalArgumentException esperado) {
            assertFalse(esperado.getMessage().isEmpty());
        }
    }
}
