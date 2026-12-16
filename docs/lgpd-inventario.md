# Lev: inventário de dados pessoais e relatório de impacto (LGPD)

Criado em 04/12/2026. Frente de LGPD: [`passagem-lgpd.md`](passagem-lgpd.md) (PR 0 de 7). Este documento **só descreve**; não muda código nem banco.

> Desenho técnico, não parecer jurídico. As bases legais abaixo são **propostas** para um advogado confirmar antes do lançamento público. Itens marcados com **(confirmar)** dependem de uma conferência do Célio no painel de cada serviço.

## 1. Quem são os titulares

| Titular | Quem é | Observação |
|---|---|---|
| Adulto | Quem cria a casa, entra por convite e vê o dinheiro | Papel `adulto` em `casa_membros` |
| Filho (menor) | Conta criada por um adulto, com senha provisória; vê só o Quadro | Papel `filho`. **Menor de idade: consentimento específico do responsável (LGPD, art. 14)** |
| Tablet | Conta de aparelho fixo da casa, só leitura do Quadro | Papel `quadro`. Não é uma pessoa, mas mostra dados da família |
| Terceiros citados | Convidados de compromissos, nomes em descrições de compras e lançamentos | Dados que a pessoa digita ou que vêm do banco (nome de quem recebeu um Pix, por exemplo) |

## 2. Como o dado se organiza (importa para exclusão e exportação)

- **Tudo mora numa casa** (`casas`). Cada pessoa tem uma **casa pessoal** (espaço "Meu") e participa de uma **casa de família** (espaço "Família"). As tabelas de dinheiro, projetos, veículos, cofre e Quadro guardam `casa_id`, **não o id da pessoa**.
- A pessoa aparece nas tabelas por poucos campos: `user_id` (conta, perfil, cofre, push), `criado_por`, `responsavel_id`, `filho_id`, `ator_id`, `alvo_nome`.
- Consequência boa: **apagar a casa pessoal** leva (`on delete cascade`) tudo o que é "Meu". O que a pessoa fez na Família não guarda o id dela na maioria das tabelas e, onde guarda, a chave é `on delete set null` (vira anônimo sozinho).
- Pontos que **seguem identificando a pessoa depois de apagar o login** e precisam de regra na exclusão (PR 4): `casa_registro.alvo_nome` (nome em texto), `casa_convites.nome`, `casa_tablet_codigos.nome` e textos livres (`quadro_*`, notas, apelidos).
- Tabelas que **apagam junto com o login** (`on delete cascade` em `auth.users`): `casa_membros`, `perfis_pessoa`, `cofre_perfis`, `assinaturas_push`, `avisos_preferencias`, `avisos_compromissos_enviados`, `quadro_pedidos` (do filho), `quadro_tarefas` (do responsável).

## 3. Inventário por módulo

Legenda de sensibilidade: **B** = baixa; **M** = média (financeiro ou identificação); **A** = alta (bancário detalhado, menores, documento).
Retenção "enquanto a conta existir" = vale até a pessoa (ou a casa) ser excluída; prazos de carência e backup estão na seção 6.

### 3.1 Conta e acesso

