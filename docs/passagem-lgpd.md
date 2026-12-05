# Passagem: LGPD no Lev (04/12/2026)

Estado: **PRs 0, 1 e 2a mesclados; PR 2b (Open Finance) aberto em 05/12** com a migration `lgpd_open_finance`. PRs 3 a 6 ainda não começaram.
Segue [`arquitetura.md`](arquitetura.md) (camadas), [`passagem-familia.md`](passagem-familia.md) (espaços Meu/Família) e [`lgpd-inventario.md`](lgpd-inventario.md) (o que o Lev guarda, de quem, por quê e por quanto tempo).

> Isto é desenho técnico, não parecer jurídico. Os textos finais (política e termos) precisam de revisão de advogado antes de abrir ao público. No PQF eles também aguardam essa revisão.

## Objetivo
Deixar o Lev no mesmo nível de LGPD do PQF para um **MVP aberto a qualquer pessoa**, cobrindo também o que o PQF ainda não tem e que o Lev exige (menores, Open Finance).

## Decisões do Célio (04/12)
- **Público do MVP: aberto a qualquer pessoa** (pacote completo antes do lançamento; não há versão "só convidados").
- **Reaproveitar do PQF** política, termos, aceite no cadastro, excluir conta e exportar dados (repositório `celioNascimento/procuro-quem-faca`, branches `main` e `homologacao` com o mesmo LGPD).
- **Filhos (menores):** um adulto responsável aceita no cadastro do filho; fica registrado quem aceitou, quando e qual versão do texto.
- **Exclusão:** apaga o espaço Meu da pessoa e **anonimiza** o que ela lançou na Família. Combina com a decisão anterior: ao sair da família, tudo fica na família.
- **Conexão Pluggy de quem pede exclusão:** a **própria pessoa decide** na tela de exclusão (manter na família ou desconectar).
- **Último adulto da casa pede exclusão:** a **Família passa para os filhos administrarem** (detalhes abertos abaixo).
- **Carência na exclusão: padrão de mercado, 30 dias**, cancelável; a conta fica suspensa nesse período.

