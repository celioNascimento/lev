package com.celionascimento.levia.widget;

import java.util.function.LongSupplier;

/**
 * Único dono da sessão do widget: quem lê, renova e apaga. O token de renovação vale uma vez só, então toda renovação
 * passa pela mesma trava e o token novo é guardado antes de qualquer uso.
 */
public final class GerenteDeSessao {

    /** Renova com folga: um token que vence em menos que isso já é tratado como vencido. */
    static final long FOLGA_MS = 60_000;

    // Uma trava para o processo todo: a tela e o trabalho em segundo plano usam o mesmo cofre.
    private static final Object TRAVA = new Object();

    private final Cofre cofre;
    private final AuthSupabase auth;
    private final LongSupplier agoraMs;

    public GerenteDeSessao(Cofre cofre, AuthSupabase auth, LongSupplier agoraMs) {
        this.cofre = cofre;
        this.auth = auth;
        this.agoraMs = agoraMs;
    }

    public boolean temSessao() {
        synchronized (TRAVA) {
            return lerSessao() != null;
        }
    }

    public void salvar(Sessao sessao) {
        synchronized (TRAVA) {
            cofre.guardar(sessao.paraJson());
        }
    }

    /** Um token de acesso que ainda vale (renova se estiver perto de vencer). */
    public String tokenValido() throws ErroDeWidget {
        synchronized (TRAVA) {
            Sessao s = lerSessao();
            if (s == null) throw new ErroDeWidget(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
            if (s.expiraEmMs - agoraMs.getAsLong() > FOLGA_MS) return s.tokenDeAcesso;
            return renovar(s);
        }
    }

    /**
     * O servidor recusou {@code tokenRecusado}. Se outra chamada já renovou nesse meio tempo, devolve o token novo
     * sem gastar outro token de renovação; senão renova agora.
     */
    public String renovarSeAindaForEste(String tokenRecusado) throws ErroDeWidget {
        synchronized (TRAVA) {
            Sessao s = lerSessao();
            if (s == null) throw new ErroDeWidget(ErroDeWidget.Tipo.SESSAO_EXPIRADA);
            if (!s.tokenDeAcesso.equals(tokenRecusado)) return s.tokenDeAcesso;
            return renovar(s);
        }
    }

    /** Esquece a sessão só aqui (o servidor já a encerrou, por exemplo quando o aparelho foi desconectado pelo site). */
    public void descartar() {
        synchronized (TRAVA) {
            cofre.apagar();
        }
    }

    /** Apaga a sessão local primeiro (vale mesmo sem rede) e avisa o servidor em seguida, se der. */
    public void desconectar() {
        String acesso;
        synchronized (TRAVA) {
            Sessao s = lerSessao();
            acesso = s == null ? null : s.tokenDeAcesso;
            cofre.apagar();
        }
        if (acesso != null) auth.sair(acesso);
    }

    // Chamar sempre com a trava.
    private String renovar(Sessao atual) throws ErroDeWidget {
        try {
            Sessao nova = auth.renovar(atual.tokenDeRenovacao);
            cofre.guardar(nova.paraJson());
            return nova.tokenDeAcesso;
        } catch (ErroDeWidget e) {
            // Só apaga quando o servidor disse que a sessão acabou. Sem rede ou servidor ruim: mantém e tenta depois.
            if (e.tipo == ErroDeWidget.Tipo.SESSAO_EXPIRADA) cofre.apagar();
            throw e;
        }
    }

    private Sessao lerSessao() {
        String texto = cofre.ler();
        if (texto == null) return null;
        Sessao s = Sessao.deJson(texto);
        if (s == null) cofre.apagar();
        return s;
    }
}
