# Levia – passagem: avisos de compromissos no celular (13/12/2026)

Complementa `passagem-quadro-da-familia.md` (PR 6 do Quadro: avisos no celular), `passagem-contas-a-pagar.md` (aviso diário de contas, já existe) e `passagem-datas-da-familia.md` (aviso de aniversário).

**Status (13/12): PR 1 (regras puras) e PR 2 (envio) prontas e empurradas. Migration `20261213150000_avisos_compromissos` APLICADA na `lev-homologacao` (com "pode aplicar" do Célio em 13/12) e teste de RLS ok. Falta a PR 3 (tela de liga/desliga), a 4 (docs) e a 5 (teste real no celular).**
Branches: PR 1 = `feat/avisos-compromissos-regras` (base `main`); PR 2 = `feat/avisos-compromissos-envio` (**base = a branch da PR 1**; depois do merge da PR 1, trocar a base para `main`). Ordem de merge: PR 1, depois PR 2. O Célio abre as PRs e faz o merge.

## Ideia do Célio (13/12)
Simplificar o uso do Levia: ele avisar dos compromissos que estão para acontecer, sem a pessoa precisar abrir o app.

## Decisões do Célio (13/12)
- **Quando avisar (os três):** 1 hora antes; resumo da manhã (8h); véspera (20h).
- **Quem recebe:** convidados que **não** responderam "Não vou" (Vou, Talvez e sem resposta). Filho recebe se ligar o aviso no próprio celular (mesma regra dos aniversários); tablet não recebe push.
- **Evitar repetição:**
  - Véspera só avisa compromisso **até as 10h** do dia seguinte (inclusive 10:00).
  - O resumo das 8h lista o que começa **a partir das 8h** (e o dia todo).
  - O "1 hora antes" só sai para quem começa **depois das 9h** ou **antes das 8h**. Entre 8h e 9h (inclusive) só o resumo avisa; antes das 8h só o "1 hora antes", porque o resumo sairia tarde demais.
- **Compromisso sem hora (dia todo):** só véspera e resumo da manhã, sem "1 hora antes".
- **Premissas confirmadas:** o resumo das 8h junta compromissos e contas num aviso só por pessoa; a véspera sai às 20h (Brasília); o liga/desliga vale por pessoa, não por celular.
- **As três chaves do cartão "Avisos no celular" (confirmado em 13/12):** cada uma controla uma parte.
  - **Contas:** os avisos de contas a pagar (que aparecem no aviso das 8h).
  - **Compromissos:** o "1 hora antes" e a véspera.
  - **Resumo da manhã:** se os compromissos do dia entram no aviso das 8h. Desligado, as contas continuam no aviso das 8h sozinhas.
- **Onde ficam as preferências (confirmado em 13/12):** tabela nova só disso (`avisos_preferencias`), sem mexer em `perfis_pessoa`. Sem linha = tudo ligado.
- **Formato da hora no aviso:** "19h" e "19h30" (não "19:00").
- **Aviso de "compromisso mudou de horário":** fica para depois (PR separada). Os avisos desta entrega sempre leem o horário atual do compromisso, então um compromisso editado já avisa no horário novo.
- **Não decidido (fora desta entrega, só se ele pedir):** "adiar o aviso" e "marcar conta como paga pelo aviso".

## O que a PR 1 entregou (regras puras)
`lib/quadro/avisos-compromissos.ts` + testes (o `lib/quadro/avisos.ts` já existia e é dos pedidos de permissão). Sem banco, sem rede e sem relógio.
- `destinatarios`: convidados que não disseram "Não vou", ainda membros da casa, nunca o tablet; em "só adultos" só adultos.
- `avisosDeUmaHoraAntes(lista, agora)`: avisa quando falta 1 hora ou menos e o compromisso ainda não começou (inclusive logo depois da meia-noite); pula o dia todo e quem começa entre 8h e 9h.
- `itensDoResumoPorPessoa` + `montarResumoDaManha(itens, avisoDeContas)`: junta com o aviso de contas ("Hoje: Cinema 19h · Vence hoje: Água").
- `avisosDaVespera(lista, hoje)`: um aviso por pessoa ("Amanhã: Festa, Dentista 8h30").
- Texto: **só título e hora**; nunca custo previsto, valor, local ou recado. Mostra 3 itens e "e mais N".
- Cada aviso tem uma `chave` única por momento + ocorrência (`uma_hora:<id>:<dia>`, `resumo:<dia>`, `vespera:<dia de amanhã>`).

