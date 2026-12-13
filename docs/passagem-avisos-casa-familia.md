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

## O que a PR 1 de Casa e família entrega (`feat/avisos-casa-familia`)
- **Chave nova `casa`** ("Casa e família") em `avisos_preferencias`; adulto e filho veem a chave; o tablet não. Sem linha = tudo ligado.
- **Migration `20261213160000_avisos_casa.sql`: UMA COLUNA** (`casa boolean not null default true`). **NÃO APLICADA** (só com "pode aplicar" do Célio). O código já tolera a coluna ausente: as leituras usam `select('*')` e o filtro de quem desligou trata erro como "ninguém desligou"; só **gravar** a chave nova falha até a migration ser aplicada. Aplicar antes ou logo depois do merge.
- **Filtro:** `comChaveDeCasa` (`services/quadro-avisos.ts`) + `quemDesligouACasa` (`services/quadro-avisos-repo.ts`) dentro de `criarAvisadorDoServidor`; vale para pedidos, convites, tarefas e lembretes.
- **Serviços:** `criarCompromisso`/`editarCompromisso`, `criarTarefa`/`editarTarefa`, `criarLembrete`/`editarLembrete` ganharam o parâmetro opcional `avisar` (padrão `semAviso`, então testes e o caminho do Muse não avisam). `app/quadro/acoes.ts` passa o avisador, que roda depois da resposta (`after`) e nunca atrapalha o que a pessoa fez.
- **Textos:** `lib/quadro/avisos.ts` (`avisoNovoConvite`, `avisoNovaTarefa`, `avisoNovoLembrete`, `diaCurto`).
- **Testes:** textos, três serviços, filtro, repo e chaves. Suíte completa 3917 ok, eslint limpo, `tsc` só com o erro antigo do `LayoutProps`. **Não testado no celular.**
- Compromisso criado pelo Muse (pedido confirmado) **não avisa** os convidados na hora; eles seguem recebendo "1 hora antes" e véspera. Fica como está até o Célio decidir.

## Falta (Casa e família)
- [ ] **PR 2:** prazo de tarefas (hoje e atrasadas) e lembretes do dia no resumo das 8h, controlados por `casa` e `resumo`.
- [ ] **Pergunta aberta ao Célio:** lembrete **com hora** deve avisar na hora marcada? A decisão de 13/12 só cobre "atribuição na hora + prazo no resumo".
- [ ] Teste real no celular.

## Falta (outros grupos, na ordem que ele escolher)
Cartão e orçamento · Vencimentos (veículos, CNH, aniversários já existem) · Muse e sistema. Cada um com a sua chave (nova coluna, migration só com "pode aplicar"), o urgente na hora e o resto no resumo. O "Mostrar valores" entra junto com o primeiro grupo que tiver valor (Cartão e orçamento), com a atualização do `lgpd-inventario.md`.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push (nesta frente ele já autorizou o push PR a PR); commits com `Co-Authored-By` e `Claude-Session`.
