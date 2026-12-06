package com.celionascimento.levia.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import com.google.gson.JsonArray;
import com.google.gson.JsonParser;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class ListaDeBlocosTest {

    private static final JsonArray CATALOGO = JsonParser.parseString("["
            + "{\"id\":\"proximos-dias\",\"rotulo\":\"Próximos dias\",\"padrao\":true},"
            + "{\"id\":\"saldo\",\"rotulo\":\"Saldo das contas\",\"padrao\":true},"
            + "{\"id\":\"fatura\",\"rotulo\":\"Fatura em aberto\",\"padrao\":true},"
            + "{\"id\":\"veiculos\",\"rotulo\":\"Veículos\",\"padrao\":false},"
            + "{\"id\":\"cofre\",\"rotulo\":\"Cofre de senhas\",\"padrao\":false}]").getAsJsonArray();

    private static List<String> ids(ListaDeBlocos l) {
        List<String> r = new ArrayList<>();
        for (ListaDeBlocos.Bloco b : l.itens()) r.add(b.id + (b.ligado ? "+" : "-"));
        return r;
    }

    @Test
    public void semEscolhaMostraOPadraoDoCatalogo() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, null);
        assertEquals(Arrays.asList("proximos-dias+", "saldo+", "fatura+", "veiculos-", "cofre-"), ids(l));
        assertNull(l.escolha());
    }

    @Test
    public void escolhaSalvaVemPrimeiroNaOrdemDelaEOResteDesligado() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, Arrays.asList("cofre", "saldo"));
        assertEquals(Arrays.asList("cofre+", "saldo+", "proximos-dias-", "fatura-", "veiculos-"), ids(l));
        assertEquals(Arrays.asList("cofre", "saldo"), l.escolha());
    }

    @Test
    public void escolhaSalvaIgnoraBlocoQueSaiuOuNaoExiste() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, Arrays.asList("antigo", "saldo", "saldo"));
        assertEquals(Arrays.asList("saldo+", "proximos-dias-", "fatura-", "veiculos-", "cofre-"), ids(l));
    }

    @Test
    public void escolhaSalvaSemNadaValidoVoltaAoPadrao() {
        assertEquals(Arrays.asList("proximos-dias+", "saldo+", "fatura+", "veiculos-", "cofre-"), ids(ListaDeBlocos.montar(CATALOGO, Arrays.asList("antigo"))));
    }

    @Test
    public void alternarEMoverMudamAEscolha() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, null);
        l.alternar(3); // veiculos
        l.mover(3, -1);
        l.mover(2, -1);
        assertEquals(Arrays.asList("proximos-dias+", "veiculos+", "saldo+", "fatura+", "cofre-"), ids(l));
        assertEquals(Arrays.asList("proximos-dias", "veiculos", "saldo", "fatura"), l.escolha());
        assertEquals(4, l.quantosLigados());
    }

    @Test
    public void escolhaIgualAoPadraoDevolveNuloParaAcompanharOCatalogo() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, Arrays.asList("saldo"));
        l.alternar(l.itens().size() - 1); // liga o último (cofre)
        l.alternar(l.itens().size() - 1); // desliga de novo
        l.mover(0, 1); // reordena: o padrão tem ordem fixa, então já não é o padrão
        assertEquals(Arrays.asList("saldo"), l.escolha());
        ListaDeBlocos p = ListaDeBlocos.montar(CATALOGO, Arrays.asList("proximos-dias", "saldo", "fatura"));
        assertNull(p.escolha());
    }

    @Test
    public void pontasENaoFazemNada() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, null);
        l.mover(0, -1);
        l.mover(4, 1);
        l.mover(9, 1);
        l.alternar(-1);
        l.alternar(99);
        assertEquals(Arrays.asList("proximos-dias+", "saldo+", "fatura+", "veiculos-", "cofre-"), ids(l));
    }

    @Test
    public void nadaLigadoNaoViraEscolhaEPedeParaBarrar() {
        ListaDeBlocos l = ListaDeBlocos.montar(CATALOGO, null);
        for (int i = 0; i < 5; i++) if (l.itens().get(i).ligado) l.alternar(i);
        assertEquals(0, l.quantosLigados());
        assertNull(l.escolha());
    }

    @Test
    public void ignoraEntradaEstranhaDoServidor() {
        JsonArray estranho = JsonParser.parseString("[1,{\"id\":\"../x\"},{\"id\":\"ok\"},{\"id\":\"ok\"},{\"rotulo\":\"sem id\"}]").getAsJsonArray();
        ListaDeBlocos l = ListaDeBlocos.montar(estranho, null);
        assertEquals(1, l.itens().size());
        assertEquals("ok", l.itens().get(0).rotulo);
        assertEquals(0, ListaDeBlocos.montar(null, null).itens().size());
    }
}
