package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.celionascimento.levia.widget.ModeloDoWidget.Acao;
import com.celionascimento.levia.widget.ModeloDoWidget.Tamanho;
import com.celionascimento.levia.widget.ModeloDoWidget.Tom;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.time.ZoneId;
import org.junit.Test;

public class ModeloDoWidgetTest {

    private static final ZoneId SP = ZoneId.of("America/Sao_Paulo");

    private static JsonObject json(String s) {
        return JsonParser.parseString(s).getAsJsonObject();
    }

    private static String item(String id, String quando, String tom, String href) {
        return "{\"id\":\"" + id + "\",\"titulo\":\"T" + id + "\",\"detalhe\":\"D" + id + "\",\"quando\":\"" + quando + "\",\"tom\":" + (tom == null ? "null" : "\"" + tom + "\"") + ",\"href\":\"" + href + "\"}";
    }

    private static final String COMPLETO = "{\"versao\":1,\"geradoEm\":\"2026-12-06T17:30:00Z\","
            + "\"faixa\":{\"titulo\":\"2 vencidas\",\"detalhe\":\"Luz e água\"},"
            + "\"fichas\":[{\"rotulo\":\"Contas\",\"valor\":\"R$ 100,00\",\"tom\":null,\"href\":\"/contas\"},{\"rotulo\":\"Fatura\",\"valor\":\"R$ 200,00\",\"tom\":\"ruim\",\"href\":\"/contas/cartao\"},{\"rotulo\":\"Extra\",\"valor\":\"R$ 1\",\"tom\":null,\"href\":\"/x\"}],"
            + "\"cartoes\":[{\"id\":\"lista-de-compras\",\"titulo\":\"Lista de compras\",\"linhas\":[{\"rotulo\":\"Mercado\",\"descricao\":\"5 itens\",\"valor\":null,\"aviso\":null,\"href\":\"/lista\"}]},"
            + "{\"id\":\"veiculos\",\"titulo\":\"Veículos\",\"linhas\":[{\"rotulo\":\"Civic\",\"descricao\":null,\"valor\":\"ABC1D23\",\"aviso\":\"1 pede atenção\",\"href\":\"/veiculos\"}]}],"
            + "\"urgentes\":[" + item("1", "Atrasado 2 dias", "ruim", "/contas/1") + "," + item("2", "Hoje", "atencao", "/contas/2") + "," + item("3", "Amanhã", null, "/contas/3") + "," + item("4", "Sexta", null, "/contas/4") + "," + item("5", "Sábado", null, "/contas/5") + "],"
            + "\"proximos\":[" + item("9", "Dom", null, "/p/9") + "],\"escondidos\":0}";

    @Test
    public void tamanhoPelaMedidaDoAparelho() {
        assertEquals(Tamanho.PEQUENO, Tamanho.deMinimosDp(250, 60));
        assertEquals(Tamanho.PEQUENO, Tamanho.deMinimosDp(110, 150));
        assertEquals(Tamanho.MEDIO, Tamanho.deMinimosDp(250, 110));
        assertEquals(Tamanho.MEDIO, Tamanho.deMinimosDp(250, 180));
        assertEquals(Tamanho.GRANDE, Tamanho.deMinimosDp(250, 250));
    }