| Tabela / local | Dado pessoal | Titular | Sens. | Finalidade | Base legal (proposta) | Quem acessa | Retenção | Operador |
|---|---|---|---|---|---|---|---|---|
| `auth.users` (Supabase Auth) | E-mail, senha (hash), aparelhos de 2º fator, datas de acesso | Todos | M | Entrar com segurança | Execução do contrato (art. 7º, V) | A própria pessoa; servidor | Enquanto a conta existir | Supabase |
| `perfis_pessoa` | Nome (até 30), preferências (jsonb), **data de nascimento** (dia e mês; ano opcional; opcional para todos; a do filho é informada por um adulto) | Todos, **filho (menor)** | M | Mostrar o nome e lembrar os aniversários da família | Execução do contrato; **consentimento do responsável** para o filho (art. 14) | A própria pessoa; a família vê nome, dia e mês (o **ano só adulto vê**; filho e tablet não) | Enquanto a conta existir | Supabase |
| `casa_datas` | Aniversário de casamento da casa (dia, mês, ano opcional) e quem atualizou | Adultos | B | Lembrar o aniversário de casamento | Execução do contrato | Só adultos com 2º fator | Enquanto a casa existir; quem atualizou vira anônimo se o login for apagado | Supabase |
| `casas`, `casa_membros` | Quem é de qual casa, papel (adulto, filho, quadro) | Todos | B | Separar o que é de cada casa | Execução do contrato | Membros da casa | Enquanto a casa existir | Supabase |
| `casa_convites` | Nome do convidado (até 30), hash do código, quem convidou | Adulto convidado | B | Convidar um adulto | Execução do contrato | Adultos da casa | Até expirar/usar; depois limpeza (PR 6) | Supabase |
| `casa_tablet_codigos` | Nome do tablet, hash do código | Tablet | B | Parear o tablet | Execução do contrato | Adultos da casa | Até expirar/usar; depois limpeza (PR 6) | Supabase |
| `casa_registro` | Quem fez o quê na família (ator, alvo e nome do alvo, ação) | Adulto, filho | M | Transparência e segurança da família | Legítimo interesse / segurança (art. 7º, IX) | Adultos da casa | Enquanto a casa existir; **nome do alvo vira anônimo na exclusão** | Supabase |
| `assinaturas_push` | Endereço do aparelho no serviço de aviso (endpoint) e chaves | Todos | M | Avisos no celular | **Consentimento** (a pessoa liga o aviso) | A própria pessoa; servidor envia | Até a pessoa desligar ou excluir a conta | Supabase; **Google FCM (envio)** |
| `avisos_preferencias` | Chaves liga/desliga por pessoa (contas, compromissos, casa e família, resumo da manhã, mostrar valores e, a partir da PR 2 de Cartão e orçamento, cartão e orçamento). **Sem conteúdo de compromisso** | Adulto, filho | B | Respeitar a escolha de cada pessoa nos avisos do celular | Execução do contrato | A própria pessoa lê a sua linha; grava só o servidor | Até a pessoa excluir a conta (cascade) | Supabase |
| `avisos_compromissos_enviados` | Quem recebeu e a chave do aviso (tipo + compromisso ou lembrete + dia). **Não guarda o texto** | Adulto, filho | B | Não repetir o aviso do mesmo compromisso | Execução do contrato | Só o servidor (sem permissão para o navegador) | 7 dias (faxina diária); as chaves `cartao:*` (fatura, limite, conferência, orçamento perto do teto ou estourado `cartao:orc:*`: guardam o nome da categoria e o teto) ficam 120 dias para valer "uma vez por fatura"; as chaves `janela:orc:*` (vaga de 2 minutos da conferência de orçamento: só a casa e o número da janela, sem nome de categoria) seguem os 7 dias; as chaves `venc:*` (vencimento de veículo, data e marco do aviso: só ids e data, sem nome) e `cnh:*` (id e data da CNH e marco, sem nome) também seguem os 7 dias; as chaves `manut:*` (manutenção do veículo, "perto" e "atrasada" uma vez por ciclo, e lembrete de km: só ids, datas e km, sem nome) ficam 400 dias; a conta excluída leva as linhas (cascade) | Supabase |
| `aparelhos_widget` | Nome que a pessoa dá ao aparelho, modelo do celular, datas (conectado, último acesso, desconectado) e quem desconectou. **Sem IP.** Guarda também o id da sessão do widget e o token do push silencioso do aparelho (segurança e atualização do widget; **não saem na exportação**; o push não leva dado nenhum) | Adulto, filho | B | Mostrar onde o widget está conectado e permitir desconectar (a própria pessoa ou um adulto da família) | Execução do contrato; legítimo interesse / segurança (art. 7º, IX) | A própria pessoa; adultos da mesma família (nome, modelo e datas) | Enquanto a conta existir; aparelho desconectado por outra pessoa fica 30 dias (para avisar a pessoa) e é apagado depois | Supabase |
| `solicitacoes_titular` | Pedido (tipo, texto livre, prazo, resposta), quem pediu e, se for o caso, o filho a quem os dados pertencem | Adulto; filho (por meio do responsável) | M | Atender os direitos do titular (LGPD, art. 18) em até 15 dias | Obrigação legal (art. 7º, II) | A própria pessoa (só o que ela abriu); o encarregado | Texto livre limpo 90 dias depois da exclusão da conta (PR 6); linha como prova por 5 anos | Supabase |