## Entregas (um PR cada; homologação primeiro; migration só com "pode aplicar")
| # | Entrega | Tamanho | Estado |
|---|---|---|---|
| 0 | Inventário de dados e RIPD (`docs/lgpd-inventario.md`) | P | **Mesclado** |
| 1 | Política de privacidade e Termos (`/privacidade`, `/termos`), versões e controlador | P | **Mesclado** |
| 2a | Aceite dos Termos e da Política, aceite do responsável pelo filho, tela `/aceite`, tabela `consentimentos` | M | **Mesclado** (#203) |
| 2b | Consentimento do Open Finance: caixa ao guardar o Item ID, retirar = pausar a leitura (coluna nova em `conexoes_bancarias`), conexões já existentes | M | **Mesclado** (#204; migration aplicada em homologação) |
| 3 | Meus dados: ver e exportar (`/meus-dados`, `/api/meus-dados`) | M | **Mesclado** (#205) |
| 4 | Excluir minha conta (carência de 30 dias, pergunta do Pluggy, passagem aos filhos, execução diária) | G | **Em revisão** (migration aplicada em homologação) |
| 5 | Pedidos do titular e correção | P | A fazer (tem migration) |
| 6 | Retenção e plano de incidente | M | A fazer (tem migration) |

Ordem: 0 → 1 → 2a → 2b → 3 → 4 → 5 → 6. Todas entram antes do lançamento público.

## Descoberta do PR 0 que ajuda o PR 4
As tabelas guardam `casa_id`, não o id da pessoa. Apagar a **casa pessoal** leva todo o "Meu" por cascata; o que a pessoa fez na Família quase não guarda o id dela, e onde guarda a chave é `on delete set null`. O que ainda identifica a pessoa depois de apagar o login: `casa_registro.alvo_nome`, `casa_convites.nome`, `casa_tablet_codigos.nome` e textos livres.

## Pré-requisitos que não são só LGPD (decidir antes do lançamento)
- **Não existe produção separada:** o `lev-homologacao` funciona como produção. Um lançamento público pede um Supabase de produção próprio.
- **O cadastro é fechado hoje.** Abrir ao público exige cadastro aberto; é nele que mora o aceite dos termos.
- `obterCasaId` ainda assume uma casa por pessoa no fluxo de gravação; conferir se vale para várias famílias independentes.

## O que o PR 2a decidiu (para conferir)
- **A tabela é a prova; a marca na conta (`aceite_versao`, em `app_metadata`) é um atalho** para o proxy decidir sem ir ao banco. Detalhes em `modulos.md`, seção 24.
- **Quem já existe** vê a tela `/aceite` uma vez (depois do segundo fator). **Filho** não aceita: o adulto que gere a família aceita por ele na própria tela de aceite (ou no cadastro do filho, com a caixa de responsável).
- **Divisão 2a/2b:** o Open Finance mexe na leitura do Pluggy (pausar ao retirar o consentimento), que é mais sensível; por isso é um PR e uma migration à parte.
- **Prova após apagar a conta (dúvida 6):** `user_id` e `responsavel_id` são `on delete set null`, então a linha sobrevive sem identificar ninguém. Prazo de guarda: PR 6.

## O que o PR 2b decidiu (padrão adotado; fácil de mudar)
- **Consentimento é por conexão.** Qualquer adulto da casa registra ou retira (a conexão é da família); retirar pausa a leitura para todos.
- **Conexões que já existiam** continuam lendo e mostram "Sem autorização registrada" com botão para registrar. Nada é pausado sem a pessoa pedir.
- **Retirar não apaga:** os dados já lidos ficam no Lev e o Item continua no Pluggy até a exclusão de conta (PR 4) ou a remoção no painel do Pluggy.
- Detalhes em `modulos.md`, seção 25.

## O que o PR 3 decidiu (padrão adotado; fácil de mudar)
- **Sem migration:** o arquivo é montado em TypeScript, só leitura, com o id da sessão (nunca do pedido). Exige login e 2º fator (proxy).
- **O arquivo (JSON) tem três partes:** conta (perfil, casas, aceites, existência de aviso no celular); **Meu** inteiro; e, na Família, **só as linhas que apontam para a pessoa**. Dados da casa e de terceiros ficam de fora (avisado na tela e no arquivo).
- **Nunca saem:** `codigo_hash` de convites e tablets, endereço e chaves do aviso no celular, `pluggy_item_id`, `cofre_perfis` e `cofre_chave_casa`. O cofre sai só com itens cifrados.
- **Rede de segurança:** teste que falha se surgir tabela nova com `casa_id` fora da lista de exportação (ou da lista de exclusões, com o motivo).
- **Limite conhecido:** a tela monta o arquivo inteiro só para contar; serve para o MVP, mas com muito dado vale trocar por contagens.
- Detalhes em `modulos.md`, seção 26.

## O que o PR 4 decidiu (respostas do Célio em 05/12)
- **Quem herda a Família:** o filho mais velho. Como o Lev não guarda idade, vale o **cadastrado há mais tempo**.
- **Sem idade mínima:** os irmãos continuam ligados, mesmo que nenhum tenha 18 anos (decisão do Célio). Para respeitar o art. 14, o filho que assume precisa **aceitar os textos por conta própria** e a **leitura dos bancos da Família fica pausada** (autorizações revogadas) até uma nova autorização. Revisão de advogado deve olhar isto.
- **Cofre:** ficam só os itens de quem ainda pode abrir. Como só adulto guarda a chave, quando o último adulto sai **todos os itens saem**. A ideia de liberar a chave ao filho antes não cabe hoje (o filho não tem cofre nem chave).
- **Pluggy:** itens do Meu e de Famílias apagadas são removidos no Pluggy no fim; se falhar, ficam anotados em `exclusoes_conta.itens_pluggy` para remoção manual no painel (limpar no PR 6).
- **Execução diária:** cron `/api/cron/executar-exclusoes` (06:30 UTC). Falha em um pedido não trava os outros; o pedido segue pendente.
- Detalhes em `modulos.md`, seção 27; teste do banco em `supabase/tests/exclusao_conta.sql`.

## Dúvidas abertas
1. **Família passa para os filhos administrarem** (decidido). Falta definir como: quem escolhe o filho (o adulto que sai ou o mais velho); idade mínima de 18 anos (e o que fazer sem filho maior: bloquear até um responsável assumir ou apagar ao fim da carência); promover o filho ao papel `adulto`; e o **cofre da Família** (só adultos com chave abrem: exigir a liberação do filho antes de concluir a exclusão?).
2. **Conexão Pluggy desconectada (escolha da pessoa):** os lançamentos já importados continuam na Família (anonimizados) ou saem junto?
3. **Filho que faz 18 anos:** o aceite do responsável deixa de valer; a pessoa aceita os termos por conta própria no primeiro acesso depois da data?
4. **Encarregado (DPO):** nome e e-mail de contato (a definir pelo Célio). Enquanto não houver, a política mostra que o canal será informado antes do lançamento (`lib/legal/controlador.ts`).
5. **Cookies e analytics:** conferir se o Lev usa algo além do essencial.
6. **Prova do consentimento depois da exclusão:** guardar o aceite do responsável do menor anonimizado, por prazo definido na retenção.
7. **Conferências do Célio (PR 0):** DPAs de Supabase, Vercel e Pluggy; retenção de backups; conteúdo dos avisos do Google FCM.

## Regras do projeto para esta frente
Homologação antes de produção; nenhuma migration nem mudança em dado real sem "pode aplicar"; testes automáticos; arquivos completos; "pode empurrar?" antes do push (nesta frente o Célio autorizou empurrar ao terminar cada PR); segredos nunca no chat nem no código; separação de camadas.
8. **Dados da Família que o titular pode pedir:** hoje o arquivo não traz contas e lançamentos da Família (são da casa e têm dados de outros). Confirmar se isso basta no MVP ou se o pedido vira solicitação ao titular (PR 5).
10. **(PR 4)** Remover um filho da família não apaga a conta dele (comportamento que já existia); excluir a conta de um filho precisa de um fluxo próprio (adulto responsável pede). Confirmar se entra no MVP.
11. **(PR 4)** O filho que assume uma Família como menor de idade: confirmar com o advogado se o aceite por conta própria e a nova autorização do Open Finance bastam.