    @Test
    public void pequenoMostraFaixaEContagem() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json(COMPLETO)), Tamanho.PEQUENO, SP);
        assertEquals("2 vencidas", m.titulo);
        assertEquals("5 itens pedem atenção", m.detalhe);
        assertTrue(m.linhas.isEmpty());
        assertEquals("Atualizado 14:30", m.rodape);
    }

    @Test
    public void pequenoSemUrgenteDizTudoEmDia() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json("{\"versao\":1,\"faixa\":null,\"urgentes\":[],\"proximos\":[]}")), Tamanho.PEQUENO, SP);
        assertEquals("Tudo em dia", m.titulo);
        assertEquals("Nada urgente", m.detalhe);
    }

    @Test
    public void medioMostraFaixaETresMaisUrgentes() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json(COMPLETO)), Tamanho.MEDIO, SP);
        assertEquals("Luz e água", m.detalhe);
        assertEquals(3, m.linhas.size());
        assertEquals("T1", m.linhas.get(0).esquerda);
        assertEquals("Atrasado 2 dias", m.linhas.get(0).direita);
        assertEquals(Tom.RUIM, m.linhas.get(0).tom);
        assertEquals(Tom.ATENCAO, m.linhas.get(1).tom);
        assertEquals("/contas/1", m.linhas.get(0).href);
    }

    @Test
    public void medioSemUrgenteUsaOsProximos() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json("{\"versao\":1,\"faixa\":null,\"urgentes\":[],\"proximos\":[" + item("9", "Dom", null, "/p/9") + "]}")), Tamanho.MEDIO, SP);
        assertEquals(1, m.linhas.size());
        assertEquals("T9", m.linhas.get(0).esquerda);
    }

    @Test
    public void grandeJuntaFichasUrgentesECartoesAteOLimite() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json(COMPLETO)), Tamanho.GRANDE, SP);
        // 2 fichas + 4 urgentes + 2 cartões = 8
        assertEquals(8, m.linhas.size());
        assertEquals("Contas", m.linhas.get(0).esquerda);
        assertEquals("R$ 100,00", m.linhas.get(0).direita);
        assertEquals(Tom.RUIM, m.linhas.get(1).tom);
        assertEquals("T1", m.linhas.get(2).esquerda);
        assertEquals("T4", m.linhas.get(5).esquerda);
        assertEquals("Lista de compras", m.linhas.get(6).esquerda);
        assertEquals("Mercado · 5 itens", m.linhas.get(6).detalhe);
        assertEquals("1 pede atenção", m.linhas.get(7).direita);
        assertEquals(Tom.ATENCAO, m.linhas.get(7).tom);
    }

    @Test
    public void grandeSemFichasNemCartoesDaMaisEspacoAosUrgentes() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json("{\"versao\":1,\"faixa\":null,\"fichas\":[],\"cartoes\":[],\"urgentes\":[" + item("1", "Hoje", null, "/a") + "],\"proximos\":[]}")), Tamanho.GRANDE, SP);
        assertEquals(1, m.linhas.size());
    }

    @Test
    public void hrefPerigosoViraLinhaSemToque() {
        for (String ruim : new String[] {"//evil.com/x", "https://evil.com", "contas", "/a b", "/a\\\\b", ""}) {
            ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json("{\"versao\":1,\"urgentes\":[" + item("1", "Hoje", null, ruim) + "]}")), Tamanho.MEDIO, SP);
            assertNull("href: " + ruim, m.linhas.get(0).href);
        }
    }

    @Test
    public void semSessaoPedeParaConectarMesmoComDado() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.SESSAO_EXPIRADA, json(COMPLETO)), Tamanho.GRANDE, SP);
        assertEquals("Widget desconectado", m.titulo);
        assertEquals(Acao.RECONECTAR, m.acao);
        assertTrue(m.linhas.isEmpty());
    }

    @Test
    public void contaBloqueadaEVersaoNovaAbremOApp() {
        assertEquals(Acao.ABRIR_APP, ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.ACESSO_BLOQUEADO, null), Tamanho.MEDIO, SP).acao);
        assertEquals("Atualize o Levia", ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.VERSAO_NOVA, null), Tamanho.MEDIO, SP).titulo);
    }

    @Test
    public void semRedeMostraOCacheComAviso() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.REDE, json(COMPLETO)), Tamanho.MEDIO, SP);
        assertEquals("Sem conexão · dados de 14:30", m.rodape);
        assertEquals(3, m.linhas.size());
        assertEquals("Não atualizou · dados de 14:30", ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.SERVIDOR, json(COMPLETO)), Tamanho.MEDIO, SP).rodape);
    }

    @Test
    public void semDadoNenhumMostraCarregandoOuTentandoDeNovo() {
        assertEquals("Carregando...", ModeloDoWidget.montar(Leitura.doCache(null), Tamanho.MEDIO, SP).detalhe);
        assertEquals("Sem dados ainda. Vou tentar de novo.", ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.REDE, null), Tamanho.MEDIO, SP).detalhe);
    }

    @Test
    public void payloadEstranhoNaoQuebra() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.nova(json("{\"versao\":1,\"faixa\":7,\"urgentes\":[1,\"x\",null],\"fichas\":\"a\",\"cartoes\":[{\"linhas\":5}],\"geradoEm\":\"lixo\"}")), Tamanho.GRANDE, SP);
        assertEquals("Tudo em dia", m.titulo);
        assertTrue(m.linhas.isEmpty());
        assertEquals("", m.rodape);
    }

    @Test
    public void aparelhoDesconectadoPeloSitePedeParaConectar() {
        ModeloDoWidget m = ModeloDoWidget.montar(Leitura.falhou(ErroDeWidget.Tipo.APARELHO_DESCONECTADO, null), Tamanho.MEDIO, SP);
        assertEquals("Widget desconectado", m.titulo);
        assertEquals(Acao.RECONECTAR, m.acao);
    }
}