### 3.2 Dinheiro (Contas)

| Tabela / local | Dado pessoal | Titular | Sens. | Finalidade | Base legal (proposta) | Quem acessa | Retenção | Operador |
|---|---|---|---|---|---|---|---|---|
| `conexoes_bancarias` | Id da conexão no Pluggy, apelido, status, validade | Adulto | A | Ler as contas pelo Open Finance | **Consentimento** (art. 7º, I), registrado no PR 2 | Adultos da casa | Enquanto a conexão existir; autorização vale 1 ano | Supabase; **Pluggy** |
| `contas_bancarias`, `investimentos`, `historico_investimentos`, `faturas_cartao` | Saldos, cartões, aplicações | Adulto | A | Mostrar a vida financeira da casa | Consentimento (Open Finance) e execução do contrato (lançamentos manuais) | Adultos da casa (RLS) | Enquanto a casa existir | Supabase; Pluggy (origem) |
| `transacoes_bancarias` | Cada movimentação: valor, data, descrição (nome de quem recebeu ou pagou), conta | Adulto e **terceiros citados** | A | Gastos, previsão, orçamentos | Consentimento e execução do contrato | Adultos da casa (RLS); `ocultacoes_transacao` esconde de membros | Enquanto a casa existir | Supabase; Pluggy (origem) |
| `ajustes_caixa`, `compras_fatura`, `divisoes_transacao`, `notas_transacao`, `transferencias_internas`, `regras_categoria`, `categorias_usuario`, `categorias_renda_usuario`, `apelidos_banco`, `tags`, `tag_transacao`, `sugestoes_recusadas`, `lancamentos_consolidados`, `pares_recusados` | Escolhas e **textos livres** da pessoa (observações, nomes de categorias, tags) | Adulto | M | Personalizar a leitura do dinheiro | Execução do contrato | Adultos da casa | Enquanto a casa existir | Supabase |
| `faturas_mes`, `faturas_pagas`, `config_cartao`, `config_cartao_conta`, `importacoes` | Totais e datas de fatura, arquivos importados (só os dados lidos, o arquivo não é guardado) | Adulto | M | Conferir faturas | Execução do contrato | Adultos da casa | Enquanto a casa existir | Supabase |
| `renda_casa`, `orcamentos_*` | Renda e tetos por categoria | Adulto | M | Saúde financeira | Execução do contrato | Adultos da casa | Enquanto a casa existir | Supabase |
| `contas_a_pagar`, `pagamentos_conta` | Contas, vencimentos, valores | Adulto | M | Avisar o que vence | Execução do contrato | Adultos da casa | Enquanto a casa existir | Supabase |
| `ocultacoes_transacao` | Quem escondeu um lançamento de quem (presente oculto) | Adulto | M | Surpresas de presente | Execução do contrato | Quem escondeu | Até a data configurada | Supabase |

### 3.3 Projetos, veículos, cofre

| Tabela / local | Dado pessoal | Titular | Sens. | Finalidade | Base legal (proposta) | Quem acessa | Retenção | Operador |
|---|---|---|---|---|---|---|---|---|
| `projetos`, `projeto_itens`, `projeto_previsto`, `projeto_gastos`, `projeto_notas_mes`, `projeto_item_links` | Planos, valores, links e notas | Adulto | B/M | Planejar obras, viagens, metas | Execução do contrato | Adultos da casa | Enquanto a casa existir | Supabase |
| `veiculos` | Apelido, marca, modelo, ano, **placa**, valor de compra | Adulto | M | Custos e manutenção | Execução do contrato | Adultos da casa (filho e tablet não leem) | Enquanto a casa existir | Supabase |
| `veiculo_leituras`, `veiculo_abastecimentos`, `veiculo_gastos`, `veiculo_planos`, `veiculo_manutencoes` | Km, abastecimentos, serviços | Adulto | B | Custo por km, aviso de manutenção | Execução do contrato | Adultos da casa | Enquanto a casa existir | Supabase |
| `veiculo_vencimentos`, `veiculo_vencimento_historico` | IPVA, licenciamento, seguro e **vencimento da CNH** (só na casa pessoal de quem cadastrou) | Adulto | **A** (CNH) | Avisar vencimentos | Execução do contrato | CNH: só quem cadastrou; demais: adultos da casa | Enquanto a casa existir | Supabase |
| `cofre_perfis` | **Só dado cifrado no aparelho**: chaves e envelopes (o servidor não lê) | Adulto | A | Guardar senhas sem o servidor poder ler | Execução do contrato | A própria pessoa (o servidor só guarda texto cifrado) | Enquanto a conta existir | Supabase |
| `cofre_itens`, `cofre_chave_casa`, `cofre_avisos_saida` | **Só texto cifrado** (inclusive o nome do site); avisos de saída de membro | Adulto | A | Cofre Meu e da Família | Execução do contrato | Quem tem a chave (adultos liberados) | Lixeira com `apagado_em`; enquanto a casa existir | Supabase |

