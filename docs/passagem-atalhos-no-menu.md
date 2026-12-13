# Levia – passagem: atalhos das abas de Contas passam para o ⋮ (13/12/2026)

Muda a decisão de 04/12 ("as listas ficam embaixo das telas"): os cards de atalhos e de avisos que terminavam as abas ficavam deslocados, no meio do conteúdo. Pedido do Célio (13/12): **tirar os cards das abas e levar tudo para o ⋮ de cada aba**; o card "Avisos no celular" vai para Configurações › Avisos.

## O que mudou (4 PRs cumulativos, sem migration)
| PR | Aba | O que saiu da tela | Onde ficou |
|---|---|---|---|
| 1 | Mês | cards Analisar e Cuidar dos dados | ⋮ (`ACOES_MES`), nos mesmos dois grupos |
| 2 | Cartão | card Cuidar do cartão | ⋮ (`ACOES_CARTAO`), abaixo do lançar à mão |
| 3 | Saúde | card Acompanhar | ⋮ (`acoesSaude`), com o contador e o ponto da Conferência; a bolinha da aba continua |
| 4 | Pagar | card Avisos no celular | ⋮ (`ACOES_PAGAR`) → Configurações › Avisos (a tela já existia) |

## Como é feito
- `lib/listas-contas.ts` agora tem as ações de cada aba (`SecaoMenu[]`); `CabecalhoModulo`/`CabecalhoSaldos` recebem `acoes`.
- `ItemMenu` (lib/menu-lev.ts) aceita `valor`, `tom` e `ponto` (o número da Conferência) e o ícone `avisos`.
- A aba Pagar não carrega mais as preferências de aviso (uma leitura a menos).
- **Segunda rodada (13/12, auditoria da aplicação toda):** Investimentos (card Dados → `ACOES_INVESTIMENTOS`) e a tela de um cartão (card Cuidar do cartão → `ACOES_CARTAO_DETALHE`) também passaram para o ⋮; o card "Personalizar a tela inicial" saiu do Início (continua em ☰ › Ajustes) e "Gerir a família" virou uma linha em Configurações, sem o link solto no Quadro. Nenhuma tela de Contas termina mais com card de atalhos.

## Merge
Os 4 PRs são **cumulativos** (cada um contém os anteriores e todos apontam para a `main`): pode mesclar em ordem ou só o último. Nada de PR apontando para a branch do anterior.

## Já estava certo (auditoria 13/12)
Projeto, Veículo, Tag e Saúde guardam as configurações numa folha do ⋮ (a zona de perigo vai junto); Configurações reúne Avisos, Muse, Widget, categorias, tags, importar e privacidade; a aba "Segurança" do Cofre é do próprio cofre. O ☰ › Ajustes repete Trocar senha e Cadastrar outro aparelho de propósito.

## Falta
- [ ] Testar no celular: o ⋮ de cada aba abre com os atalhos, a Saúde mostra "4 · Pede atenção" na Conferência e Pagar leva a Configurações › Avisos.
- [ ] O botão "+" flutuante cobre o fim de algumas telas (visto nos prints): ajuste de espaço no rodapé, fora desta entrega.

## Gerir a família (13/12)
A porta para `/familia` saiu do fim do Quadro (era um link solto) e virou a linha "Gerir a família" em Configurações › Perfil e segurança. Só aparece para adulto com permissão de gerir e com a chave do cadastro ligada (`lib/familia/pode-gerir.ts`; a leitura fica em `components/PainelConfiguracoesDaPessoa.tsx`, dentro de Suspense: a lista abre na hora e a linha chega depois). Sem migration.
