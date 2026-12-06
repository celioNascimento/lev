package com.celionascimento.levia.widget;

import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputFilter;
import android.text.InputType;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import com.google.gson.JsonObject;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Tela nativa para conectar o widget: e-mail + senha e, se a conta tem 2FA, o código do aplicativo de autenticação.
 * A senha só passa por aqui e pelo Supabase Auth (nunca pelo JavaScript do site) e não é guardada: o que fica é a sessão
 * do widget, cifrada no Keystore. Mostra também um teste de leitura, para conferir de ponta a ponta.
 * Sem Compose/XML de propósito: poucas peças, menos coisa para quebrar no primeiro build.
 */
public class PareamentoActivity extends AppCompatActivity {

    private final ExecutorService fundo = Executors.newSingleThreadExecutor();
    private final Handler principal = new Handler(Looper.getMainLooper());

    private LinearLayout tela;
    // Só em memória: entre o passo da senha e o do código (semCodigo) e entre o código e o nome do aparelho (comCodigo).
    // A sessão só é guardada no cofre depois que o servidor registra o aparelho.
    private Sessao semCodigo;
    private String fatorId;
    private Sessao comCodigo;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // A tela mostra senha e dados da casa: sem captura de tela e sem miniatura nos apps recentes.
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        ScrollView rolagem = new ScrollView(this);
        tela = new LinearLayout(this);
        tela.setOrientation(LinearLayout.VERTICAL);
        int p = (int) (24 * getResources().getDisplayMetrics().density);
        tela.setPadding(p, p * 2, p, p);
        rolagem.addView(tela);
        setContentView(rolagem);
        mostrarEstadoAtual();
    }

    @Override
    protected void onDestroy() {
        fundo.shutdownNow();
        super.onDestroy();
    }

    private void mostrarEstadoAtual() {
        if (!Servicos.configurado()) {
            montar("Widget do Levia", ErroDeWidget.Tipo.NAO_CONFIGURADO.mensagem);
            return;
        }
        fundo.execute(() -> {
            boolean conectado;
            try {
                conectado = Servicos.gerente(this).temSessao();
            } catch (ErroDeWidget e) {
                conectado = false;
            }
            boolean c = conectado;
            principal.post(() -> {
                if (c) mostrarConectado(null);
                else mostrarSenha(null);
            });
        });
    }

    private void mostrarSenha(String aviso) {
        semCodigo = null;
        fatorId = null;
        comCodigo = null;
        montar("Conectar o widget", "Entre com o mesmo e-mail e senha do Levia. Isso cria uma conexão só do widget, separada do app, que você pode encerrar quando quiser.");
        if (aviso != null) texto(aviso);
        EditText email = campo("E-mail", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText senha = campo("Senha", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button continuar = botao("Continuar", () -> {
            String e = email.getText().toString().trim();
            String s = senha.getText().toString();
            senha.setText("");
            if (e.isEmpty() || s.isEmpty()) {
                mostrarSenha("Preencha e-mail e senha.");
                return;
            }
            trabalhar("Entrando...", () -> {
                AuthSupabase.Entrada entrada = Servicos.auth().entrar(e, s);
                if (entrada.fatoresTotp.isEmpty()) {
                    // Sessão sem código não serve (o banco exige aal2): encerra no servidor e explica.
                    Servicos.auth().sair(entrada.sessao.tokenDeAcesso);
                    throw new ErroDeWidget(ErroDeWidget.Tipo.SEM_SEGUNDO_FATOR);
                }
                semCodigo = entrada.sessao;
                fatorId = entrada.fatoresTotp.get(0);
                principal.post(() -> mostrarCodigo(null));
            });
        });
        continuar.requestFocus();
    }

    private void mostrarCodigo(String aviso) {
        montar("Código de segurança", "Digite o código de 6 dígitos do seu aplicativo de autenticação.");
        if (aviso != null) texto(aviso);
        EditText codigo = campo("Código", InputType.TYPE_CLASS_NUMBER);
        codigo.setFilters(new InputFilter[] {new InputFilter.LengthFilter(6)});
        botao("Conectar", () -> {
            String c = codigo.getText().toString().trim();
            if (c.length() != 6) {
                mostrarCodigo("O código tem 6 dígitos.");
                return;
            }
            Sessao s = semCodigo;
            String f = fatorId;
            trabalhar("Confirmando...", () -> {
                Sessao com = Servicos.auth().confirmarCodigo(s, f, c);
                semCodigo = null;
                fatorId = null;
                comCodigo = com;
                principal.post(() -> mostrarNome(null));
            });
        });
        botao("Voltar", () -> mostrarSenha(null));
    }

    /** Último passo: dar um nome ao aparelho (para achar na lista do site) e registrá-lo no servidor. */
    private void mostrarNome(String aviso) {
        montar("Nome deste aparelho", "Escolha um nome para reconhecer este aparelho na lista de aparelhos do widget (Configurações, no site do Levia).");
        if (aviso != null) texto(aviso);
        EditText nome = campo("Nome", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        nome.setFilters(new InputFilter[] {new InputFilter.LengthFilter(40)});
        nome.setText(sugestaoDeNome());
        botao("Conectar", () -> {
            String n = nome.getText().toString().trim();
            Sessao s = comCodigo;
            if (s == null) {
                mostrarSenha(null);
                return;
            }
            if (n.isEmpty()) {
                mostrarNome(ErroDeWidget.Tipo.NOME_DO_APARELHO.mensagem);
                return;
            }
            trabalhar("Conectando...", () -> {
                java.util.List<String> avisos = Servicos.cliente(this).registrarAparelho(s.tokenDeAcesso, n, Build.MODEL);
                Servicos.gerente(this).salvar(s);
                comCodigo = null;
                AtualizarWidgetWorker.agora(getApplicationContext());
                principal.post(() -> mostrarConectado(avisos.isEmpty() ? "Widget conectado." : "Widget conectado.\n\n" + String.join("\n", avisos)));
            });
        });
        botao("Cancelar", () -> encerrarSemRegistrar(null));
    }

    private static String sugestaoDeNome() {
        String modelo = Build.MODEL == null ? "" : Build.MODEL.trim();
        return modelo.isEmpty() ? "Meu celular" : modelo;
    }

    /** A sessão feita no pareamento ainda não foi guardada nem registrada: encerra no servidor e volta ao começo. */
    private void encerrarSemRegistrar(String aviso) {
        Sessao s = comCodigo;
        comCodigo = null;
        if (s != null) {
            fundo.execute(() -> {
                try {
                    Servicos.auth().sair(s.tokenDeAcesso);
                } catch (ErroDeWidget ignorado) {
                    // sem configuração não há sessão a encerrar
                }
            });
        }
        mostrarSenha(aviso);
    }

    private void mostrarConectado(String aviso) {
        montar("Widget conectado", "Este aparelho já pode ler a atenção do dia do Levia.");
        if (aviso != null) texto(aviso);
        botao("Testar leitura", () -> trabalhar("Lendo...", () -> {
            JsonObject payload = Servicos.cliente(this).buscar(ClienteWidget.Opcoes.padrao());
            String resumo = ResumoDoPayload.resumir(payload);
            principal.post(() -> {
                mostrarConectado(null);
                texto(resumo);
            });
        }));
        botao("Personalizar", () -> startActivity(new android.content.Intent(this, PersonalizarWidgetActivity.class)));
        botao("Desconectar", () -> trabalhar("Desconectando...", () -> {
            try {
                // Avisa o servidor primeiro (apaga o aparelho da lista e encerra a sessão). Sem rede, desconecta só aqui:
                // o aparelho continua na lista do site e pode ser desconectado de lá.
                Servicos.cliente(this).removerEsteAparelho();
            } catch (ErroDeWidget ignorado) {
                // segue para a desconexão local
            }
            Servicos.gerente(this).desconectar();
            AtualizarWidgetWorker.agora(getApplicationContext());
            principal.post(() -> mostrarSenha("Widget desconectado."));
        }));
    }

    private interface Tarefa {
        void rodar() throws ErroDeWidget;
    }

    /** Roda fora da tela principal e, se falhar, mostra a frase do erro (nunca o texto técnico). */
    private void trabalhar(String mensagem, Tarefa tarefa) {
        montar("Aguarde", mensagem);
        fundo.execute(() -> {
            try {
                tarefa.rodar();
            } catch (ErroDeWidget e) {
                principal.post(() -> depoisDoErro(e));
            } catch (RuntimeException e) {
                principal.post(() -> depoisDoErro(new ErroDeWidget(ErroDeWidget.Tipo.SERVIDOR)));
            }
        });
    }

    private void depoisDoErro(ErroDeWidget e) {
        String frase = e.tipo.mensagem;
        if (e.tipo == ErroDeWidget.Tipo.CODIGO_INVALIDO && semCodigo != null) {
            mostrarCodigo(frase);
            return;
        }
        if (comCodigo != null) {
            // Falha no passo do nome: nome ruim ou falta de rede pedem para tentar de novo; o resto encerra a sessão ainda não guardada.
            if (e.tipo == ErroDeWidget.Tipo.NOME_DO_APARELHO || e.tipo == ErroDeWidget.Tipo.REDE || e.tipo == ErroDeWidget.Tipo.SERVIDOR || e.tipo == ErroDeWidget.Tipo.LIMITE) {
                mostrarNome(frase);
            } else {
                encerrarSemRegistrar(frase);
            }
            return;
        }
        boolean conectado;
        try {
            conectado = Servicos.gerente(this).temSessao();
        } catch (ErroDeWidget ignorado) {
            conectado = false;
        }
        if (conectado) mostrarConectado(frase);
        else mostrarSenha(frase);
    }

    // ---- peças de tela ----

    private void montar(String titulo, String explicacao) {
        tela.removeAllViews();
        TextView t = new TextView(this);
        t.setText(titulo);
        t.setTextSize(22);
        tela.addView(t);
        texto(explicacao);
    }

    private TextView texto(String conteudo) {
        TextView t = new TextView(this);
        t.setText(conteudo);
        t.setTextSize(15);
        t.setPadding(0, 16, 0, 16);
        tela.addView(t);
        return t;
    }

    private EditText campo(String dica, int tipo) {
        EditText e = new EditText(this);
        e.setHint(dica);
        e.setInputType(tipo);
        e.setSingleLine(true);
        tela.addView(e);
        return e;
    }

    private Button botao(String rotulo, Runnable acao) {
        Button b = new Button(this);
        b.setText(rotulo);
        b.setOnClickListener(v -> acao.run());
        tela.addView(b);
        return b;
    }
}
