package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.celionascimento.levia.widget.PreferenciasDoWidget.TamanhoEscolhido;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class PreferenciasDoWidgetTest {

    @Test
    public void padraoNaoMandaNadaAoServidor() {
        PreferenciasDoWidget p = PreferenciasDoWidget.padrao();
        assertEquals("", ClienteWidget.consulta(p.paraOpcoes()));
        assertEquals(ModeloDoWidget.Tamanho.MEDIO, p.tamanhoFinal(ModeloDoWidget.Tamanho.MEDIO));
    }

    @Test
    public void guardaELeDeVolta() {
        Falsos.CofreEmMemoria cofre = new Falsos.CofreEmMemoria();
        new PreferenciasDoWidget("meu", true, Arrays.asList("saldo", "cofre"), TamanhoEscolhido.GRANDE).salvar(cofre);
        PreferenciasDoWidget p = PreferenciasDoWidget.ler(cofre);
        assertEquals("meu", p.espaco);
        assertTrue(p.esconderValores);
        assertEquals(Arrays.asList("saldo", "cofre"), p.blocos);
        assertEquals(TamanhoEscolhido.GRANDE, p.tamanho);
        assertEquals("?espaco=meu&valores=0&blocos=saldo%2Ccofre", ClienteWidget.consulta(p.paraOpcoes()));
    }

    @Test
    public void tamanhoFixadoVenceOTamanhoDoAparelho() {
        PreferenciasDoWidget p = new PreferenciasDoWidget(null, false, null, TamanhoEscolhido.PEQUENO);
        assertEquals(ModeloDoWidget.Tamanho.PEQUENO, p.tamanhoFinal(ModeloDoWidget.Tamanho.GRANDE));
    }

    @Test
    public void armazenamentoEstragadoOuVazioViraPadrao() {
        for (String ruim : new String[] {null, "", "lixo", "[]", "{\"blocos\":5,\"tamanho\":\"ENORME\",\"espaco\":3}"}) {
            PreferenciasDoWidget p = PreferenciasDoWidget.deJson(ruim);
            assertNull(ruim, p.espaco);
            assertNull(ruim, p.blocos);
            assertFalse(ruim, p.esconderValores);
            assertEquals(ruim, TamanhoEscolhido.AUTOMATICO, p.tamanho);
        }
    }

    @Test
    public void descartaEspacoEBlocosInvalidos() {
        PreferenciasDoWidget p = new PreferenciasDoWidget("../x", false, Arrays.asList("saldo", "saldo", "A B", "a&b=1", "", null, "fatura"), null);
        assertNull(p.espaco);
        assertEquals(Arrays.asList("saldo", "fatura"), p.blocos);
        assertEquals(TamanhoEscolhido.AUTOMATICO, p.tamanho);
    }

    @Test
    public void listaVaziaOuSemNadaValidoViraPadrao() {
        assertNull(new PreferenciasDoWidget(null, false, Collections.<String>emptyList(), null).blocos);
        assertNull(new PreferenciasDoWidget(null, false, Arrays.asList("X Y"), null).blocos);
    }

    @Test
    public void limitaAQuantidadeDeBlocos() {
        java.util.List<String> muitos = new java.util.ArrayList<>();
        for (int i = 0; i < 40; i++) muitos.add("b" + i);
        assertEquals(PreferenciasDoWidget.MAXIMO_DE_BLOCOS, new PreferenciasDoWidget(null, false, muitos, null).blocos.size());
    }
}
