package com.celionascimento.levia.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import com.celionascimento.levia.MainActivity;
import com.celionascimento.levia.R;
import java.time.ZoneId;
import java.util.List;

/** Copia o {@link ModeloDoWidget} para as RemoteViews. Sem regra nenhuma aqui: tudo que se decide está no modelo (e testado). */
public final class RenderizadorDoWidget {

    private static final int[] LINHA = {R.id.linha1, R.id.linha2, R.id.linha3, R.id.linha4, R.id.linha5, R.id.linha6, R.id.linha7, R.id.linha8};
    private static final int[] ESQ = {R.id.esq1, R.id.esq2, R.id.esq3, R.id.esq4, R.id.esq5, R.id.esq6, R.id.esq7, R.id.esq8};
    private static final int[] DIR = {R.id.dir1, R.id.dir2, R.id.dir3, R.id.dir4, R.id.dir5, R.id.dir6, R.id.dir7, R.id.dir8};
    private static final int[] DET = {R.id.det1, R.id.det2, R.id.det3, R.id.det4, R.id.det5, R.id.det6, R.id.det7, R.id.det8};

    private static final int COR_NORMAL = 0xFF1F2937;
    private static final int COR_ATENCAO = 0xFF8A5A00;
    private static final int COR_RUIM = 0xFFB3261E;

    private RenderizadorDoWidget() {}

    /** Desenha todos os widgets instalados com a mesma leitura (cada um no seu tamanho). */
    public static void desenharTodos(Context contexto, Leitura leitura) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(contexto);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(contexto, LeviaWidgetProvider.class));
        PreferenciasDoWidget prefs = Servicos.preferencias(contexto);
        for (int id : ids) desenhar(contexto, mgr, id, leitura, prefs);
    }

    public static void desenhar(Context contexto, AppWidgetManager mgr, int id, Leitura leitura, PreferenciasDoWidget prefs) {
        Bundle opcoes = mgr.getAppWidgetOptions(id);
        // O tamanho que a pessoa fixou na tela "Personalizar" vence; em automático vale o tamanho em que ela esticou o widget.
        ModeloDoWidget.Tamanho tamanho = prefs.tamanhoFinal(ModeloDoWidget.Tamanho.deMinimosDp(
                opcoes.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250), opcoes.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)));
        mgr.updateAppWidget(id, montar(contexto, id, ModeloDoWidget.montar(leitura, tamanho, ZoneId.systemDefault())));
    }

    private static RemoteViews montar(Context contexto, int idDoWidget, ModeloDoWidget m) {
        RemoteViews rv = new RemoteViews(contexto.getPackageName(), R.layout.widget_levia);
        rv.setTextViewText(R.id.titulo, m.titulo);
        rv.setTextViewText(R.id.detalhe, m.detalhe);
        rv.setViewVisibility(R.id.detalhe, m.detalhe.isEmpty() ? View.GONE : View.VISIBLE);
        rv.setTextViewText(R.id.rodape, m.rodape);
        rv.setViewVisibility(R.id.rodape, m.rodape.isEmpty() ? View.GONE : View.VISIBLE);

        PendingIntent aoTocar = m.acao == ModeloDoWidget.Acao.RECONECTAR
                ? PendingIntent.getActivity(contexto, idDoWidget * 16, new Intent(contexto, PareamentoActivity.class), flags())
                : PendingIntent.getActivity(contexto, idDoWidget * 16, new Intent(contexto, MainActivity.class), flags());
        rv.setOnClickPendingIntent(R.id.raiz, aoTocar);

        List<ModeloDoWidget.Linha> linhas = m.linhas;
        for (int i = 0; i < LINHA.length; i++) {
            if (i >= linhas.size()) {
                rv.setViewVisibility(LINHA[i], View.GONE);
                continue;
            }
            ModeloDoWidget.Linha l = linhas.get(i);
            rv.setViewVisibility(LINHA[i], View.VISIBLE);
            rv.setTextViewText(ESQ[i], l.esquerda);
            rv.setTextViewText(DIR[i], l.direita);
            rv.setTextViewText(DET[i], l.detalhe);
            rv.setViewVisibility(DET[i], l.detalhe.isEmpty() ? View.GONE : View.VISIBLE);
            int cor = l.tom == ModeloDoWidget.Tom.RUIM ? COR_RUIM : l.tom == ModeloDoWidget.Tom.ATENCAO ? COR_ATENCAO : COR_NORMAL;
            rv.setTextColor(ESQ[i], cor);
            if (l.href != null) {
                // Só abre dentro do próprio Levia: pacote fixo e o caminho já passou pelo filtro do modelo.
                Intent abrir = new Intent(Intent.ACTION_VIEW, Uri.parse("levia://app" + l.href)).setPackage(contexto.getPackageName());
                rv.setOnClickPendingIntent(LINHA[i], PendingIntent.getActivity(contexto, idDoWidget * 16 + i + 1, abrir, flags()));
            } else {
                rv.setOnClickPendingIntent(LINHA[i], aoTocar);
            }
        }
        return rv;
    }

    private static int flags() {
        return PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    }
}
