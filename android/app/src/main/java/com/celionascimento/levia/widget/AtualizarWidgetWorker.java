package com.celionascimento.levia.widget;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.concurrent.TimeUnit;

/** Lê o servidor e redesenha os widgets. Roda a cada ~15 min (mínimo do Android; pode atrasar em modo de economia) e sob demanda. */
public class AtualizarWidgetWorker extends Worker {

    private static final String PERIODICO = "levia-widget-periodico";
    private static final String AGORA = "levia-widget-agora";

    public AtualizarWidgetWorker(@NonNull Context contexto, @NonNull WorkerParameters parametros) {
        super(contexto, parametros);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context contexto = getApplicationContext();
        try {
            Leitura leitura = Servicos.fonte(contexto).atualizar(Servicos.preferencias(contexto).paraOpcoes());
            RenderizadorDoWidget.desenharTodos(contexto, leitura);
        } catch (ErroDeWidget e) {
            RenderizadorDoWidget.desenharTodos(contexto, Leitura.falhou(e.tipo, null));
        }
        // Sempre "ok": a falha já está desenhada no widget, e retentar em cadeia só gastaria bateria.
        return Result.success();
    }

    public static void agendar(Context contexto) {
        Constraints comInternet = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest pedido = new PeriodicWorkRequest.Builder(AtualizarWidgetWorker.class, 15, TimeUnit.MINUTES).setConstraints(comInternet).build();
        WorkManager.getInstance(contexto).enqueueUniquePeriodicWork(PERIODICO, ExistingPeriodicWorkPolicy.KEEP, pedido);
    }

    public static void agora(Context contexto) {
        WorkManager.getInstance(contexto).enqueueUniqueWork(AGORA, ExistingWorkPolicy.REPLACE, new OneTimeWorkRequest.Builder(AtualizarWidgetWorker.class).build());
    }

    public static void cancelar(Context contexto) {
        WorkManager.getInstance(contexto).cancelUniqueWork(PERIODICO);
    }
}
