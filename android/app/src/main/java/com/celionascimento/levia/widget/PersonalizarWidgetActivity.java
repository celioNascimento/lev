package com.celionascimento.levia.widget;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * "Personalizar widget": espaço (Família/Meu/Tudo), esconder valores, tamanho e quais blocos aparecem e em que ordem.
 * Abre pelo botão da tela do widget ou pelo item "Widget" das Configurações do site (levia://widget).
 * As escolhas ficam só neste aparelho e valem para todos os widgets dele. A lista de blocos vem do servidor (campo
 * "disponiveis" do payload), então já respeita o papel da pessoa (filho/tablet não veem finanças, veículos nem cofre).
 */
public class PersonalizarWidgetActivity extends AppCompatActivity {

    private final ExecutorService fundo = Executors.newSingleThreadExecutor();
    private final Handler principal = new Handler(Looper.getMainLooper());

    private LinearLayout tela;
    private ListaDeBlocos blocos;
    private RadioGroup espaco;
    private RadioGroup tamanho;
    private CheckBox esconder;
    private TextView aviso;
    private LinearLayout areaDosBlocos;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ScrollView rolagem = new ScrollView(this);
        tela = new LinearLayout(this);
        tela.setOrientation(LinearLayout.VERTICAL);
        int p = (int) (24 * getResources().getDisplayMetrics().density);
        tela.setPadding(p, p, p, p);
        rolagem.addView(tela);
        setContentView(rolagem);
        carregar();
    }

    @Override
    protected void onDestroy() {
        fundo.shutdownNow();
        super.onDestroy();
    }

    private void carregar() {
        mensagem("Personalizar widget", "Carregando...", null);
        fundo.execute(() -> {
            if (!Servicos.configurado()) {
                principal.post(() -> mensagem("Personalizar widget", ErroDeWidget.Tipo.NAO_CONFIGURADO.mensagem, null));
                return;
            }
            try {
                GerenteDeSessao gerente = Servicos.gerente(this);
                if (!gerente.temSessao()) {
                    principal.post(() -> mensagem("Personalizar widget", "Conecte o widget primeiro.", "Conectar"));
                    return;
                }
                PreferenciasDoWidget prefs = Servicos.preferencias(this);
                FonteDoWidget fonte = Servicos.fonte(this);
                JsonObject payload = fonte.doCache().payload;
                JsonArray disponiveis = disponiveisDe(payload);
                String erro = null;
                if (disponiveis == null) {
                    // Sem lista guardada (ou de uma versão antiga): busca agora, com as escolhas de hoje.
                    Leitura nova = fonte.atualizar(prefs.paraOpcoes());
                    disponiveis = disponiveisDe(nova.payload);
                    if (disponiveis == null) erro = nova.erro != null ? nova.erro.mensagem : "Não consegui carregar a lista de blocos.";
                }
                JsonArray lista = disponiveis;
                String falha = erro;
                principal.post(() -> {
                    if (lista == null) mensagem("Personalizar widget", falha, null);
                    else mostrar(prefs, lista);
                });
            } catch (ErroDeWidget e) {
                principal.post(() -> mensagem("Personalizar widget", e.tipo.mensagem, e.tipo == ErroDeWidget.Tipo.SESSAO_EXPIRADA ? "Conectar" : null));
            }
        });
    }

    private static JsonArray disponiveisDe(JsonObject payload) {
        return payload != null && payload.has("disponiveis") && payload.get("disponiveis").isJsonArray() && payload.getAsJsonArray("disponiveis").size() > 0
                ? payload.getAsJsonArray("disponiveis") : null;
    }

    private void mensagem(String titulo, String texto, String botaoConectar) {
        tela.removeAllViews();
        titulo(titulo);
        corpo(texto);
        if (botaoConectar != null) botao(botaoConectar, () -> {
            startActivity(new Intent(this, PareamentoActivity.class));
            finish();
        });
    }

    private void mostrar(PreferenciasDoWidget prefs, JsonArray disponiveis) {
        blocos = ListaDeBlocos.montar(disponiveis, prefs.blocos);
        tela.removeAllViews();
        titulo("Personalizar widget");
        corpo("Vale para todos os widgets deste aparelho.");

        secao("Espaço");
        espaco = new RadioGroup(this);
        radio(espaco, "Família", "familia", prefs.espaco == null || "familia".equals(prefs.espaco));
        radio(espaco, "Só meu", "meu", "meu".equals(prefs.espaco));
        radio(espaco, "Tudo", "tudo", "tudo".equals(prefs.espaco));
        tela.addView(espaco);

        esconder = new CheckBox(this);
        esconder.setText("Esconder valores em dinheiro");
        esconder.setChecked(prefs.esconderValores);
        tela.addView(esconder);

        secao("Tamanho");
        tamanho = new RadioGroup(this);
        radio(tamanho, "Automático (pelo tamanho do widget)", "AUTOMATICO", prefs.tamanho == PreferenciasDoWidget.TamanhoEscolhido.AUTOMATICO);
        radio(tamanho, "Pequeno", "PEQUENO", prefs.tamanho == PreferenciasDoWidget.TamanhoEscolhido.PEQUENO);
        radio(tamanho, "Médio", "MEDIO", prefs.tamanho == PreferenciasDoWidget.TamanhoEscolhido.MEDIO);
        radio(tamanho, "Grande", "GRANDE", prefs.tamanho == PreferenciasDoWidget.TamanhoEscolhido.GRANDE);
        tela.addView(tamanho);

        secao("O que aparece (use as setas para mudar a ordem)");
        areaDosBlocos = new LinearLayout(this);
        areaDosBlocos.setOrientation(LinearLayout.VERTICAL);
        tela.addView(areaDosBlocos);
        desenharBlocos();

        aviso = corpo("");
        botao("Salvar", this::salvar);
        botao("Voltar ao padrão", () -> mostrar(PreferenciasDoWidget.padrao(), disponiveis));
        botao("Cancelar", this::finish);
    }

    private void desenharBlocos() {
        areaDosBlocos.removeAllViews();
        for (int i = 0; i < blocos.itens().size(); i++) {
            final int posicao = i;
            ListaDeBlocos.Bloco b = blocos.itens().get(i);
            LinearLayout linha = new LinearLayout(this);
            linha.setOrientation(LinearLayout.HORIZONTAL);
            CheckBox caixa = new CheckBox(this);
            caixa.setText(b.rotulo);
            caixa.setChecked(b.ligado);
            caixa.setOnClickListener(v -> blocos.alternar(posicao));
            linha.addView(caixa, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            Button sobe = new Button(this);
            sobe.setText("↑");
            sobe.setContentDescription("Subir " + b.rotulo);
            sobe.setOnClickListener(v -> {
                blocos.mover(posicao, -1);
                desenharBlocos();
            });
            Button desce = new Button(this);
            desce.setText("↓");
            desce.setContentDescription("Descer " + b.rotulo);
            desce.setOnClickListener(v -> {
                blocos.mover(posicao, 1);
                desenharBlocos();
            });
            linha.addView(sobe);
            linha.addView(desce);
            areaDosBlocos.addView(linha);
        }
    }

    private void salvar() {
        if (blocos.quantosLigados() == 0) {
            aviso.setText("Deixe pelo menos um bloco ligado.");
            return;
        }
        PreferenciasDoWidget novas = new PreferenciasDoWidget(
                marcado(espaco), esconder.isChecked(), blocos.escolha(), PreferenciasDoWidget.TamanhoEscolhido.valueOf(marcado(tamanho)));
        Servicos.guardarPreferencias(this, novas);
        // Redesenha já com o que está guardado e pede a leitura nova (os blocos mudam o que o servidor devolve).
        AtualizarWidgetWorker.agora(getApplicationContext());
        finish();
    }

    // ---- peças de tela ----

    private String marcado(RadioGroup grupo) {
        View v = grupo.findViewById(grupo.getCheckedRadioButtonId());
        return v == null ? "" : String.valueOf(v.getTag());
    }

    private void radio(RadioGroup grupo, String rotulo, String valor, boolean marcado) {
        RadioButton r = new RadioButton(this);
        r.setText(rotulo);
        r.setTag(valor);
        r.setId(View.generateViewId());
        grupo.addView(r);
        if (marcado) grupo.check(r.getId());
    }

    private void titulo(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(22);
        tela.addView(v);
    }

    private void secao(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(16);
        v.setPadding(0, 32, 0, 8);
        tela.addView(v);
    }

    private TextView corpo(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(15);
        v.setPadding(0, 16, 0, 16);
        tela.addView(v);
        return v;
    }

    private void botao(String rotulo, Runnable acao) {
        Button b = new Button(this);
        b.setText(rotulo);
        b.setOnClickListener(v -> acao.run());
        tela.addView(b);
    }
}
