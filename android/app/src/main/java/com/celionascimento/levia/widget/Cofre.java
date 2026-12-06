package com.celionascimento.levia.widget;

/** Onde a sessão do widget fica guardada. Em produção, {@link CofreKeystore}; nos testes, a memória. */
public interface Cofre {
    /** Nulo se não houver nada (ou se o conteúdo não puder mais ser aberto). */
    String ler();

    void guardar(String texto);

    void apagar();
}
