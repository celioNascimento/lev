package com.celionascimento.levia.widget;

import android.content.Context;
import android.content.SharedPreferences;

/** Guarda texto sem cifrar, só para o que não é sigiloso (as escolhas de blocos/ordem do widget). Dados da casa e a sessão usam {@link CofreKeystore}. */
public final class CofreSimples implements Cofre {
    private final SharedPreferences prefs;
    private final String campo;

    public CofreSimples(Context contexto, String campo) {
        this.prefs = contexto.getApplicationContext().getSharedPreferences("levia_widget_prefs", Context.MODE_PRIVATE);
        this.campo = campo;
    }

    @Override
    public String ler() {
        return prefs.getString(campo, null);
    }

    @Override
    public void guardar(String texto) {
        prefs.edit().putString(campo, texto).commit();
    }

    @Override
    public void apagar() {
        prefs.edit().remove(campo).commit();
    }
}