### 3.4 Quadro da Família

| Tabela / local | Dado pessoal | Titular | Sens. | Finalidade | Base legal (proposta) | Quem acessa | Retenção | Operador |
|---|---|---|---|---|---|---|---|---|
| `quadro_compromissos`, `quadro_convites` | Título, dia, hora, local, respostas (Vou/Não vou/Talvez) e, em `quadro_compromissos.para_quem`, **o adulto para quem o compromisso foi marcado** (id de login; nulo = compromisso da família; some se a conta for apagada, `on delete set null`). Com `para_quem`, só essa pessoa é convidada e o compromisso é só de adultos | Adulto, filho, terceiros citados | M | Agenda da família | Execução do contrato; **consentimento do responsável** para o filho | Conforme `para_todos` e `so_adultos` (RLS) | Enquanto a casa existir | Supabase |
| `quadro_pedidos`, `quadro_pedidos_vistos`, `quadro_pedidos_respostas` | Pedido de permissão do filho, local, recado, decisão dos adultos | **Filho (menor)** | **A** | Pedir e dar permissão | Consentimento do responsável (art. 14) | O filho lê só o dele; adultos da casa | Enquanto a casa existir | Supabase |
| `quadro_tarefas` | Tarefas do filho (matéria, prazo, conferida) | **Filho (menor)** | **A** | Rotina da casa | Consentimento do responsável (art. 14) | Dono e adultos; privada só dono e adultos | Tarefas conferidas saem da tela em 14 dias, **seguem no banco** | Supabase |
| `quadro_lembretes`, `quadro_compras` | Lembretes (pessoal ou da família), lista de compras | Todos | B | Organização da casa | Execução do contrato | Conforme o tipo (RLS) | Enquanto a casa existir | Supabase |

### 3.5 Integração com o Muse (agente da Meta)