## O que a PR 2 entregou (envio)
- **Banco** (`20261213150000_avisos_compromissos.sql`, só duas tabelas novas; teste `supabase/tests/rls_avisos_compromissos.sql` passou: pref_propria=1, pref_alheia=0, escrita/anon/envios negados, chave duplicada negada):
  - `avisos_preferencias` (`user_id` PK, `contas`, `compromissos`, `resumo`, todos `true` por padrão): a pessoa **lê só a própria linha**; gravação só pelo servidor (a tela da PR 3 grava por ação de servidor).
  - `avisos_compromissos_enviados` (`user_id`, `chave`, `enviado_em`; PK = pessoa + chave): **sem nenhuma permissão** para `anon`/`authenticated`; só o servidor. Guarda só quem e a chave, nunca o texto.
  - Apagar a conta leva as duas linhas (`on delete cascade`).
- **Cron novo** `/api/cron/avisar-compromissos`, a cada 5 minutos (`vercel.json`), protegido por `CRON_SECRET`: roda o "1 hora antes" e, entre 20h e 22h (se o cron falhar às 20h ainda dá tempo), a véspera. A chave impede o aviso repetido: o serviço **reserva** a chave no banco (upsert que ignora duplicados) e só avisa o que era novo. Sem a tabela de envios (migration não aplicada), **não avisa** (melhor que repetir a cada 5 minutos).
- **Resumo das 8h:** o cron de contas que já existia (`/api/cron/avisar-contas`, 11:00 UTC) agora também lê os compromissos do dia e `enviarAvisosDeContas(repo, enviar, hoje, extras)` junta tudo num aviso só. Se ler os compromissos falhar, o aviso de contas sai como sempre saiu. Quem desligou "contas" não recebe contas; quem desligou "resumo" não recebe os compromissos do dia; quem não tem linha recebe tudo.
- **Faxina:** na primeira rodada depois das 3h, o serviço apaga os envios com mais de 7 dias (`DIAS_DE_GUARDA_DOS_ENVIOS`). Falha na faxina não atrapalha o aviso.
- Arquivos: `services/avisos-compromissos.ts` (+ `-repo.ts`, cliente de serviço), `services/push.ts` (extras), `services/quadro-repo.ts` (exporta `COLUNAS_COMPROMISSO` e `compromissoDaLinha`), `app/api/cron/avisar-compromissos/route.ts`. Testes de regra, serviço, repo, rotas e RLS.
- **Não testado com celular de verdade** (só testes automáticos e o de RLS). O aviso só chega se as chaves VAPID estiverem na Vercel (já estão, o aviso de contas funciona); filho só recebe se ligou o aviso no próprio celular.
- Estado do banco depois de aplicar: 0 linhas nas duas tabelas novas; dados existentes intactos (4 compromissos, 8 convites, 1 assinatura de aviso, 5 membros).
- Advisors do Supabase: só o aviso informativo "RLS sem policy" para `avisos_compromissos_enviados` (intencional, como `assinaturas_push`).

## Plano de PRs (empilhadas; Célio faz o merge)
1. **Regras puras com testes: pronta.**
2. **Migration + serviço + cron + resumo e véspera: pronta, migration aplicada na homologação.**
3. Tela: liga/desliga por tipo no cartão "Avisos no celular" (`components/AvisoNoCelular.tsx`). Precisa de serviço de gravação das preferências (ação de servidor, confere a pessoa logada; só grava a própria linha), hook e componente. Sem migration nova.
4. Documentação (`modulos.md`, `arquitetura.md`, `passagem.md`, `lgpd-inventario.md`; o inventário ganha as duas tabelas novas e o texto do aviso).
5. Teste real no celular do Célio (dele): ver o "1 hora antes" de um compromisso de teste, o resumo das 8h juntando contas e compromissos, a véspera às 20h; conferir que não repete.

## LGPD
O aviso leva título e hora do compromisso para o serviço de push do navegador/Android. Nunca valores nem custo no texto. Preferências e controle de envio não têm conteúdo dos compromissos. Entram no `lgpd-inventario.md` na PR 4, seguindo o padrão do aviso de contas.

## Em aberto
- [ ] "Adiar aviso" e "marcar conta como paga pelo aviso": entram ou não.
- [ ] Aviso de compromisso editado ("mudou o horário"): PR futura.
- [ ] Na PR 3: onde fica o cartão "Avisos no celular" hoje e como o botão atual de ligar o aviso nesse celular convive com as três chaves (as chaves são por pessoa; ligar o aviso neste celular continua sendo por celular).

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.
