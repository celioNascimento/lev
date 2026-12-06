# Lista padrão do Lev (o modelo de Configurações em todas as camadas)

Atualizado em 2026-12-04. Decisão do Célio: o modelo de lista de Configurações (cards com rótulo de seção; linhas com ícone, título, descrição e seta) é o melhor do app e passa a valer em todas as camadas, segmentando cada função com clareza.

## Decisões (04/12)
- **Onde vale:** home (ferramentas), menus ☰ e ⋮, telas-hub de cada ferramenta e telas de detalhe.
- **Telas de números** (Mês, Cartão, Saúde, Investimentos): números no topo e, embaixo, a lista de para onde ir.
- **Linha com informação:** pode mostrar valor ou aviso à direita, antes da seta (ex.: "3" com ponto de aviso).
- **⋮ x lista:** a lista embaixo navega; o ⋮ fica só com ações rápidas da tela (em Contas: lançar à mão; mais "Configurar..." quando a tela tem painel).
- **☰:** Tema vira linha com o valor atual à direita (toque abre Automático/Claro/Escuro); Sair é um card à parte, em vermelho.
- **Ordem de entrega (PRs separados):** 1) componente base + Contas + menus (esta entrega); 2) home e telas-hub (Projetos, Veículos, Quadro, Cofre, Tags, Orçamentos); 3) telas de detalhe (cartão, categoria, projeto, veículo).

## Entrega 2 (feat/lista-padrao-home-hubs) — home feita
As ferramentas da home viram um card "Ferramentas" no modelo de lista (ícone, título, descrição, seta; "Em breve" apagado). `Ferramenta` ganhou o campo `icone`; `listaDasFerramentas` monta a lista; `FerramentaCard` foi removido. Projetos, Veículos, Cofre, Quadro e Tags **não** foram convertidos: são listas de dados ou abas, não menus de navegação (ver a pergunta em aberto no PR).

## Entrega 3 (feat/lista-padrao-hubs-dados) — decisões por boas práticas (04/12, "aparamos aresta depois")
O Célio delegou a decisão. Critério: o modelo de lista é para **navegar** e para **linhas de dados tocáveis**; abas de visões irmãs continuam abas.
- **Projetos, Veículos e Tags:** as linhas passam ao mesmo desenho (título, descrição, valor à direita, seta), em cards com rótulo ("Seus projetos", "Seus veículos", "Suas tags"). Os recolhidos (Concluídos e cancelados, Arquivados) ficam recolhidos, com a lista dentro. Veículo com algo vencido ou perto ganha a etiqueta âmbar "N pedem atenção" (campo `aviso` do `ItemLista`). Dados em `lib/projetos/lista.ts`, `lib/veiculos/lista.ts`, `lib/financas/tags-lista.ts`.
- **Cofre e Quadro da Família:** **ficam com abas.** São visões irmãs dos mesmos dados (senhas, notas...; agenda, compras, tarefas...), e trocar por lista acrescentaria um nível de navegação a cada uso.
- **Orçamentos:** sem mudança (tela de formulário de tetos, não de navegação).
- **Telas de detalhe:** já seguem o padrão (⋮ só com ações rápidas e atalhos no corpo: tela do projeto, do veículo e do cartão). A tela do cartão ganhou "Cuidar do cartão" (fechamento e vencimento, importar extratos); a conferência da fatura continua no atalho do topo, que leva o mês certo.
- Se algo incomodar no uso, é para ajustar depois: as linhas e o que fica em abas são só dados e posição.

## Entrega 1 (feat/lista-padrao) — feito
| Camada | Arquivos |
|---|---|
| Tipos (puro) | `lib/lista-padrao.ts` (`ItemLista`, `SecaoLista`, `IconeLista`) |
| Dados das telas | `lib/listas-contas.ts` (`LISTA_MES`, `LISTA_CARTAO`, `LISTA_INVESTIMENTOS`, `listaSaude`); Configurações segue em `lib/configuracoes.ts`; ☰ e ⋮ em `lib/menu-lev.ts` |
| Desenho | `components/ListaDeCards.tsx` (`ListaDeCards`, `CartaoDaLista`, `LinhaBotao`), `components/icones-lista.ts` (nome do ícone → desenho), `components/LinhaTema.tsx` |
| Telas | `PainelConfiguracoes`, `FolhaMenu` (base de ☰ e ⋮), `MenuLev`, `MenuAcoes`, `PainelMes`, `PainelCartoes`, `PainelSaude`, `PainelInvestimentos` |
| Testes | `ListaDeCards.test.tsx`, `listas-contas.test.ts` e os testes de cada tela |

Regras para telas novas:
- Lista de navegação = dados em `lib/` (sem React) + `<ListaDeCards secoes={...} />`. Linha que faz algo em vez de abrir tela usa `LinhaBotao` dentro de `CartaoDaLista`.
- `variante="folha"` dentro de folhas que sobem de baixo (sem moldura própria); `cartao` (padrão) nas telas.
- Ícone novo: acrescentar o nome em `IconeLista` e o desenho em `icones-lista.ts` (o tipo `Record` obriga).
- Descrição é opcional nas folhas (compacto); nas telas, escreva uma linha dizendo o que a tela faz.

Ajustes em relação ao combinado: "Onde o dinheiro foi" e "De onde veio" são cards dentro da aba Mês, não telas próprias, então não viram linha; no card Analisar entraram Orçamentos, Tags e Categorias. Na Saúde, o contador "N em alerta" já existe no card de orçamentos e não se repete na lista; só a Conferência mostra contador.

O ⋮ de Contas perdeu a navegação (categorias, nomes dos bancos, importar...): ela agora está nas listas de Mês, Cartão, Saúde e Investimentos e em Configurações (☰). Telas sem lista (extrato, categoria, cartão aberto) chegam lá pelo ☰ > Contas ou Configurações; as telas de detalhe ficam para a entrega 3.

## Fora desta entrega
Home, Projetos, Veículos, Quadro da Família, Cofre de senhas, Tags, Orçamentos e telas de detalhe. Contador de Conferência na aba Mês (exigiria consulta extra).

## Configurações por assunto (06/12/2026, feat/configuracoes-por-assunto)
Decisão do Célio: a tela Configurações passa a ter seções por assunto, e a segurança vem para dentro dela.
- **Seções** (`SECOES_CONFIG`, `lib/configuracoes.ts`): **Perfil e segurança** (Meu perfil, Trocar senha, Cadastrar outro aparelho), **Contas e cartões** (Cartão, Nomes dos bancos, Espaço de cada conta, Contas que aparecem, Adicionar outro banco quando a conexão bancária está ligada), **Categorias e tags** (Categorias, Tags), **Dados** (Conferir fatura com o app, Importar extratos) e **Privacidade** (como antes). A seção "Ajustes" deixou de existir.
- **Rotas novas em `ROTAS_CONFIG`:** `tags`, `trocarSenha`, `outroAparelho` (o ☰ usa as mesmas, sem repetir caminho).
- **Mantido:** o ☰ continua com "Cadastrar outro aparelho" (destacado enquanto falta o segundo) e "Trocar senha"; "Configurar tag" e "Configurar saúde financeira" continuam nas próprias telas **e** a opção está listada em Configurações; Avisos no celular (aba Pagar) e Personalizar tela inicial (☰ Ajustes) ficam onde estão.

