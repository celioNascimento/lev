# Levia – passagem: avisos de Vencimentos no celular (13/12/2026)

**Estado (13/12):** PR única implementada e empurrada (`feat/avisos-vencimentos`), **sem migration**. PRs 1 a 4 de Cartão e orçamento mescladas; falta o teste real no celular dos grupos Casa e família, Cartão e orçamento e Vencimentos.

Continua `passagem-avisos-cartao-orcamento.md`. Aqui: o terceiro grupo de avisos, **Vencimentos** de veículos (ver `passagem-veiculos.md`, PR 5).

## Decisões do Célio (13/12)
- **O que avisa:** IPVA, licenciamento, seguro e "Outro" dos veículos. **Fora deste grupo:** CNH e manutenção por km ou data (ficam para depois).
- **Quando:** 30 dias, 7 dias, véspera e no dia.
  - **30 e 7 dias:** no resumo das 8h.
  - **Véspera e dia:** aviso separado, às 8h.
  - **Vencido (sem pagamento):** avisa **uma vez**, no dia seguinte, e para.
- **Quem recebe:** adultos pelo espaço (Família os dois, Meu só o dono). Filho e tablet nunca.
- **Chave:** reaproveita "Contas e agenda" (`contas`, sem migration). Desligar contas desliga vencimentos.
- **Valor:** sem valor no aviso (o vencimento não guarda valor).
- **Sem duplicar com contas:** vencimento que já tem conta a pagar ligada **não avisa**; quem avisa é o aviso de contas das 8h. O aviso de vencimento só sai enquanto não existe conta ligada.

## Suposições do Claude (avisar se discordar)
1. Vencimento pago (conta ligada com pagamento) nunca avisa: a regra "tem conta ligada" já cobre.
2. Veículo arquivado nunca avisa.
3. Renovar (nova data) recomeça a sequência de avisos da nova data.
4. "Vencido" sai em aviso próprio (como véspera e dia), não no resumo.
5. Os marcos são exatos: se o vencimento é cadastrado com menos de 30 dias, o aviso de 30 dias nunca sai (o de 7 dias sai); se o cron falhar num dia, o marco daquele dia se perde.

## O que a PR entrega (sem migration)
- **Regras puras** em `lib/veiculos/avisos-vencimentos.ts` (`eventosDeVencimento`, `avisoDeVencimento`, `linhaDoResumoDeVencimento`): `diasEntre(hoje, venceEm)` em 30, 7, 1, 0 ou -1. Texto: "IPVA · Gol vence em 7 dias" / "vence amanhã" / "vence hoje" / "venceu ontem" (`nomeDaConta`). Aviso próprio abre `/veiculos/<id>`.
- **Serviço** `services/avisos-vencimentos.ts` (`montarAvisosDeVencimentos`) e **repo** `services/avisos-vencimentos-repo.ts` (cliente de serviço, lê só a casa pedida, sem CNH, com `veiculos(apelido, arquivado_em)`; tabela ausente = sem aviso). Reaproveita `lerCasasComAviso`.
- **Não repete:** chave `venc:<vencimento>:<data>:<marco>` em `avisos_compromissos_enviados` (faxina de 7 dias; a chave só tem ids e data, sem nome).
- **Resumo das 8h:** `ExtrasDoAviso.vencimentos` e 5º parâmetro de `montarResumoDaManha` ("Vencimentos: IPVA · Gol vence em 7 dias, ..."); só vencimento já basta para mandar o resumo ("Seu dia").
- **Cron das 8h** (`avisar-contas`): véspera, dia e vencido saem por `criarAvisadorBasicoDoServidor`; se ler os vencimentos falhar, o resto sai como sempre.
- **Tela de Avisos:** a descrição da chave "Contas a pagar" passa a citar os vencimentos de veículo.

## Pontos para o Célio objetar
- Desligar "Contas a pagar" também desliga os avisos de vencimento (a chave é a mesma).
- Se ler os compromissos do resumo falhar (`extras` vazio), as frases de 30 e 7 dias do dia se perdem e as chaves já foram reservadas (mesmo comportamento do cartão).
- A leitura do cron passa a ler os vencimentos de cada casa com aviso ligado, todo dia às 8h (poucos registros por casa).
- O valor do IPVA/seguro não aparece: só depois de criar a conta a pagar o aviso de contas leva o valor.

## Falta
- [x] Implementação e testes (4.047 testes; eslint limpo; `tsc` só com o erro antigo de `LayoutProps`).
- [ ] Merge do Célio.
- [ ] Teste real no celular (Casa e família, Cartão e orçamento, Vencimentos).
- [ ] Próximo grupo: Muse e sistema (ou CNH e manutenção, que ficaram fora deste).

## Regras (iguais)
Só homologação; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