| Tabela / local | Dado pessoal | Titular | Sens. | Finalidade | Base legal (proposta) | Quem acessa | Retenção | Operador |
|---|---|---|---|---|---|---|---|---|
| `chaves_muse` | Nome da chave, prefixo, hash SHA-256 (a chave inteira nunca é guardada), datas de criação, validade, último uso e revogação. **Sem IP.** | Adulto | B | Deixar o Muse (uso pessoal) ler o Levia com uma chave revogável | **Consentimento** (o adulto gera a chave e cola no Muse) | Só o servidor (RLS sem política); a pessoa vê nome, prefixo e datas na tela | Chave revogada ou expirada fica 30 dias na lista e é apagada; a conta excluída leva as chaves (cascade) | Supabase |
| `muse_contador` | Id da chave, minuto e total de pedidos (limite de 60 por minuto). Sem IP, rota ou conteúdo | Adulto | B | Limitar abuso | Legítimo interesse / segurança (art. 7º, IX) | Só o servidor | Apagado pela própria função depois de 1 hora | Supabase |
| `muse_pedidos` | Pedido do Muse para criar ou excluir compromisso, criar conta a pagar, lançar gasto ou propor um plano do casal: id da chave, dono (adulto), casa, ação, **título, dia, hora e local do compromisso proposto** (ou o id do compromisso a excluir; ou, no pedido de conta, **nome, valor, vencimento e categoria/subcategoria da conta**, dado financeiro; ou, no pedido de gasto, **descrição, data, valor, categoria/subcategoria e nota do gasto**, dado financeiro, a nota é texto livre e pode citar terceiros; ou, no pedido de plano, **título, dia, hora, local, valor previsto e categoria** do compromisso, dado financeiro; o valor só vira custo previsto depois da confirmação e **o Muse continua sem ler o custo dos compromissos que já existem**; ou, no pedido de veículo (km, abastecimento, serviço ou vencimento), **o veículo (por id interno, o Muse informa só o apelido), km, quantidade de combustível, tanque cheio, itens do serviço, tipo do vencimento e a nova data**, e o valor opcional, dado financeiro; só da casa Família e só depois da confirmação do adulto vira registro do veículo), criação, validade (24 h), decisão e quando. **Sem IP.** O texto vem do **Muse (Meta)**, não do adulto | Adulto dono da chave e **terceiros citados** no título ou local | B | Deixar o adulto revisar e confirmar o que o Muse propõe, sem o Muse gravar na agenda | Consentimento (o adulto gera a chave com escopo agenda e confirma cada pedido) | Só o servidor (RLS sem política, sem acesso do navegador); o dono vê os pendentes em Configurações > Muse | Pendente vence em 24 h; decidido ou vencido é apagado em 30 dias (limpeza ao abrir Configurações > Muse, `limparPedidosAntigos`); a conta excluída leva os pedidos (cascade) | Supabase |
| `muse_avisos` | **Aviso pendente de compromisso entre adultos**, um por destinatário: dono do aviso (adulto), casa, id do compromisso (vira nulo se o compromisso for apagado, `on delete set null`), tipo (`criado`, `alterado` ou `cancelado`), versão, criação, validade (7 dias) e entrega. **`criado` e `alterado` não guardam texto**: título, dia, hora, local e o nome de exibição de quem criou são lidos do compromisso na hora em que o Muse consulta. **Só o `cancelado` guarda o mínimo**: título, dia e hora de início (sem local, sem quem criou), porque o compromisso já foi apagado. **Sem IP.** Nunca gera aviso para filho nem tablet, nem para quem criou o compromisso (exceto se for o próprio `para_quem`) | **Adulto destinatário** e **terceiros citados** no título | B | Avisar um adulto, pelo Muse dele, de um compromisso que outro adulto marcou, alterou ou cancelou, sem o Levia chamar o Muse (o push do Levia ainda não chega a todos) | Consentimento (cada adulto gera a própria chave do Muse; sem interruptor extra no perfil, decisão de 16/12) | Só o servidor (RLS ligado, sem política, anon e authenticated revogados); cada Muse lê **só os avisos da pessoa dona da chave** (`GET /api/muse/avisos`) | Não entregue vence em 7 dias; entregue ou vencido é apagado 7 dias depois (limpeza ao consultar); a conta excluída leva os avisos (cascade do destinatário) | Supabase; leitura pela **Meta (Muse)** |
| `quadro_compromissos.origem` | Marca `muse` no compromisso que o adulto confirmou a partir de um pedido (selo "via Muse"). **Não guarda quem confirmou** além do `criado_por` de sempre | Família | B | Mostrar de onde veio o compromisso e permitir que o Muse só exclua os que ele criou | Execução do contrato | Quem vê o compromisso (RLS do Quadro) | Igual ao compromisso | Supabase |
| `quadro_compromisso_custos` | Custo previsto (valor por ocorrência) e categoria de orçamento de um compromisso. Dado financeiro, sem dado de terceiros além do título que o compromisso já tem | Adulto | M | Mostrar o custo e o impacto no orçamento no próprio compromisso (só adultos) | Execução do contrato | **Só adulto com 2º fator** que enxerga o compromisso (RLS); filho e tablet não leem. Não sai para o Muse nesta etapa | Igual ao compromisso (apagar o compromisso, a casa ou a conta leva o custo junto) | Supabase |
| `/api/muse/*` (resposta) | Contas a pagar, mês e saldos (sem investimentos), compromissos (o criador de um compromisso marcado "para" outro adulto o vê só em `/api/muse/agenda`; em `/atencao` e nas análises, não), **avisos de compromisso do próprio dono da chave (`/api/muse/avisos`: título, dia, hora, local e nome de quem criou; no cancelamento só título, dia e hora)**, tarefas, lista de compras e datas de adultos da casa Família (nome, dia e mês dos outros adultos e o aniversário de casamento, **sem ano e sem idade**, em `/api/muse/datas`); **orçamentos por categoria, gasto por categoria do mês e previsão dos próximos meses** (só valores agregados; nomes de categoria saem como a pessoa os escreveu, que é texto livre; o custo previsto do compromisso **não** sai); **Saúde financeira** (`/api/muse/saude`: percentuais e faixas do mês, meses de reserva sem saldo nem valor investido, peso do cartão, só a contagem de lançamentos a conferir e os 5 orçamentos mais usados); **veículos ativos da casa Família** (`/api/muse/veiculos`: só apelido, tipo e ano, km, consumo, vencimentos e manutenção, gasto do mês e do ano e custo por km; **sem placa, marca, modelo, valor de compra nem compra individual**) | Adultos e **terceiros citados** | M | Responder ao Muse quando o adulto pergunta | Consentimento | Quem tem a chave (o adulto dono dela) | O Levia não guarda a resposta; **a Meta guarda o que recebe, segundo a política dela** | Supabase; Vercel; **Meta (Muse)** |

