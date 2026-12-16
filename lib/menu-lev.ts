import { ROTAS_CONFIG } from './configuracoes'
import { FERRAMENTAS } from './ferramentas'
import type { TomLista } from './lista-padrao'

// Os dois menus do cabeçalho dos módulos. Só dados, sem React: o componente desenha e os testes conferem os caminhos.
// ☰ (esquerda) = menu do Levia: para onde ir. ⋮ (direita) = ações da tela, que mudam conforme o módulo.

export type IconeMenu = 'novo' | 'orcamento' | 'plano' | 'inicio' | 'contas' | 'projetos' | 'configuracoes' | 'seguranca' | 'senha' | 'lancar' | 'categorias' | 'bancos' | 'cartao' | 'adicionar' | 'conferir' | 'importar' | 'atualizar' | 'tag' | 'evolucao' | 'lista' | 'cofre' | 'quadro' | 'veiculo' | 'personalizar' | 'avisos'

// `href` nulo = ainda não existe (aparece apagado, com a `nota`).
// `valor`, `tom` e `ponto` aparecem à direita da linha (ex.: o número de lançamentos a conferir, com o ponto de aviso).
export type ItemMenu = { rotulo: string; href: string | null; icone: IconeMenu; nota?: string; valor?: string; tom?: TomLista; ponto?: boolean }
export type SecaoMenu = { titulo: string | null; itens: ItemMenu[] }

// Onde se cadastra o segundo aparelho (o menu ☰ destaca esta linha enquanto falta o segundo).
export const ROTA_OUTRO_APARELHO = ROTAS_CONFIG.outroAparelho
// Onde cada pessoa liga, desliga e move os blocos da tela inicial.
export const ROTA_PERSONALIZAR_INICIO = '/personalizar'
// Onde se gere a família (filhos, convites, tablets). O ☰ só mostra a linha a quem pode gerir.
export const ROTA_GERIR_FAMILIA = '/familia'
// Investimentos saiu da barra de abas de Contas (06/12/2026) e passou a ser aberto pelo ☰.
export const ROTA_INVESTIMENTOS = '/contas/investimentos'
// A análise do Levia (atenção, mês contra mês e próximos dias), aberta pelo ☰. docs/passagem-analises.md.
export const ROTA_ANALISES = '/analises'

export type ModuloId = 'contas' | 'projetos' | 'cofre' | 'quadro' | 'veiculos' | 'analises'

const rotaDe = (id: 'banco' | 'planejamento' | 'cofre' | 'quadro' | 'veiculo') => FERRAMENTAS.find((f) => f.id === id)?.href ?? '/'

// ☰: Início, os módulos do Levia e as configurações. O tema e o Sair ficam no fim da folha (componente).
export const MENU_LEV: SecaoMenu[] = [
  {
    titulo: null,
    itens: [
      { rotulo: 'Início', href: '/', icone: 'inicio' },
      { rotulo: 'Contas', href: rotaDe('banco'), icone: 'contas' },
      { rotulo: 'Investimentos', href: ROTA_INVESTIMENTOS, icone: 'evolucao' },
      { rotulo: 'Análises', href: ROTA_ANALISES, icone: 'orcamento' },
      { rotulo: 'Projetos', href: rotaDe('planejamento'), icone: 'projetos' },
      { rotulo: 'Veículos', href: rotaDe('veiculo'), icone: 'veiculo' },
      { rotulo: 'Cofre de senhas', href: rotaDe('cofre'), icone: 'cofre' },
      { rotulo: 'Quadro da família', href: rotaDe('quadro'), icone: 'quadro' },
    ],
  },
  {
    titulo: 'Ajustes',
    itens: [
      { rotulo: 'Personalizar tela inicial', href: ROTA_PERSONALIZAR_INICIO, icone: 'personalizar' },
      { rotulo: 'Configurações', href: ROTAS_CONFIG.inicio, icone: 'configuracoes' },
      { rotulo: 'Cadastrar outro aparelho', href: ROTA_OUTRO_APARELHO, icone: 'seguranca' },
      { rotulo: 'Trocar senha', href: ROTAS_CONFIG.trocarSenha, icone: 'senha' },
    ],
  },
]

// ⋮: o que se pode fazer a partir das telas de cada módulo. Projetos tem ações por tela (abaixo); aqui fica o padrão do módulo.
export const ACOES_POR_MODULO: Record<ModuloId, SecaoMenu[]> = {
  // Contas: só a ação rápida. Para onde ir (categorias, importar, conferir...) fica na lista embaixo das telas (`lib/listas-contas.ts`) e em Configurações.
  contas: [{ titulo: null, itens: [{ rotulo: 'Lançar gasto ou entrada à mão', href: '/contas/lancamento', icone: 'lancar' }] }],
  projetos: [],
  cofre: [],
  quadro: [],
  veiculos: [],
  analises: [],
}

// ⋮ da lista de projetos: criar um projeto abre a lista já com o formulário aberto.
export const ACOES_LISTA_PROJETOS: SecaoMenu[] = [{ titulo: null, itens: [{ rotulo: 'Novo projeto', href: '/projetos?novo=1', icone: 'novo' }] }]

// ⋮ da tela de um projeto: pula para cada parte da tela (âncoras). As configurações abrem numa folha (`painel` do cabeçalho).
export const ACOES_TELA_PROJETO: SecaoMenu[] = [
  {
    titulo: 'Ir para',
    itens: [
      { rotulo: 'Orçamento previsto', href: '#orcamento', icone: 'orcamento' },
      { rotulo: 'Plano por mês', href: '#plano', icone: 'plano' },
    ],
  },
]

// ⋮ da lista de veículos: criar um veículo abre a lista já com o formulário aberto.
export const ACOES_LISTA_VEICULOS: SecaoMenu[] = [{ titulo: null, itens: [{ rotulo: 'Novo veículo', href: '/veiculos?novo=1', icone: 'novo' }] }]

// ⋮ da tela de um veículo: abrem a mesma tela com o formulário já aberto (?abastecer=1, ?servico=1, ?gasto=1 e ?km=1). As configurações abrem numa folha (`painel` do cabeçalho).
export const acoesTelaVeiculo = (id: string): SecaoMenu[] => [
  {
    titulo: null,
    itens: [
      { rotulo: 'Registrar abastecimento', href: `/veiculos/${id}?abastecer=1`, icone: 'lancar' },
      { rotulo: 'Registrar serviço', href: `/veiculos/${id}?servico=1`, icone: 'lancar' },
      { rotulo: 'Lançar gasto', href: `/veiculos/${id}?gasto=1`, icone: 'lancar' },
      { rotulo: 'Atualizar km', href: `/veiculos/${id}?km=1`, icone: 'evolucao' },
    ],
  },
]
