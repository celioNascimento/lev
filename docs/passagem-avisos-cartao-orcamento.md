# Levia – passagem: avisos de Cartão e orçamento no celular (13/12/2026)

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

## Falta
- [ ] "Pode aplicar" da migration na homologação (depois do teste local/preview).
- [ ] PRs 2, 3 e 4.
- [ ] Teste real no celular.

## Regras (iguais)
Só homologação; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
