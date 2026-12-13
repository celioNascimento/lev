# Levia – passagem: avisos de compromissos no celular (13/12/2026)

Complementa `passagem-quadro-da-familia.md` (PR 6 do Quadro: avisos no celular), `passagem-contas-a-pagar.md` (aviso diário de contas, já existe) e `passagem-datas-da-familia.md` (aviso de aniversário).

**Status: PR 1 (regras puras com testes) pronta, sem migration e sem tela. Falta a PR 2 (migration + serviço + cron), a 3 (tela), a 4 (docs) e a 5 (teste real).** Nenhuma migration aplicada.

## Ideia do Célio (13/12)
Simplificar o uso do Levia: ele avisar dos compromissos que estão para acontecer, sem a pessoa precisar abrir o app.

## Decisões do Célio (13/12)
- **Quando avisar (os três):** 1 hora antes; resumo da manhã (8h); véspera (20h).
- **Quem recebe:** convidados que **não** responderam "Não vou" (Vou, Talvez e sem resposta). Filho recebe se ligar o aviso no próprio celular (mesma regra dos aniversários); tablet não recebe push.
- **Evitar repetição:**
  - Véspera só avisa compromisso **até as 10h** do dia seguinte (inclusive 10:00).
  - O resumo das 8h lista o que começa **a partir das 8h** (e o dia todo).
  - **Confirmado em 13/12:** o "1 hora antes" só sai para quem começa **depois das 9h** ou **antes das 8h**. Entre 8h e 9h (inclusive) só o resumo avisa; antes das 8h só o "1 hora antes", porque o resumo sairia tarde demais.
- **Compromisso sem hora (dia todo):** só véspera e resumo da manhã, sem "1 hora antes".
- **Liga/desliga por tipo:** no cartão "Avisos no celular" dá para ligar e desligar separadamente **contas**, **compromissos** e **resumo da manhã**.
- **Aviso de "compromisso mudou de horário":** fica para depois (PR separada). Os avisos desta entrega sempre leem o horário atual, então um compromisso editado já avisa no horário novo.
- **Premissas confirmadas em 13/12:** o resumo das 8h junta compromissos e contas num aviso só por pessoa; a véspera sai às 20h (Brasília); o liga/desliga vale por pessoa, não por celular.
- **Formato da hora no aviso (13/12):** "19h" e "19h30" (não "19:00").
- **Não decidido (fora desta entrega, só se ele pedir):** "adiar o aviso" e "marcar conta como paga pelo aviso".

## O que a PR 1 entregou
Arquivo novo `lib/quadro/avisos-compromissos.ts` (o `lib/quadro/avisos.ts` já existia e é dos pedidos de permissão) + `avisos-compromissos.test.ts` (27 testes). Só regras puras: sem banco, sem rede e sem relógio (quem chama informa `{ dia, hora }` em Brasília).
- `destinatarios`: convidados que não disseram "Não vou", ainda membros da casa, nunca o tablet; em "só adultos" só adultos.
- `avisosDeUmaHoraAntes(lista, agora)`: para o cron de 5 min. Avisa quando falta 1 hora ou menos e o compromisso ainda não começou (inclusive logo depois da meia-noite); pula o dia todo e quem começa entre 8h e 9h. Repetição: uma chave por ocorrência (`uma_hora:<id>:<dia>`).
- `itensDoResumoPorPessoa` + `montarResumoDaManha(itens, avisoDeContas)`: junta com o aviso de contas ("Hoje: Cinema 19h · Vence hoje: Água"); só contas devolve o aviso de contas como está; só compromissos vira aviso de agenda; nada vira sem aviso. Chave `resumo:<dia>`.
- `avisosDaVespera(lista, hoje)`: um aviso por pessoa ("Amanhã: Festa, Dentista 8h30"), dia todo + até 10h. Chave `vespera:<dia de amanhã>`.
- Texto: **só título e hora**; nunca custo previsto, valor, local ou recado. Mostra 3 itens e "e mais N".
- Cada aviso devolve uma `chave` única por momento + ocorrência: é o que a PR 2 grava para nunca avisar duas vezes.

## Desenho técnico para a PR 2 (a conferir antes de codar)
- Reaproveita `assinaturas_push`, `public/sw.js`, `services/push*.ts` e o padrão de `services/aniversarios-avisos.ts` (repo com leitura pelo cliente de serviço + `Avisar`). A chave VAPID já está na Vercel.
- **Cron novo** a cada 5 minutos (`vercel.json`; a Vercel já está no Pro) para o "1 hora antes", protegido por `CRON_SECRET`. A véspera (20h) e o resumo (8h) usam horários fixos. O resumo das 8h reaproveita o cron de contas que já existe (`avisar-contas`, 11:00 UTC).
- **Anti-duplicidade:** tabela nova de envios (pessoa + chave, única); **só o servidor grava**, sem permissão para `anon`/`authenticated`. Aviso vale 6 h (como o de contas): o "1 hora antes" vale só até o começo do compromisso.
- **Preferências por tipo** (contas / compromissos / resumo): tabela (ou colunas) por pessoa; mexe só na própria pessoa; tudo ligado no padrão. O aviso de contas que já funciona continua ligado para quem já usa.
- Compromisso criado pelo Muse avisa igual, depois de confirmado.
- Camadas: regra em `lib/`, serviço em `services/`, hook e componente no cartão "Avisos no celular".

## Plano de PRs (empilhadas; Célio faz o merge)
1. **Regras puras com testes (sem migration): pronta.**
2. Migration (envios + preferências) **só com "pode aplicar"** + serviço + cron de 5 min + resumo e véspera.
3. Tela: liga/desliga por tipo no cartão "Avisos no celular".
4. Documentação (`modulos.md`, `arquitetura.md`, `passagem.md`, `lgpd-inventario.md`).
5. Teste real no celular do Célio (dele).

## LGPD
O aviso leva título e hora do compromisso para o serviço de push do navegador/Android. Conferir em `lgpd-inventario.md` como o aviso de contas já está registrado e acompanhar o mesmo padrão (PR 4). Nunca valores nem custo no texto.

## Em aberto
- [ ] "Adiar aviso" e "marcar conta como paga pelo aviso": entram ou não.
- [ ] Aviso de compromisso editado ("mudou o horário"): PR futura.
- [ ] Na PR 2: confirmar o nome da rota do cron e o armazenamento das preferências (colunas x tabela).

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.