**Avisos entre adultos (16/12/2026).** `GET /api/muse/avisos` vale para qualquer escopo e devolve só os avisos pendentes da dona da chave (pessoa e casa vêm da chave, nunca do pedido). `POST /api/muse/avisos/{id}/entregue` exige escopo `agenda` e só marca a entrega (mede entrega, não leitura; não confirma presença, que é sempre no Levia). Aviso de outra pessoa, inexistente ou com id inválido recebe a mesma resposta (404).

**Escopo da chave (`chaves_muse.escopo`).** `leitura` (padrão) só lê. `agenda` também pode **propor** criar e excluir compromissos, criar uma conta a pagar avulsa e lançar um gasto manual e propor um plano do casal com valor (`POST /api/muse/agenda/pedidos`, `/pedidos-exclusao`, `/pedidos-conta`, `/pedidos-gasto` e `/pedidos-plano`), nunca gravar: o pedido fica pendente e só o dono, adulto com senha + código, confirma. O texto que **entra** na agenda, nas contas a pagar e nos gastos manuais vem da Meta, e o compromisso criado é visto pela família toda, inclusive os filhos; por isso o texto inteiro é mostrado ao dono antes de confirmar. Limites: 5 pendentes por chave e 10 pedidos por hora.

Nunca sai para o Muse: presente oculto (dos dois lados), qualquer dado de menor (filho ou tablet, inclusive como convidado), pedidos dos filhos, a CNH e os veículos do espaço Meu (a chave só enxerga a casa Família), placa, marca, modelo e valor de compra de qualquer veículo, e valores de investimentos e projetos. Veículos da Família saem só pela rota própria, em campos limitados. A regra está em `lib/muse/exclusoes.ts` e na lista branca de campos, ambas com teste.

## 4. Operadores e transferência internacional

