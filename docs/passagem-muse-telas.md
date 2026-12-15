# Levia – passagem: Muse em duas telas, configuração e aceite (15/12/2026)

Complementa `passagem-muse.md` (chaves e conexão), `passagem-muse-agenda.md` (pedidos e confirmação) e `passagem-avisos-muse.md` (aviso no celular).

**Status (15/12): implementado em `feat/muse-telas-separadas`, sem migration. O Célio faz o merge.**

## Pedido e decisões do Célio (15/12)
- Pedido: o aceite e a configuração do Muse estavam na mesma tela (`/seguranca/muse`). Mostrar as **configurações em um lugar** e as **demandas para aceitar em outro**.
- **Onde mora o aceite:** tela própria, fora de Configurações (é uma caixa de entrada, não uma configuração): **`/pedidos-do-muse`**, aberta pela faixa da home, pelo aviso no celular e pelo ☰.
- **Configuração:** continua em Configurações > Muse (`/seguranca/muse`), só com gerar chave, Minhas chaves e Como conectar. No topo, um **card "N pedidos do Muse aguardando → Ver pedidos"**, só quando há pedido; a linha "Muse (agente da Meta)" em Configurações mostra o número à direita, com o ponto de atenção.
- **Conteúdo do aceite:** só os pendentes, como antes (Confirmar e Recusar, validade de 24 h). Nenhuma regra mudou: só de lugar.

## Decisões do Claude, para objetar
- **☰:** a linha "Pedidos do Muse" só aparece **enquanto há pedido esperando** (com o número e o ponto), no fim da primeira lista; sem pedido não pesa o menu de quem não usa o Muse. O número é lido quando o menu abre (como o aviso do segundo aparelho) e, sem resposta, a linha não aparece.
- **Rodapé da tela de aceite:** uma linha "Chaves e conexão do Muse" leva à configuração.
- **Avisos já enviados ao celular** apontavam para `/seguranca/muse`: continuam abrindo a configuração, onde o card leva ao pedido. Os novos já abrem `/pedidos-do-muse`.

## Como ficou
- `lib/muse/rotas.ts`: `ROTA_PEDIDOS_DO_MUSE` e `ROTA_CONFIG_DO_MUSE`, usados pelo aviso (`lib/muse/avisos.ts`), pela faixa da home (`lib/home/fontes.ts`), pelo ☰ e por Configurações.
- `app/pedidos-do-muse/page.tsx` + `components/PedidosDoMuseServidor.tsx`: lê a sessão, só adulto com senha + código vê a lista (`listarPedidosDoMuse`); quem não pode vê o aviso de sempre. `components/PedidosDoMuse.tsx` (Confirmar/Recusar) não mudou.
- `components/MuseConfigServidor.tsx` (antes `ChavesDoMuseServidor`; ver `passagem-muse-config.md`): sem a lista de pedidos; no início lê só a **contagem** (`contarPedidosPendentes`, em `services/muse-decisoes.ts`; falha de leitura vira zero) e mostra `components/AvisoDePedidosDoMuse.tsx`.
- Configurações: `secoesConfig({ pedidosDoMuse })` (`lib/configuracoes.ts`) põe valor, tom e ponto na linha do Muse; `PainelConfiguracoesDaPessoa` lê a contagem.
- ☰: `hooks/usePedidosNoMenu.ts` (confere só com o menu aberto) usa a ação `contarPedidosAcao` (`app/seguranca/muse/pedidos-acoes.ts`, que também revalida `/pedidos-do-muse`); `components/MenuLev.tsx` acrescenta a linha.
- Testes: `components/AvisoDePedidosDoMuse.test.tsx`, `hooks/usePedidosNoMenu.test.ts`, `components/MenuLev.test.tsx`, `components/PainelConfiguracoes.test.tsx`, `services/muse-decisoes.test.ts`, `lib/muse/avisos.test.ts`, `lib/home/fontes.test.ts`. Suíte completa passando; eslint limpo; `tsc` só com o erro antigo de `app/layout.tsx`.

## Para o Célio testar (preview da Vercel)
1. Com um pedido do Muse esperando: a faixa da home abre **Pedidos do Muse**; o ☰ mostra "Pedidos do Muse" com o número; Configurações mostra o número na linha do Muse.
2. Em **Pedidos do Muse**: Confirmar e Recusar funcionam como antes; o rodapé leva às chaves.
3. Em **Configurações > Muse**: só chaves e conexão, com o card de pedidos aguardando no topo; sem pedido, o card some.
4. Sem pedido esperando: o ☰ não mostra a linha.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By`.
