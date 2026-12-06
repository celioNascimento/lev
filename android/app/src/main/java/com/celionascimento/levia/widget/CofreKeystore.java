package com.celionascimento.levia.widget;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Guarda a sessão do widget cifrada (AES-256-GCM) com uma chave que fica no Android Keystore e nunca sai dele.
 * O texto cifrado fica em SharedPreferences privado do app (sem backup: ver AndroidManifest). Se a chave for invalidada
 * (troca de bloqueio de tela, restauração...), o conteúdo vira ilegível e o cofre se esvazia: a pessoa só reconecta.
 */
public final class CofreKeystore implements Cofre {

    private static final String ALIAS = "levia_widget_v1";
    private static final String ARQUIVO = "levia_widget";
    private static final int TAMANHO_DO_IV = 12;

    private final SharedPreferences prefs;
    private final String campo;

    /** {@code campo} separa o que se guarda ("sessao", "payload"...): a mesma chave do Keystore cifra todos. */
    public CofreKeystore(Context contexto, String campo) {
        this.prefs = contexto.getApplicationContext().getSharedPreferences(ARQUIVO, Context.MODE_PRIVATE);
        this.campo = campo;
    }

    @Override
    public String ler() {
        String guardado = prefs.getString(campo, null);
        if (guardado == null) return null;
        try {
            byte[] tudo = Base64.decode(guardado, Base64.NO_WRAP);
            if (tudo.length <= TAMANHO_DO_IV) throw new GeneralSecurityException("curto");
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, chave(), new GCMParameterSpec(128, tudo, 0, TAMANHO_DO_IV));
            return new String(c.doFinal(tudo, TAMANHO_DO_IV, tudo.length - TAMANHO_DO_IV), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            apagar();
            return null;
        }
    }

    @Override
    public void guardar(String texto) {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, chave());
            byte[] iv = c.getIV();
            byte[] cifrado = c.doFinal(texto.getBytes(StandardCharsets.UTF_8));
            byte[] tudo = new byte[iv.length + cifrado.length];
            System.arraycopy(iv, 0, tudo, 0, iv.length);
            System.arraycopy(cifrado, 0, tudo, iv.length, cifrado.length);
            // commit (não apply): o token de renovação novo precisa estar no disco antes de qualquer outro uso.
            prefs.edit().putString(campo, Base64.encodeToString(tudo, Base64.NO_WRAP)).commit();
        } catch (GeneralSecurityException e) {
            // Sem como cifrar: melhor não guardar nada do que guardar em claro.
            apagar();
        }
    }

    @Override
    public void apagar() {
        prefs.edit().remove(campo).commit();
    }

    private static SecretKey chave() throws GeneralSecurityException {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        try {
            ks.load(null);
        } catch (java.io.IOException e) {
            throw new GeneralSecurityException(e);
        }
        if (ks.containsAlias(ALIAS)) {
            KeyStore.Entry entrada = ks.getEntry(ALIAS, null);
            if (entrada instanceof KeyStore.SecretKeyEntry) return ((KeyStore.SecretKeyEntry) entrada).getSecretKey();
        }
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return g.generateKey();
    }
}
