# Levia – passagem: avisos de CNH e manutenção no celular (13/12/2026)

**Estado (13/12):** PR única implementada e empurrada (`feat/avisos-cnh-manutencao`), **sem migration**. PR de Vencimentos (IPVA, licenciamento, seguro, Outro) já mesclada; teste real no celular dos grupos Casa e família, Cartão e orçamento e Vencimentos segue pendente.

Continua `passagem-avisos-vencimentos.md`. Aqui: **CNH** (`veiculo_vencimentos` tipo `cnh`, casa pessoal) e **manutenção** (`veiculo_planos` + `veiculo_manutencoes`), de `passagem-veiculos.md`.

## Decisões do Célio (13/12)
- **CNH:** 90, 30 e 7 dias antes no resumo das 8h; véspera, dia e vencida em aviso próprio às 8h (vencida avisa uma vez, no dia seguinte). Só ele recebe (a CNH mora na casa pessoal). CNH com conta a pagar ligada não avisa (o aviso de contas cobre).
- **Manutenção por data:** igual aos vencimentos (30 e 7 dias no resumo; véspera, dia e atrasada em aviso próprio).
- **Manutenção por km:** avisa **na hora** em que o km é registrado (leitura, abastecimento, serviço), se o item ficou "perto" ou "atrasada"; o texto mostra os km ("faltam 800 km", "passou 300 km").
- **Por ciclo de cada item** (o último serviço): um aviso de "perto" e um de "atrasada", vale o que chegar primeiro (km ou data). A chave inclui o id do item e a data e o km do último serviço: registrar novo serviço recomeça o ciclo.
- **Item sem registro** nunca avisa. **Veículo arquivado** nunca avisa.
- **Lembrete de km:** indicação do Claude, aceita: 30 dias sem registro de km, uma vez (por último registro), no resumo, só se o veículo tem item por km com serviço registrado.
- **Chave de liga/desliga:** reaproveita "Contas a pagar" (`contas`). Desligar contas desliga também CNH e manutenção.
- **Quem recebe:** adultos pelo espaço (Família os dois, Meu só o dono). Filho e tablet nunca. Sem valor no texto.

## Como funciona
- **Regras puras** em `lib/veiculos/avisos-manutencao.ts` (`eventosDeCnh`, `eventosDeManutencao` com `soKm`, `avisoDeCnh`, `avisoDeManutencao`).
- **Serviço** `services/avisos-manutencao.ts`: `montarAvisosDeManutencao` (rotina das 8h, CNH + manutenção) e `avisarManutencaoDoVeiculo` (na hora, só o que o km mudou). **Repo** `services/avisos-manutencao-repo.ts` (cliente de serviço, filtra por `casa_id`, tabela ausente = sem aviso).
- **Na hora:** `app/veiculos/avisar-manutencao.ts` roda depois da resposta (`after`) e nunca falha a ação. Ligado em `registrarKmAcao`, `registrarAbastecimentoAcao`, `atualizarAbastecimentoAcao` e `registrarServicoAcao`. A casa vem do login e do espaço; o repo lê só o veículo daquela casa.
- **Cron das 8h** (`avisar-contas`): véspera, dia e atrasada saem por `criarAvisadorBasicoDoServidor`; as frases de antecedência entram no resumo junto dos vencimentos (rótulo "Vencimentos:"). A rotina das 8h confere também o km como rede de segurança: o que já foi avisado na hora não repete (mesma chave).
- **"Perto" e lembrete de data no mesmo dia:** o lembrete de 7 dias sai e o "perto" é só reservado (silencioso), para não repetir no dia seguinte.
- **Retenção das chaves:** `manut:*` ficam **400 dias** na faxina (`DIAS_DE_GUARDA_DAS_CHAVES_DE_MANUTENCAO`). Com os 7 dias normais, "perto" e "atrasada" repetiriam toda semana. `cnh:*` seguem os 7 dias (marcos exatos). LGPD: `docs/lgpd-inventario.md` atualizado.
- **Tela de Avisos:** a descrição da chave "Contas a pagar" cita CNH, manutenção e o lembrete de km.

## Pontos para o Célio objetar
- **Primeira rodada:** itens que já estão "atrasada" ou "perto" hoje geram um aviso cada, uma vez, na primeira manhã (ou no próximo registro de km). Depois não repetem até um novo serviço.
- **Chave única:** desligar "Contas a pagar" desliga CNH e manutenção.
- **Rótulo do resumo:** as frases de manutenção aparecem sob "Vencimentos:" no resumo das 8h (ex.: "Óleo · Gol: faltam 800 km"). Posso trocar por um rótulo próprio em outra PR.
- **Km apagado:** apagar leitura ou abastecimento não dispara aviso (só registrar ou editar).
- **Marcos exatos:** vencimento/CNH cadastrado com menos de 90 (ou 30) dias não recebe o marco que já passou; se o cron falhar num dia, o marco do dia se perde (o de "perto" e "atrasada" não, pois são estados).
- **Resumo:** se ler os compromissos do resumo falhar, as frases do dia se perdem e as chaves já foram reservadas (mesmo comportamento do cartão).
- **Leitura do cron:** cada casa com aviso ligado lê planos, serviços, leituras e abastecimentos dos veículos (até 5.000 linhas por tabela) todo dia às 8h.

## Falta
- [x] Implementação e testes (4.07x testes; eslint limpo; `tsc` só com o erro antigo de `LayoutProps`).
- [ ] Merge do Célio.
- [ ] Teste real no celular (Casa e família, Cartão e orçamento, Vencimentos, CNH e manutenção).
- [ ] Próximo grupo: **Muse e sistema** (último dos quatro grupos de avisos).

## Regras (iguais)
Só homologação; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By`.
