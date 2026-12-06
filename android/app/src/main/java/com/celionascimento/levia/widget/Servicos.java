package com.celionascimento.levia.widget;

import android.content.Context;
import com.celionascimento.levia.BuildConfig;

/** Monta as peças com a configuração do build. Um só lugar, para a tela e (na PR 3b) o widget usarem o mesmo gerente. */
public final class Servicos {
    private static GerenteDeSessao gerente;

    private Servicos() {}

    /** Os três endereços vieram no build? (ver android/app/build.gradle e docs/passagem-widget-android.md) */
    public static boolean configurado() {
        return BuildConfig.SUPABASE_URL.startsWith("https://")
                && !BuildConfig.SUPABASE_PUBLISHABLE_KEY.isEmpty()
                && BuildConfig.SITE_URL.startsWith("https://");
    }

    public static synchronized GerenteDeSessao gerente(Context contexto) throws ErroDeWidget {
        if (!configurado()) throw new ErroDeWidget(ErroDeWidget.Tipo.NAO_CONFIGURADO);
        if (gerente == null) gerente = new GerenteDeSessao(new CofreKeystore(contexto, "sessao"), auth(), System::currentTimeMillis);
        return gerente;
    }

    public static AuthSupabase auth() throws ErroDeWidget {
        if (!configurado()) throw new ErroDeWidget(ErroDeWidget.Tipo.NAO_CONFIGURADO);
        return new AuthSupabase(new HttpUrlConnectionHttp(), BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_PUBLISHABLE_KEY, System::currentTimeMillis);
    }

    public static ClienteWidget cliente(Context contexto) throws ErroDeWidget {
        return new ClienteWidget(new HttpUrlConnectionHttp(), gerente(contexto), BuildConfig.SITE_URL);
    }

    /** O que o widget lê: servidor + cache cifrado da última leitura boa. */
    public static FonteDoWidget fonte(Context contexto) throws ErroDeWidget {
        return new FonteDoWidget(cliente(contexto), gerente(contexto), new CofreKeystore(contexto, "payload"));
    }

    /** As escolhas da pessoa (blocos, ordem, espaço, valores, tamanho). Só no aparelho, sem cifra (não são sigilosas). */
    public static PreferenciasDoWidget preferencias(Context contexto) {
        return PreferenciasDoWidget.ler(new CofreSimples(contexto, "preferencias"));
    }

    public static void guardarPreferencias(Context contexto, PreferenciasDoWidget prefs) {
        prefs.salvar(new CofreSimples(contexto, "preferencias"));
    }
}