| Operador | O que recebe | Onde fica | Situação |
|---|---|---|---|
| **Supabase** (banco, login, arquivos) | Todo o dado das seções 3.1 a 3.4 | Projeto em São Paulo (`sa-east-1`) | Dados no Brasil. **(confirmar)** o contrato de tratamento de dados (DPA) aceito na conta |
| **Vercel** (hospedagem do site) | Páginas e chamadas de servidor; registros de acesso da hospedagem | Funções em São Paulo (`gru1`, `vercel.json`); rede de entrega global | **(confirmar)** DPA aceito e por quanto tempo a Vercel guarda os registros de acesso |
| **Pluggy** (Open Finance) | Id da conexão e o dado bancário lido, a pedido da pessoa | Empresa brasileira | **(confirmar)** contrato e política de retenção do Pluggy; o que acontece com o dado quando a conexão é removida |
| **Google FCM** (avisos no celular) | Endereço do aparelho e o texto do aviso | **Fora do Brasil** | **Transferência internacional (art. 33).** O aviso de contas leva o nome das contas e, **só para adulto que mantém "Mostrar valores" ligado (padrão)**, o valor estimado de cada uma (**filho e tablet nunca recebem valor; sem as preferências lidas, o aviso sai sem valor**; **dado financeiro passa a ir pelo FCM, a confirmar com o advogado**), e o de compromissos só título e hora (nunca custo, local ou recado); o aviso de **pedido do Muse** (só o dono da chave, adulto) leva o título e o dia/hora do compromisso proposto, ou o nome e o vencimento da conta proposta, ou o título e o dia do plano proposto e, **só com "Mostrar valores" ligado (padrão)**, o valor (nunca o local); o resumo das 8h junta os dois. O **balanço da semana** (domingos às 20h, só adulto com "Resumo da manhã" ligado) leva só contagens e percentuais, com valor em reais **só com "Mostrar valores" ligado**, e nunca título de compromisso, nome de conta nem de categoria. O título do compromisso é texto livre da pessoa e pode citar terceiros. **(confirmar)** com o advogado o enquadramento do título na transferência |
| **Meta (Muse)** | Só o que o adulto pede ao Muse: respostas das rotas `/api/muse/*` (seção 3.5), enviadas com a chave dele. **Também é origem de dado:** títulos, dias, horas e locais de compromissos propostos pelo Muse, nome, valor, vencimento e categoria de contas a pagar propostas, e descrição, data, valor, categoria e nota de gastos propostos, título, dia, hora, local, valor e categoria de planos propostos, e apelido do veículo, km, quantidade, itens do serviço, tipo e nova data de vencimento e valor de registros de veículo propostos (`muse_pedidos`), que só entram na agenda, nas contas ou nos lançamentos depois da confirmação do adulto. **Cada adulto com chave passa a ser titular do que o Muse dele lê**, inclusive os avisos de compromissos que outro adulto marcou para ele (`muse_avisos`) | Fora do Brasil (nuvem da Meta) | **Transferência internacional (art. 33).** A Meta passa a ter o dado que o Muse lê; a retenção é da política dela, fora do controle do Levia. Uso pessoal do Célio por ora. **(confirmar)** com o advogado o texto da política antes de abrir a outras pessoas |
| **Banco Central (PTAX)** | Só a data da consulta de cotação, sem dado pessoal | Brasil | Sem dado pessoal |

Cookies e analytics: o app guarda a sessão de login (essencial) e a escolha de tema no aparelho. **Não há analytics nem anúncio** nos docs. **(confirmar)** que nenhum script de terceiros foi adicionado; se não houver, não é preciso aviso de cookies.

## 5. Relatório de impacto simplificado (RIPD)

Por que existe: o Lev trata **dados financeiros detalhados** (Open Finance), **dados de menores** e **senhas** (cofre), e vai abrir ao público.

| Risco | Probabilidade | Impacto | O que já reduz o risco | O que falta |
|---|---|---|---|---|
| Vazamento do dado bancário | Baixa | Alto | RLS em tudo; gravação só pelo servidor; 2º fator; nada indexado; segredos só no servidor | Plano de incidente (PR 6); revisar acessos periodicamente |
| Acesso indevido a menores | Baixa | Alto | Filho entra com senha + código; barrado no banco; não vê dinheiro nem cofre | Consentimento registrado do responsável (PR 2); texto próprio na política (PR 1) |
| Cofre: perda ou exposição | Baixa | Alto | Cifra no aparelho, senha-mestra e chave de recuperação; o servidor só guarda texto cifrado | Avisar na exclusão que o cofre não é recuperável |
| Dado de terceiros (nomes em lançamentos e compromissos) | Média | Médio | Exportação deixa dados de terceiros de fora | Dizer na política e no export |
| Retenção excessiva (dado que sobra depois da saída) | Média | Médio | `on delete cascade` e `set null` já limpam boa parte | Regras de retenção (PR 6) e exclusão (PR 4) |
| Transferência internacional (avisos pelo FCM) | Média | Baixo | O dado enviado é só o aviso | Documentar na política; conferir o conteúdo do aviso |
| Dado da casa copiado para o Muse (Meta), incluindo orçamento, gasto por categoria e previsão (agregados); conta a pagar e gasto propostos pelo Muse | Média | Médio | Chave com validade e revogável, escopo escolhido ao gerar (leitura por padrão); o Muse só propõe e o adulto confirma cada pedido vendo o texto inteiro, com limites de pedidos; lista branca de campos; menores, presente oculto, CNH, veículos do espaço Meu e investimentos fora (veículos da Família só com apelido, tipo e ano); limite de pedidos | Texto na política (Meta como destinatária); avisar na tela (já avisa); decidir se outros adultos podem ter chave |
| Aviso de compromisso para outro adulto (`muse_avisos`): o aviso sai pelo Muse (Meta) do destinatário; no cancelamento o Levia guarda título, dia e hora do compromisso apagado | Média | Baixo | Cada Muse lê só os avisos da pessoa dona da chave; sem id de login, casa nem compromisso na resposta; lista branca de campos; filho e tablet nunca recebem; aviso vence em 7 dias e some 7 dias depois; `criado` e `alterado` não guardam texto; cancelamento guarda o mínimo (sem local e sem quem criou); falha ao gravar o aviso não derruba a agenda | Texto na política (adultos como titulares do que o Muse lê); conferir no teste real que nada chega ao Muse de quem criou |
| Exclusão deixar rastro (`casa_registro.alvo_nome`, nomes em textos livres) | Média | Médio | Chaves `set null` | Anonimizar esses campos na exclusão (PR 4) |

