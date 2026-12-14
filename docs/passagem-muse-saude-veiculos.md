# Levia – passagem: Muse lê a Saúde financeira e os Veículos (13/12/2026)

Complementa `passagem-muse.md` (rotas e chave), `passagem-saude.md` (aba Saúde) e `passagem-veiculos.md` (módulo Veículos). **Status: duas rotas de leitura novas, sem migration. O Muse precisa reler o OpenAPI (`/api/muse/openapi`) para enxergá-las. Teste real no Muse é do Célio.**

## Decisões do Célio (13/12)
- **Só leitura agora.** Escrever em veículos (propor km, abastecimento ou serviço, com confirmação) fica para uma etapa depois.
- **Saúde = a aba Saúde financeira.** O Muse lê: alertas de orçamento, ritmo do mês, reserva de emergência, peso do cartão e conferência.
- **Reserva:** só meses cobertos e faixa (baixa, boa, forte). Sem saldo, sem valor investido, sem média mensal.
- **Conferência:** só a quantidade de lançamentos a conferir.
- **Veículos:** o Muse lê vencimentos, manutenção, km e consumo, e custos (só agregados).
- **Identificação do veículo:** só apelido, tipo e ano. Placa, marca, modelo, valor de compra e ids ficam no Levia.
- **Só casa Família:** a CNH (casa pessoal) e os veículos do espaço Meu continuam fora, como já era a regra da chave.
- **Entrega:** as chaves atuais passam a ler as rotas novas, sem escopo novo e sem gerar outra chave.

## Rotas (`GET`, `Authorization: Bearer <chave>`, mesmo molde `responderMuse`, 60 pedidos/min)
- `/api/muse/saude` (objeto): `mes`, `semRenda`, `gastoPct`, `projecaoPct`, `ritmo` (tranquilo, atencao, estourado), `reservaMeses`, `reservaFaixa`, `cartaoPctRenda`, `cartaoParcelasFuturas`, `conferirPendentes`, `orcamentosPerto`, `orcamentosEstourados`, e `orcamentosEmAlerta` (os 5 tetos de maior percentual usado: grupo, sub, teto, gasto, percentualUsado, estado). Sem renda, reserva ou cartão, o campo vem nulo.
- `/api/muse/veiculos` (lista): um item por veículo ativo com `apelido`, `tipo`, `ano`, `kmAtual`, `kmAtualEm`, `consumoMedio`, `consumoUltimo`, `consumoUnidade` (km/l ou km/kWh), `pedemAtencao`, `gastoMes`, `gastoAno`, `custoPorKmMes`, `custoPorKmAno`, mais `vencimentos` (nome, venceEm, estado, texto) e `manutencao` (item, estado, texto, ultimaData, ultimoKm). Veículo arquivado não sai.

## Como foi feito
- Cálculo: o Levia calcula, o Muse só explica. Saúde usa `avaliarSaude` (a mesma da aba); Veículos usa os mesmos montadores da tela do veículo (`montarDinheiroDoVeiculo`, `montarManutencao`, `montarVencimentos`, `calcularConsumo`).
- Código: `lib/muse/saude.ts`, `lib/muse/veiculos.ts` (puros, passam pela lista branca), `services/muse-saude-leitor.ts`, `services/muse-veiculos-leitor.ts` (chave de SERVIÇO presa à `casa_id` da chave), rotas em `app/api/muse/saude` e `app/api/muse/veiculos`.
- Presente oculto sai antes de qualquer soma (`lerBase` e `semPresenteOculto`). Nada é gravado.
- Lista branca (`lib/muse/lista-branca.ts`) com 5 entradas novas, travadas por teste; o teste de proibidos agora inclui placa, marca, modelo e valorCompra. OpenAPI com as duas rotas e teste que compara com a lista branca.

## Testes
`lib/muse/saude.test.ts`, `lib/muse/veiculos.test.ts` (nada de placa, marca, valor de compra, ids nem compra individual; arquivado fora; nulos em vez de zero), `lista-branca.test.ts`, `openapi.test.ts` e a cobertura que exige `responderMuse` em toda rota.

## Para o Célio testar no Muse
1. Pedir ao Muse para reler o OpenAPI do Levia.
2. "Como está a saúde financeira da casa?", "Algum orçamento estourou?", "Quantos meses a reserva cobre?".
3. "Tem algo vencendo nos carros?", "Está na hora de trocar o óleo?", "Quanto gastei com o carro este ano?".
4. Conferir que ele **não** sabe a placa, nem a CNH, nem um veículo do espaço Meu, e que a reserva sai só em meses.

## Fora desta entrega (precisa de nova rodada de desenho)
- Muse propor km, abastecimento ou serviço feito, com confirmação no Levia.
- CNH e veículos do espaço Meu para o Muse (mudaria a regra "só Família" da chave).
- Texto da política de privacidade com a Meta como destinatária desses dados (advogado). Ver `lgpd-inventario.md`, seção 3.5 (já atualizada).

## Regras (iguais)
Só homologação antes de produção; migration só com "pode aplicar" (esta entrega não tem); sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push.
