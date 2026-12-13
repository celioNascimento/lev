# Levia – passagem: avisos de Cartão e orçamento no celular (13/12/2026)

**Estado (13/12):** PR 1 mesclada (#281) e migration `20261213180000_avisos_cartao_valores` **aplicada na homologação** (colunas `cartao` e `mostrar_valores`, padrão ligadas; advisors só com os avisos antigos). PR 2 (cartão e fatura) mesclada (#282). PR 3 (orçamento) mesclada (#283). PR 4 (tela, ajustes e docs) empurrada, sem migration. Falta o teste real no celular das PRs 1 a 4.

Continua `passagem-avisos-casa-familia.md` (grupo Casa e família feito; falta só o teste real no celular). Aqui: o segundo grupo de avisos, **Cartão e orçamento**.

## Decisões do Célio (13/12)
- **O que avisa:** fatura vence amanhã e hoje; fatura fechou sem total; orçamento perto do teto; orçamento estourou; limite do cartão alto; fatura não confere; conferência pendente.
- **Quando:**
  - **Na hora:** orçamento estourou (checado no lançamento manual e na importação; importação em lote gera um aviso só) e fatura fechou sem total.
  - **Resumo das 8h:** orçamento perto do teto (80%), limite do cartão em 80%, fatura não confere e conferência pendente.
  - **Fatura vencendo:** véspera e dia, às 8h, em aviso separado do resumo; fatura paga nunca avisa.
- **Limiares:** perto do teto = 80%; limite do cartão = 80% (sem limite cadastrado, não avisa). Cada categoria avisa uma vez por mês por limiar.
- **Categoria e subcategoria:** se a subcategoria com teto estoura junto com a categoria, sai um aviso só, o da subcategoria; a categoria só avisa se estourar sozinha.
- **Quem recebe:** adultos, pelo espaço (Família avisa os dois; Meu avisa só o dono). Filho nunca.
- **Valores:** chave "Mostrar valores" por pessoa, ligada por padrão, vale para **todos** os avisos de adulto (inclui o aviso de contas, que antes nunca levava valor). Filho e tablet nunca recebem valor.
- **Sem Pluggy no MVP:** o estouro na hora vem do lançamento manual e da importação; a sincronização do Pluggy fica coberta pelo cron das 8h.

## Plano em 4 PRs (migration só com "pode aplicar")
1. **Chaves e valores** (esta PR). Migration `20261213180000_avisos_cartao_valores.sql`: duas colunas em `avisos_preferencias` (`cartao`, `mostrar_valores`, ambas `boolean not null default true`). Código: chave `valores` (tela, repo, papel), valor no aviso de contas (`montarAviso(itens, comValor)`), `LGPD` atualizado.
2. **Cartão e fatura:** chave `cartao` na tela; fatura vence (véspera e dia), fechou sem total, limite alto, não confere e conferência pendente no resumo.
3. **Orçamento:** perto do teto no resumo; estourou na hora (lançamento e importação), sem repetir no mês.
4. **Tela, docs e LGPD.**

## O que a PR 1 entrega
- **Migration (NÃO aplicada):** `20261213180000_avisos_cartao_valores.sql`, 2 colunas, sem mexer em dados. O código tolera as colunas ausentes (`select('*')`; sem a coluna, "valores" lê como ligado), mas **gravar a chave "Mostrar valores" só funciona depois da migration**.
- **Chave "Mostrar valores"** (`valores` ↔ coluna `mostrar_valores`): adulto vê; filho e tablet não. Fica em Avisos no celular.
- **Aviso de contas com valor:** `ItemDeAviso.valor` (valor estimado), `montarAviso(itens, comValor)`, "Vence hoje: Luz R$ 120,00". Quem recebe valor: adulto em **todas** as casas em que está, com a chave ligada, e só quando as preferências foram lidas (`ExtrasDoAviso.valoresDesligados` é obrigatório). Sem papel conhecido ou sem extras, sai sem valor.
- `AvisosRepo.membros()` passa a trazer o `papel` (`push-repo.ts`).
- Fora desta PR: o custo previsto de compromisso e os textos de Casa e família continuam **sem valor**.

## Pontos para o Célio objetar
- O aviso de contas hoje chega a quem tem assinatura e é membro da casa, **inclusive filho** (só nomes). Não mudei isso; com valor, filho segue sem valor. Se quiser, uma PR à parte tira o aviso de contas do filho.
- O valor no aviso é o **estimado** da conta (não o real do mês).

## Decisões do Célio para a PR 2 (13/12)
- **Fatura fechou sem total:** às 8h do dia do fechamento, em aviso separado do resumo, **uma vez só** (não repete nos dias seguintes).
- **Fatura que não confere:** no resumo das 8h, **uma vez por fatura** (no primeiro dia em que a diferença aparece; não repete se ela continuar).
- **Conferência pendente:** no resumo das 8h **só quando o total aumenta** desde o último aviso (cair não avisa; zerar apaga a marca; subir de novo avisa).
- **Limite do cartão em 80%:** no resumo das 8h, **uma vez por fatura**.
- **Fatura vence amanhã e hoje:** às 8h, aviso separado; fatura paga ou sem nada a pagar nunca avisa.

## O que a PR 2 entrega (sem migration)
- **Chave `cartao`** ("Cartão e fatura") na tela Avisos no celular; só adulto vê. Sem linha guardada = ligada.
- **Regras puras** em `lib/financas/avisos-cartao.ts`: `eventosDeCartao` usa as MESMAS regras das telas (`contextoDoCartao`, `faturaDoCartao`, `valorDaFatura`, `faturasParaConfirmar`, `limiteDoCartao`), então o aviso nunca discorda do que a pessoa vê.
- **Serviço** `services/avisos-cartao.ts` (`montarAvisosDeCartao`) e **repo** `services/avisos-cartao-repo.ts`: lê cada casa com o cliente de serviço embrulhado em `comFiltroDeEspaco` (nada de outra casa se mistura); só lê casas em que algum adulto tem o aviso ligado no celular; uma casa com leitura falha não derruba as outras.
- **Cron das 8h** (`avisar-contas`): os avisos separados saem por `criarAvisadorBasicoDoServidor` (sem o filtro da chave Casa e família); as frases do resumo entram em `ExtrasDoAviso.cartao` e `montarResumoDaManha` as junta ("Cartão: Nubank em 85% do limite, Conferir lançamentos (3)"). Se ler o cartão falhar, o resto do aviso sai como sempre.
- **Não repete:** chaves `cartao:vence:<conta>:<mês>:<amanha|hoje>`, `cartao:fechou:<conta>:<mês>`, `cartao:limite:<conta>:<mês>`, `cartao:naoconfere:<conta>:<mês>` e `cartao:conf:<casa>:<N>` em `avisos_compromissos_enviados` (sem migration). A faxina de 7 dias poupa as `cartao:*`; uma segunda limpa as de mais de 120 dias.
- **Quem recebe:** adultos da casa com "Cartão e fatura" ligada (Família os dois; Meu só o dono). Valor ("Nubank · R$ 250,00", "(R$ 250,00 de diferença)") só com "Mostrar valores"; o aviso "fechou" nunca leva valor.

## Pontos para o Célio objetar (PR 2)
- A leitura por casa carrega 3 meses de lançamentos de cada casa com aviso ligado, todo dia às 8h. Para o MVP aberto isso pode pesar; se pesar, vale um filtro (só casas com cartão) ou uma leitura mais enxuta.
- Se a leitura dos dados do resumo (`montarExtrasDoResumo`) falhar, as frases de cartão do dia **não entram no resumo** (e as chaves já foram reservadas, então não voltam). Os avisos separados saem normalmente.
- O lançamento escondido por "presente oculto" entra na soma da fatura do aviso (a leitura é da casa, não de uma pessoa). Só o total e a diferença aparecem, nunca o item.
- Sem Pluggy no MVP, "fatura vence" usa o total digitado do app; sem ele, a soma lida pelo Levia (fatura fechada) ou o saldo do banco (fatura aberta).

## Decisões do Célio para a PR 3 (13/12)
- **Estourou, na hora:** logo depois de um lançamento manual (criar ou alterar), de uma importação e de uma leitura do banco ("Atualizar agora"); a rotina das 8h confere de novo como rede de segurança.
- **Só o mês atual:** importar extrato antigo ou lançar gasto de mês passado nunca avisa.
- **Teto alterado:** reinicia. Subir ou baixar o teto vale como começo limpo: se o gasto passar do teto novo, avisa de novo.
- **Perto do teto (80%):** só no resumo das 8h, uma vez por limiar. Quem passa de 100% gera só "estourou".

## O que a PR 3 entrega (sem migration)
- **Regras puras** em `lib/financas/avisos-orcamento.ts` (`eventosDeOrcamento`, `avisoDeEstouro`, `linhaDoResumoDeOrcamento`): o gasto vem de `folhasDoMes` (o mesmo das telas e do Muse), sem presente oculto e sem "Em processamento". Categoria e subcategoria no mesmo limiar viram um aviso só (o da subcategoria).
- **Não repete:** chave `cartao:orc:<tipo>:<casa>:<mês>:<categoria>\u001f<sub>:<teto em centavos>` em `avisos_compromissos_enviados`. O prefixo `cartao:` faz a guarda de 120 dias valer sem mudar a faxina. O teto na chave é o que faz "teto alterado reinicia".
- **Serviço** `services/avisos-orcamento.ts` (`montarAvisosDeOrcamento` nas 8h, `avisarEstourosDaCasa` na hora), repo `services/avisos-orcamento-repo.ts` (cliente de serviço embrulhado em `comFiltroDeEspaco`; a leitura das casas com aviso foi extraída para `lerCasasComAviso`, usada também pelo cartão) e `services/avisos-orcamento-agora.ts` (roda em segundo plano e nunca derruba a ação).
- **Onde dispara:** `criarLancamentoAcao` e `atualizarLancamentoAcao`, `confirmarImportacaoAcao` (via `app/contas/avisar-orcamento.ts`, que usa `after`) e, depois de `sincronizarTudo` em segundo plano ("Atualizar agora"), todas as casas com aviso ligado. Cron das 8h (`avisar-contas`): estourou ainda não avisado sai em aviso próprio e "perto" entra no resumo junto com o cartão.
- **Textos:** "Orçamento estourou" (com valor: "Mercado: R$ 820,00 de R$ 800,00"; sem valor: só o nome); vários de uma vez = "N orçamentos estouraram" com até 3 nomes; resumo: "Orçamento perto do teto: Mercado 85%, Lazer 90%" (porcentagem, sem valor em reais).
- **Quem recebe:** adultos da casa com a chave "Cartão e orçamento" ligada (a mesma chave `cartao`, agora com esse nome na tela); valor só com "Mostrar valores". Filho e tablet nunca.

## Pontos para o Célio objetar (PR 3)
- A chave é a mesma do cartão (`cartao`): desligar "Cartão e orçamento" desliga os dois. Uma chave só para orçamento exigiria migration.
- A leitura diária do banco (cron das 6h) e a leitura a cada 10 minutos (`sincronizar-pendentes`) **não** disparam o aviso na hora; o estouro vindo delas sai às 8h. Só o "Atualizar agora" dispara na hora.
- Alterar categoria de um lançamento (corrigir categoria) e dividir lançamento também podem estourar um orçamento, mas só avisam às 8h.
- Cada conferência na hora lê 3 meses de lançamentos da casa. Em lançamento em sequência isso se repete; se pesar, vale um intervalo mínimo entre conferências.
- Se a leitura falhar, nada é reservado, então o aviso sai na próxima conferência.

## Decisões do Célio para a PR 4 (13/12)
- **Intervalo mínimo entre conferências de estouro:** 2 minutos, com uma conferência agendada no fim da janela (delegou a escolha: "melhor opção"). Vários gastos lançados em sequência geram uma leitura só, que já pega todos.
- **Aviso de contas a pagar:** filho e tablet **nunca** recebem (nem só com os nomes). Quem é adulto numa casa e filho em outra recebe só as contas da casa onde é adulto. Papel desconhecido segue como antes (recebe, sem valor).
- **Estouro na hora também** depois de corrigir a categoria, dividir ou desfazer a divisão e mover o gasto de mês (escolher mês do gasto e voltar ao padrão). Apagar lançamento nunca estoura.
- **Tela de Avisos:** só os grupos que existem (Contas e agenda, Casa e família, Cartão e orçamento, Valores nos avisos), com texto explicando cada chave e um exemplo do aviso (texto fixo montado pelas mesmas funções do aviso real) que muda com "Mostrar valores". Vencimentos e Muse e sistema entram quando existirem. Recomendação do Claude, aceita por ele ("qual a melhor opção?").
- **Próximo grupo de avisos:** Vencimentos (IPVA, licenciamento, seguro e CNH).

## O que a PR 4 entrega (sem migration)
- **Janela de 2 minutos** (`avisarEstourosDepoisDaJanela` em `services/avisos-orcamento.ts`): a primeira chamada da janela reserva a vaga em `avisos_compromissos_enviados` (chave `janela:orc:<casa>:<número da janela>`, para o adulto de menor posição da casa), espera a janela acabar (+1 s) e confere uma vez; as outras chamadas da janela saem sem fazer nada. A leitura depois da sincronização dos bancos ("Atualizar agora") não usa janela (já é um lote). O dia é lido depois da espera.
- **Gatilhos novos:** `corrigirCategoriaAcao`, `dividirLancamentoAcao`/`desfazerDivisaoAcao`, `escolherMesGastoAcao` e `desfazerMesGastoAcao` chamam `avisarOrcamentoDepois()` depois de gravar.
- **Filho sem aviso de contas** em `services/push.ts` (`casasDeContas`).
- **Tela:** `components/ChavesDeAviso.tsx` em grupos, com descrições novas e `ExemploDoAviso`; `AvisoNoCelular` deixa de dizer "sem valores na tela bloqueada" (agora depende de "Mostrar valores").
- **LGPD:** inventário com as chaves `cartao:orc:*` e `janela:orc:*`.

## Pontos para o Célio objetar (PR 4)
- **Espera dentro do servidor:** a primeira chamada de cada janela fica até ~2 min rodando em segundo plano (`after`) na Vercel. Depende do tempo máximo da função (plano Pro cobre). O aviso de estouro pode atrasar até 2 min.
- **"Tudo":** com o seletor em "Tudo" a casa do pedido pode não ser conhecida; nesse caso a conferência na hora não roda e o estouro sai às 8h.
- **Texto legal:** a política de privacidade ainda diz que os avisos levam "apenas o mínimo necessário"; com "Mostrar valores" ligado o valor vai pelo FCM. Vale revisar com o advogado (não mexi no texto legal).

## Falta
- [x] "Pode aplicar" da migration na homologação (feito em 13/12).
- [x] PR 3 (orçamento) empurrada.
- [x] PR 4 (tela, ajustes e docs) empurrada.
- [ ] Teste real no celular.

## Regras (iguais)
Só homologação; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
