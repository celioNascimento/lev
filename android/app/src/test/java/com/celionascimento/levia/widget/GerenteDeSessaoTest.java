package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

public class GerenteDeSessaoTest {

    private static final long AGORA = 10_000_000L;

    private final Falsos.CofreEmMemoria cofre = new Falsos.CofreEmMemoria();
    private final Falsos.HttpFalso http = new Falsos.HttpFalso();
    private final GerenteDeSessao gerente = new GerenteDeSessao(cofre, new AuthSupabase(http, "https://abc.supabase.co", "k", () -> AGORA), () -> AGORA);

    private void guarda(String acesso, String renovacao, long expiraEm) {
        gerente.salvar(new Sessao(acesso, renovacao, expiraEm));
    }

    @Test
    public void semSessaoPedeParaConectar() {
        assertFalse(gerente.temSessao());
        try {
            gerente.tokenValido();
            fail();
        } catch (ErroDeWidget e) {
            assertEquals(ErroDeWidget.Tipo.SESSAO_EXPIRADA, e.tipo);
        }
    }

    @Test
    public void tokenAindaValidoNaoChamaARede() throws Exception {
        guarda("a1", "r1", AGORA + 10 * 60_000);
        assertEquals("a1", gerente.tokenValido());
        assertTrue(http.chamadas.isEmpty());
    }

    @Test
    public void tokenPertoDeVencerRenovaEGuardaOTokenNovo() throws Exception {
        guarda("a1", "r1", AGORA + 30_000);
        http.responde(200, Falsos.sessaoJson("a2", "r2", 3600));
        assertEquals("a2", gerente.tokenValido());
        Sessao guardada = Sessao.deJson(cofre.ler());
        assertEquals("a2", guardada.tokenDeAcesso);
        assertEquals("r2", guardada.tokenDeRenovacao);
        assertEquals(AGORA + 3_600_000L, guardada.expiraEmMs);
    }

    @Test
    public void renovacaoRecusadaApagaASessao() {
        guarda("a1", "r1", AGORA - 1);
        http.responde(400, "{\"error\":\"invalid_grant\"}");
        try {
            gerente.tokenValido();
            fail();
        } catch (ErroDeWidget e) {
            assertEquals(ErroDeWidget.Tipo.SESSAO_EXPIRADA, e.tipo);
        }
        assertNull(cofre.ler());
    }

    @Test
    public void semRedeNaRenovacaoMantemASessao() {
        guarda("a1", "r1", AGORA - 1);
        http.cai();
        try {
            gerente.tokenValido();
            fail();
        } catch (ErroDeWidget e) {
            assertEquals(ErroDeWidget.Tipo.REDE, e.tipo);
        }
        assertNotNull(cofre.ler());
        guarda("a1", "r1", AGORA - 1);
        http.responde(503, "{}");
        try {
            gerente.tokenValido();
            fail();
        } catch (ErroDeWidget e) {
            assertEquals(ErroDeWidget.Tipo.SERVIDOR, e.tipo);
        }
        assertNotNull(cofre.ler());
    }

    @Test
    public void renovarSeAindaForEsteNaoGastaOutroTokenQuandoOutraChamadaJaRenovou() throws Exception {
        guarda("novo", "r2", AGORA + 600_000);
        assertEquals("novo", gerente.renovarSeAindaForEste("velho"));
        assertTrue(http.chamadas.isEmpty());
    }

    @Test
    public void renovarSeAindaForEsteRenovaQuandoORecusadoEOAtual() throws Exception {
        guarda("a1", "r1", AGORA + 600_000);
        http.responde(200, Falsos.sessaoJson("a2", "r2", 3600));
        assertEquals("a2", gerente.renovarSeAindaForEste("a1"));
    }

    @Test
    public void desconectarApagaLocalmenteMesmoSemRede() {
        guarda("a1", "r1", AGORA + 600_000);
        http.cai();
        gerente.desconectar();
        assertNull(cofre.ler());
        assertEquals("https://abc.supabase.co/auth/v1/logout?scope=local", http.chamadas.get(0).url);
        assertEquals("Bearer a1", http.chamadas.get(0).cabecalhos.get("Authorization"));
    }

    @Test
    public void conteudoCorrompidoNoCofreViraSemSessaoEELimpa() {
        cofre.guardar("lixo");
        assertFalse(gerente.temSessao());
        assertNull(cofre.ler());
    }

    @Test
    public void descartarApagaSoLocalSemChamarOServidor() {
        guarda("a1", "r1", AGORA + 600_000);
        gerente.descartar();
        assertNull(cofre.ler());
        assertFalse(gerente.temSessao());
        assertTrue(http.chamadas.isEmpty());
    }
}
