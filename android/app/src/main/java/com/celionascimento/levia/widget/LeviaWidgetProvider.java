package com.celionascimento.levia.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** O widget da tela inicial (só leitura). Redesenha rápido com o que está guardado e pede uma leitura nova em segundo plano. */
public class LeviaWidgetProvider extends AppWidgetProvider {

    private static final ExecutorService FUNDO = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context contexto, AppWidgetManager mgr, int[] ids) {
        redesenhar(contexto, mgr, ids);
        AtualizarWidgetWorker.agora(contexto);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context contexto, AppWidgetManager mgr, int id, Bundle novasOpcoes) {
        // A pessoa mudou o tamanho: só redesenha com o cache (sem rede).
        redesenhar(contexto, mgr, new int[] {id});
    }

    @Override
    public void onEnabled(Context contexto) {
        AtualizarWidgetWorker.agendar(contexto);
    }

    @Override
    public void onDisabled(Context contexto) {
        AtualizarWidgetWorker.cancelar(contexto);
    }

    // Abrir o cofre usa o Keystore: sai da thread principal, mantendo o receiver vivo até terminar (goAsync).
    private void redesenhar(Context contexto, AppWidgetManager mgr, int[] ids) {
        PendingResult pendente = goAsync();
        Context app = contexto.getApplicationContext();
        FUNDO.execute(() -> {
            try {
                Leitura leitura;
                try {
                    leitura = Servicos.fonte(app).doCache();
                } catch (ErroDeWidget e) {
                    leitura = Leitura.falhou(e.tipo, null);
                }
                PreferenciasDoWidget prefs = Servicos.preferencias(app);
                for (int id : ids) RenderizadorDoWidget.desenhar(app, mgr, id, leitura, prefs);
            } finally {
                pendente.finish();
            }
        });
    }
}
