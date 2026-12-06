package com.celionascimento.levia.widget;

/** Tudo que pode dar errado no pareamento e na leitura, já com a frase que a pessoa vê. Nunca carrega senha nem token. */
public final class ErroDeWidget extends Exception {

    public enum Tipo {
        NAO_CONFIGURADO("Este app ainda não foi configurado para o widget (faltam os endereços no build)."),
        CREDENCIAIS_INVALIDAS("E-mail ou senha incorretos."),
        SEM_SEGUNDO_FATOR("Ative o código de segurança (2FA) no Levia primeiro: o widget só funciona com ele."),
        CODIGO_INVALIDO("Código incorreto ou vencido. Gere outro no seu aplicativo de autenticação."),
        SESSAO_EXPIRADA("A conexão do widget expirou. Conecte de novo."),
        APARELHO_DESCONECTADO("Este aparelho foi desconectado do widget. Conecte de novo."),
        LIMITE_DE_APARELHOS("Você já tem 5 aparelhos conectados. Desconecte um deles em Configurações, no site do Levia, e tente de novo."),
        NOME_DO_APARELHO("Dê um nome ao aparelho (até 40 letras)."),
        ACESSO_BLOQUEADO("Esta conta não pode usar o widget (por exemplo, conta de tablet)."),
        VERSAO_NOVA("Há uma versão mais nova do Levia. Atualize o app."),
        LIMITE("Muitas tentativas. Espere um pouco e tente de novo."),
        REDE("Sem conexão. Tente de novo."),
        SERVIDOR("O Levia não respondeu direito. Tente de novo daqui a pouco.");

        public final String mensagem;

        Tipo(String mensagem) {
            this.mensagem = mensagem;
        }

        /** Erros em que a conexão do widget acabou (ou nunca poderia funcionar): o dado antigo não deve continuar na tela. */
        public boolean encerraConexao() {
            return this == SESSAO_EXPIRADA || this == APARELHO_DESCONECTADO || this == ACESSO_BLOQUEADO;
        }
    }

    public final Tipo tipo;

    public ErroDeWidget(Tipo tipo) {
        super(tipo.name());
        this.tipo = tipo;
    }
}
