package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;

import com.google.gson.JsonParser;
import org.junit.Test;

public class ResumoDoPayloadTest {

    private static String resumo(String json) {
        return ResumoDoPayload.resumir(JsonParser.parseString(json).getAsJsonObject());
    }

    @Test
    public void resumeFaixaEContagens() {
        assertEquals("Leitura ok.\nFaixa: 2 vencidas - Luz e água\nUrgentes: 2 | Próximos: 1",
                resumo("{\"faixa\":{\"titulo\":\"2 vencidas\",\"detalhe\":\"Luz e água\"},\"urgentes\":[{},{}],\"proximos\":[{}]}"));
    }

    @Test
    public void toleraFaixaNulaECamposFaltando() {
        assertEquals("Leitura ok.\nFaixa: sem faixa\nUrgentes: 0 | Próximos: 0", resumo("{\"faixa\":null}"));
        assertEquals("Leitura ok.\nFaixa:  - \nUrgentes: 0 | Próximos: 0", resumo("{\"faixa\":{}}"));
    }
}