Conclusão: risco **moderado**, aceitável com os PRs 1 a 6 entregues antes do lançamento. Revisar este relatório a cada módulo novo que guarde dado pessoal.

## 6. Retenção proposta (a confirmar)

| Situação | Proposta |
|---|---|
| Conta e dados | Enquanto a conta existir |
| Pedido de exclusão | **Carência de 30 dias** (conta suspensa, cancelável); depois exclusão definitiva |
| Backups do Supabase | Mantêm cópia por um período que depende do plano **(confirmar)**; a política precisa dizer que o dado apagado sai dos backups ao fim desse período |
| Convites e códigos de tablet vencidos, usados ou revogados | **90 dias**, limpeza automática diária (PR 6) |
| Lixeira do cofre | **30 dias**, limpeza automática (PR 6) |
| Tarefas conferidas do Quadro | **90 dias**, limpeza automática (PR 6) |
| Pedidos decididos do Quadro (menores) | **365 dias**, limpeza automática (PR 6) |
| Avisos do Muse entre adultos (`muse_avisos`) | Não entregue vence em **7 dias**; entregue ou vencido é apagado **7 dias depois** (limpeza ao consultar `/api/muse/avisos`) |
| Registro da família (`casa_registro`) | Enquanto a casa existir; nome do alvo anonimizado na exclusão |
| Aceite de termos e consentimentos, exclusões concluídas e pedidos respondidos já sem titular | Prova guardada por **5 anos** (1.826 dias), depois apagada; prazo final **a confirmar com o advogado** |
| Pedidos do titular (`solicitacoes_titular`) de conta excluída | Texto livre (`descricao`, `resposta`) vira "[texto removido]" depois de **90 dias**; a linha (tipo, datas, situação) fica como prova pelo prazo acima |
| Execuções da retenção (`retencao_execucoes`) | Só contagens, sem dado pessoal; guardadas como prova de que a limpeza roda |
| Registro de incidente | **Mínimo 5 anos** (Res. CD/ANPD nº 15/2024), em documento privado do controlador; plano em `docs/plano-de-incidente.md` |

## 7. Lacunas que viram trabalho

1. Política de privacidade e termos (PR 1).
2. Registro de consentimento: termos, Open Finance e responsável pelo menor (PR 2).
3. Ver e exportar os próprios dados (PR 3).
4. Excluir a conta, com carência, pergunta sobre a conexão Pluggy e passagem da Família aos filhos (PR 4).
5. Pedidos do titular e canal do encarregado (PR 5).
6. Retenção automática e plano de incidente (PR 6): feito; prazos de prova a confirmar com o advogado.
7. Conferir DPAs (Supabase, Vercel, Pluggy), retenção de backups e o conteúdo dos avisos do FCM (Célio).
8. Muse (Meta): texto da política de privacidade com a Meta como destinatária (inclusive de orçamento, gasto por categoria e previsão) **e como origem de dado que entra na agenda e nas contas a pagar** (compromissos e contas propostos), e transferência internacional; **cada adulto com chave é titular do que o Muse dele lê (inclusive os avisos de compromissos marcados para ele)**; confirmar com o advogado antes de liberar a integração a mais gente.
