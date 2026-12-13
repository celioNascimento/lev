# Levia – passagem: avisos no celular de tudo o que é útil (13/12/2026)

Continua `passagem-avisos-compromissos.md` (contas, compromissos e resumo das 8h, PRs 1 a 4 feitas). Aqui: ampliar o aviso no celular para o resto do Levia.

## Decisões do Célio (13/12)
- **Canal:** só push do Levia (nada de empurrar para o Muse nesta frente).
- **O que avisar (quatro grupos, uma chave para cada):** Cartão e orçamento; Casa e família; Vencimentos; Muse e sistema.
- **Frequência (sugestão do Claude, aceita):** um resumo único às 8h com o que não é urgente; aviso separado só para o urgente (fatura vencendo amanhã, pedido de filho, banco para reconectar, pedido do Muse esperando confirmação). Dentro de cada grupo, o urgente sai na hora e o resto entra no resumo.
- **Valores:** "Com valor sempre" para adultos, **com três travas**: (1) filho nunca recebe valor; (2) transferência internacional via Google FCM registrada no `lgpd-inventario.md` e a confirmar com o advogado; (3) chave "Mostrar valores" por aviso, ligada por padrão. Isso **muda** a regra atual do aviso de contas ("nunca valor") só quando esse grupo for feito; **nenhum aviso com valor existe ainda**.
- **Ordem:** começa por **Casa e família**.

## Casa e família (decisões do Célio, 13/12)
- **Convite novo:** aviso na hora, para os convidados (quem criou não recebe o próprio). Vale também para quem é acrescentado na edição do compromisso.
- **Tarefa e lembrete:** aviso na hora para quem **recebeu de outra pessoa** (quem cria para si não é avisado). Na edição, só quando passa para outra pessoa. A tarefa que repete toda semana não avisa de novo ao nascer a da semana seguinte. O **prazo** entra no resumo das 8h (ainda não feito, ver "Falta").
- **Lista de compras:** não avisa.
- **Pedido de permissão de filho:** já avisava (adultos que ainda não viram; filho quando a resposta é liberada). Agora também respeita a chave "Casa e família".
- **Texto:** só título e dia/hora ("Convite: Jantar, 24/12 19h30"; "Tarefa nova para você: Dever, até 07/12"; "Lembrete novo para você: Uniforme, 05/12 7h30"). Nunca local, recado, custo ou valor.

## O que a PR 1 de Casa e família entregou (#278, mesclada)
- **Chave nova `casa`** ("Casa e família") em `avisos_preferencias`; adulto e filho veem a chave; o tablet não. Sem linha = tudo ligado.
- **Migration `20261213160000_avisos_casa.sql`: UMA COLUNA** (`casa boolean not null default true`). **APLICADA na `lev-homologacao` em 13/12** (com "pode aplicar" do Célio): coluna presente, padrão true, sem nulo; política `avisos_preferencias_ver` intacta; 0 preferências, 0 envios, 5 compromissos, 1 assinatura e 5 membros antes e depois; advisors só com os avisos antigos. O código já tolerava a coluna ausente (`select('*')`).
- **Filtro:** `comChaveDeCasa` (`services/quadro-avisos.ts`) + `quemDesligouACasa` (`services/quadro-avisos-repo.ts`) dentro de `criarAvisadorDoServidor`; vale para pedidos, convites, tarefas e lembretes.
- **Serviços:** `criarCompromisso`/`editarCompromisso`, `criarTarefa`/`editarTarefa`, `criarLembrete`/`editarLembrete` ganharam o parâmetro opcional `avisar` (padrão `semAviso`, então testes e o caminho do Muse não avisam). `app/quadro/acoes.ts` passa o avisador, que roda depois da resposta (`after`) e nunca atrapalha o que a pessoa fez.
- **Textos:** `lib/quadro/avisos.ts` (`avisoNovoConvite`, `avisoNovaTarefa`, `avisoNovoLembrete`, `diaCurto`).
- **Testes:** textos, três serviços, filtro, repo e chaves. Suíte completa 3917 ok, eslint limpo, `tsc` só com o erro antigo do `LayoutProps`. **Não testado no celular.**
- Compromisso criado pelo Muse (pedido confirmado) **não avisa** os convidados na hora; eles seguem recebendo "1 hora antes" e véspera. Fica como está até o Célio decidir.

## O que a PR 2 entrega (`feat/avisos-casa-resumo`, sem migration)
- **Resumo das 8h** (cron `/api/cron/avisar-contas`) passa a levar: tarefas com prazo hoje (`Tarefas: Dever`), lembretes do dia com a hora (`Lembretes: Uniforme 7h30`) e a contagem de atrasados (`2 em atraso`, tarefas e lembretes juntos, sem títulos). Até 3 títulos por grupo e "e mais N".
- **Quem recebe:** só o responsável, que ainda é adulto ou filho da mesma casa (o tablet e quem saiu da casa não), e só quem mantém ligadas **"Casa e família" e "Resumo da manhã"**. Contas desligadas continuam tirando só as contas.
- **Nunca derruba o resto:** se ler tarefas ou lembretes falha, o aviso sai só com compromissos e contas. Pode sair um aviso só com a casa, sem contas e sem compromissos (título "Seu dia", abre `/quadro`).
- **Arquivos:** `lib/quadro/avisos-casa.ts`, `lib/quadro/avisos-compromissos.ts` (`montarResumoDaManha` ganhou o 3º parâmetro), `services/avisos-casa.ts`, `services/avisos-casa-repo.ts`, `services/avisos-compromissos.ts` (`montarExtrasDoResumo`), `services/push.ts` (`ExtrasDoAviso.casa`), `services/quadro-repo.ts` (exporta os leitores de linha) e a rota. Testes de regra, serviço, repo e envio.
- **Decisão minha, para objetar:** lembrete de hoje aparece no resumo mesmo se a hora marcada é antes das 8h (não some em silêncio).

## Falta (Casa e família)
- [ ] **Pergunta aberta ao Célio:** lembrete **com hora** deve avisar na hora marcada? A decisão de 13/12 só cobre "atribuição na hora + prazo no resumo".
- [ ] Teste real no celular.

## Falta (outros grupos, na ordem que ele escolher)
Cartão e orçamento · Vencimentos (veículos, CNH, aniversários já existem) · Muse e sistema. Cada um com a sua chave (nova coluna, migration só com "pode aplicar"), o urgente na hora e o resto no resumo. O "Mostrar valores" entra junto com o primeiro grupo que tiver valor (Cartão e orçamento), com a atualização do `lgpd-inventario.md`.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push (nesta frente ele já autorizou o push PR a PR); commits com `Co-Authored-By` e `Claude-Session`.
