package com.celionascimento.levia.widget;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** {@link Http} de verdade. Só HTTPS, sem seguir redirecionamento, sem cache e com limite de tamanho da resposta. */
public final class HttpUrlConnectionHttp implements Http {

    private static final int LIMITE_DA_RESPOSTA = 1024 * 1024;

    @Override
    public Resposta enviar(String metodo, String url, Map<String, String> cabecalhos, String corpo) throws IOException {
        if (url == null || !url.startsWith("https://")) throw new IOException("Só https é aceito");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setRequestMethod(metodo);
            c.setConnectTimeout(10_000);
            c.setReadTimeout(20_000);
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            for (Map.Entry<String, String> h : cabecalhos.entrySet()) c.setRequestProperty(h.getKey(), h.getValue());
            if (corpo != null) {
                c.setDoOutput(true);
                byte[] bytes = corpo.getBytes(StandardCharsets.UTF_8);
                c.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream o = c.getOutputStream()) {
                    o.write(bytes);
                }
            }
            int status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            return new Resposta(status, in == null ? "" : ler(in));
        } finally {
            c.disconnect();
        }
    }

    private static String ler(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream saida = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = i.read(buf)) > 0) {
                saida.write(buf, 0, n);
                if (saida.size() > LIMITE_DA_RESPOSTA) throw new IOException("Resposta grande demais");
            }
            return saida.toString("UTF-8");
        }
    }
}
