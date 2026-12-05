# Lev – passagem: MVP público (05/12/2026)

Objetivo do Célio: abrir o Lev ao público como **MVP declarado**, para a galera testar e apontar o que funciona e o que não. Depois, pensar em limites que justifiquem um plano pago. A Pluggy segue em demo, então a versão pública **não pode** depender dela.

## Decisões do Célio (05/12)
- Empacotar o site (PWA) como app Android por **TWA** (Bubblewrap), sem reescrever em app nativo.
- Bancos prometidos no MVP: **só Nubank e XP** (os provados). Dizer isso na tela e coletar pedidos de outros.
- Abertura: **teste fechado primeiro**, depois produção.
- Limites candidatos para o plano pago: importações por mês, pessoas na família e módulos avançados com limitações (os números ainda não foram definidos).
- O núcleo sem Pluggy (lançamento manual + importar extratos de conta e cartão) já funciona; a importação foi validada com dados reais nos meses anteriores.

## Nome
- Escolhido em 05/12: **Levia** (de "leve", vida leve). Já trocado no código (PR de renomeação). **Falta o Célio conferir** INPI (radical "Levia" e "Lev", classes 9, 36 e 42), registro.br (`levia.com.br`) e a Play Store. Risco principal: a Lev financeira (crédito) na mesma classe.
- Antes de publicar: se o INPI mostrar conflito, trocar `NOME_DO_APP` e os textos (candidatos: Sopro, Lume).

## Fatos da Play Store (conferidos em 05/12)
- Conta **pessoal** criada depois de 13/11/2023: teste fechado com **12 testers por 14 dias seguidos** antes de pedir produção. Conta **de empresa** não tem essa regra, mas exige verificação (D-U-N-S).
- App na Play que vende assinatura ou bem digital **tem de usar o Google Play Billing** (em TWA, pela Digital Goods API). Não dá para cobrar por Pix/Stripe dentro do app da loja. A taxa da Play para o Brasil ainda precisa ser conferida.

## PR 1 (esta): versão sem conexão bancária
- **Chave** `NEXT_PUBLIC_CONEXAO_BANCARIA` (`lib/recursos.ts`): com o valor `desligada` some o atalho "Adicionar outro banco" (Mês, Investimentos e Configurações), a página `/contas/configuracoes/adicionar-banco` responde 404, as ações `guardarItemIdAcao` e `atualizarAgoraAcao` recusam, e os crons `sincronizar` e `sincronizar-pendentes` pulam com 200 e `pulado`. **Sem a variável, nada muda** (padrão ligado, para não quebrar o ambiente do Célio).
- **Primeiros passos** (`components/PrimeirosPassos.tsx`): conta sem contas, cartões nem lançamentos vê o selo "Versão de teste (MVP)" e dois caminhos (importar extrato, lançar à mão) no lugar de zeros.
- Texto do atalho de importação passou a citar Nubank e XP.
- Sem migration. Sem mudança de cálculo.

## O que o Célio precisa fazer
- [ ] Mesclar a PR e, **só no ambiente público**, cadastrar `NEXT_PUBLIC_CONEXAO_BANCARIA=desligada` na Vercel (a variável `NEXT_PUBLIC_` vale na hora do build: precisa de novo deploy).
- [ ] Testar na homologação com a chave desligada: conta nova vê "Por onde começar"; menu sem "Adicionar outro banco"; abrir a URL da página dá 404.
- [ ] Responder: conta de desenvolvedor da Play é pessoal ou da PQF? Tem 12 pessoas com Android para o teste fechado?
- [ ] Definir o contato de privacidade (controlador e e-mail) para a política pública.
- [ ] Informar o plano atual do Supabase e da Vercel (custo com estranhos usando).

## Próximas PRs (ordem sugerida)
2. **Política e termos** para a versão pública: tirar a promessa do Pluggy quando a chave estiver desligada, nome do controlador e canal de suporte. Mudar o texto muda `VERSAO_DOCUMENTOS` (todos aceitam de novo): decidir antes.
3. **Feedback dentro do app** (botão "Enviar feedback") e página "O que já funciona / o que ainda não".
4. **Plano e limites** (medir primeiro, sem cobrar): módulo de plano com limites de importações por mês, adultos na família e módulos avançados. Os números dependem do Célio.
5. **Empacotar TWA** (Bubblewrap, Digital Asset Links, ícones, capturas, declaração de segurança de dados) e teste fechado de 14 dias.
6. **Cobrança com Play Billing**, só depois de alguém querer pagar.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos (Pluggy, chaves) no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
