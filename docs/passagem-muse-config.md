# Passagem: Configurações > Muse enxuta (hub + telas curtas)

Branch `feat/muse-config-enxuta`. Segue `passagem-muse-telas.md` (aceite separado em `/pedidos-do-muse`).

## Por que
A tela `/seguranca/muse` juntava aviso longo, formulário, lista de chaves e passo a passo: informação demais de uma vez. Agora é uma lista de atalhos e cada assunto tem a sua tela curta.

## Telas
| Rota | O que é | Componente |
| --- | --- | --- |
| `/seguranca/muse` | Início: aviso de pedidos (se houver), 2 linhas sobre a Meta e 4 atalhos | `HubDoMuse` |
| `/seguranca/muse/chaves` | Minhas chaves, compactas | `ListaDeChavesDoMuse` |
| `/seguranca/muse/nova-chave` | Gerar chave (nome + o que pode fazer) | `NovaChaveDoMuse` |
| `/seguranca/muse/como-conectar` | Passo a passo + endereço do OpenAPI | `ComoConectarMuse` |
| `/seguranca/muse/o-que-ve` | O que sai, o que lê, o que propõe, o que nunca sai | `OQueOMuseVe` |

- Todas as páginas são finas e usam `components/MuseConfigServidor.tsx` (`tela="inicio" | "chaves" | ...`): sessão, aal2, lista de chaves, URL base (`MUSE_URL_PUBLICA` ou cabeçalhos). Rotas em `lib/muse/rotas.ts`.
- Chave na lista: uma linha com nome e estado, outra com "vale até". Ao tocar (`<details>`): prefixo, escopo, criação, último uso e Revogar (com confirmação "Sim, revogar").
- Chave nova aparece **uma vez**, na própria tela de gerar. "Já guardei a chave" apaga e leva a Minhas chaves. No limite de 2 ativas o botão fica desligado e há link para Minhas chaves.
- `acoes.ts`: `revalidatePath('/seguranca/muse', 'layout')` para o início e as telas de dentro refletirem a mudança.

## Textos (revisar!)
Todo o texto fica em `lib/muse/textos.ts` e é testado. O texto antigo estava **desatualizado** (dizia que o Muse só lia contas/mês/agenda e que nada de veículos saía). Agora diz, conforme as passagens do Muse: lê também orçamentos, gastos por categoria, previsão, saúde financeira (sem saldo da reserva) e veículos da família; com a chave "Leitura e agenda" só **propõe** compromissos, conta avulsa, gasto manual, plano com custo e lançamentos de veículo, tudo só depois de confirmar em Pedidos do Muse (24 h). Nunca sai: filhos e pedidos deles, presente oculto, investimentos, projetos, CNH e veículos do espaço Meu, placa/marca/modelo/valor de compra. Mudou uma regra do Muse, mude `textos.ts`.

## Testes
`HubDoMuse.test.tsx` (hub, Como conectar, O que o Muse pode ver), `NovaChaveDoMuse.test.tsx`, `ListaDeChavesDoMuse.test.tsx` (substituem `ChavesDoMuse.test.tsx`). Suíte completa: 459 arquivos / 4521 testes; eslint e tsc só com o erro antigo `LayoutProps`.

## Ainda não feito / atenção
- Nada de migration nem de dados reais.
- A rota `/seguranca/muse` continua a mesma (links existentes seguem valendo).
