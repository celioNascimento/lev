# Passagem: LGPD no Lev (04/12/2026)

Estado: **PR 0 (inventário, `lgpd-inventario.md`) e PR 1 (política e termos) abertos em 04/12.** Nenhuma migration aplicada, nenhum dado real tocado. PRs 2 a 6 ainda não começaram.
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
| 0 | Inventário de dados e RIPD (`docs/lgpd-inventario.md`) | P | **Aberto** |
| 1 | Política de privacidade e Termos (`/privacidade`, `/termos`), versões e controlador | P | **Aberto** |
| 2 | Consentimento registrado (termos, Open Finance, responsável pelo menor) | M | A fazer (tem migration) |
| 3 | Meus dados: ver e exportar | M | A fazer |
| 4 | Excluir minha conta (carência de 30 dias, pergunta do Pluggy, passagem aos filhos) | G | A fazer (tem migration) |
| 5 | Pedidos do titular e correção | P | A fazer (tem migration) |
| 6 | Retenção e plano de incidente | M | A fazer (tem migration) |

Ordem: 0 → 1 → 2 → 3 → 4 → 5 → 6. Todas entram antes do lançamento público.

## Descoberta do PR 0 que ajuda o PR 4
As tabelas guardam `casa_id`, não o id da pessoa. Apagar a **casa pessoal** leva todo o "Meu" por cascata; o que a pessoa fez na Família quase não guarda o id dela, e onde guarda a chave é `on delete set null`. O que ainda identifica a pessoa depois de apagar o login: `casa_registro.alvo_nome`, `casa_convites.nome`, `casa_tablet_codigos.nome` e textos livres.

## Pré-requisitos que não são só LGPD (decidir antes do lançamento)
- **Não existe produção separada:** o `lev-homologacao` funciona como produção. Um lançamento público pede um Supabase de produção próprio.
- **O cadastro é fechado hoje.** Abrir ao público exige cadastro aberto; é nele que mora o aceite dos termos.
- `obterCasaId` ainda assume uma casa por pessoa no fluxo de gravação; conferir se vale para várias famílias independentes.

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
