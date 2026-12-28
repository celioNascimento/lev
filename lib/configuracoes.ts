// As telas de Configurações: a lista da página inicial e os caminhos, num só lugar (o menu ☰ usa os mesmos caminhos).
// Só dados, sem React.
import { ROTA_APLICATIVOS_CONECTADOS } from './mcp/consentimento'
import { ROTA_CONFIG_DO_MUSE } from './muse/rotas'
import { conexaoBancariaLigada } from './recursos'
import type { TomLista } from './lista-padrao'

export const ROTAS_CONFIG = {
  inicio: '/contas/configuracoes',
  meuNome: '/contas/configuracoes/meu-nome',
  avisos: '/contas/configuracoes/avisos',
  cartao: '/contas/configuracoes/cartao',
  espacoDasContas: '/contas/configuracoes/espaco-das-contas',
  nomesDosBancos: '/contas/configuracoes/nomes-dos-bancos',
  contasQueAparecem: '/contas/configuracoes/contas-que-aparecem',
  adicionarBanco: '/contas/configuracoes/adicionar-banco',
  conferirFatura: '/contas/configuracoes/conferir-fatura',
  importar: '/contas/importar',
  categorias: '/contas/categorias',
  tags: '/contas/tags',
  trocarSenha: '/seguranca/senha',
  outroAparelho: '/seguranca/configurar',
  aparelhosDoWidget: '/seguranca/widget',
  muse: ROTA_CONFIG_DO_MUSE,
  aplicativosConectados: ROTA_APLICATIVOS_CONECTADOS,
  familia: '/familia',
  privacidade: '/privacidade',
  termos: '/termos',
  meusDados: '/meus-dados',
  titular: '/titular',
  excluirConta: '/excluir-conta',
} as const

export type IconeConfig =
  | 'cartao'
  | 'bancos'
  | 'contas-visiveis'
  | 'adicionar'
  | 'conferir'
  | 'importar'
  | 'categorias'
  | 'espacos'
  | 'pessoa'
  | 'avisos'
  | 'privacidade'
  | 'termos'
  | 'dados'
  | 'excluir'
  | 'tag'
  | 'seguranca'
  | 'senha'
  | 'familia'

// `valor`, `tom` e `ponto` aparecem à direita da linha (ex.: o número de pedidos do Muse esperando).
export type ItemConfig = { rotulo: string; descricao: string; href: string; icone: IconeConfig; valor?: string; tom?: TomLista; ponto?: boolean }
export type SecaoConfig = { titulo: string; itens: ItemConfig[] }

const ITEM_FAMILIA: ItemConfig = {
  rotulo: 'Gerir a família',
  descricao: 'Cadastre quem faz parte da família e escolha o que cada pessoa pode ver e fazer.',
  href: ROTAS_CONFIG.familia,
  icone: 'familia',
}

// A lista das Configurações. "Gerir a família" só entra para quem pode gerir (adulto com permissão, chave ligada): quem decide é a tela.
// `pedidosDoMuse` (quantos pedidos esperam decisão) põe o número e o ponto de atenção na linha do Muse; zero não mostra nada.
export function secoesConfig({ gerirFamilia = false, pedidosDoMuse = 0 }: { gerirFamilia?: boolean; pedidosDoMuse?: number } = {}): SecaoConfig[] {
  return SECOES_CONFIG.map((secao) => {
    if (secao.titulo !== 'Perfil e segurança') return secao
    const itens = secao.itens.map((i) => (i.href === ROTAS_CONFIG.muse && pedidosDoMuse > 0 ? { ...i, valor: String(pedidosDoMuse), tom: 'atencao' as const, ponto: true } : i))
    return { ...secao, itens: gerirFamilia ? [...itens, ITEM_FAMILIA] : itens }
  })
}

export const SECOES_CONFIG: SecaoConfig[] = [
  {
    titulo: 'Perfil e segurança',
    itens: [
      { rotulo: 'Meu perfil', descricao: 'Seu nome e o seu aniversário, como a família vê você.', href: ROTAS_CONFIG.meuNome, icone: 'pessoa' },
      { rotulo: 'Avisos no celular', descricao: 'Escolha se quer receber contas, compromissos e o resumo da manhã.', href: ROTAS_CONFIG.avisos, icone: 'avisos' },
      { rotulo: 'Trocar senha', descricao: 'Mude a senha de entrada do Levia.', href: ROTAS_CONFIG.trocarSenha, icone: 'senha' },
      { rotulo: 'Cadastrar outro aparelho', descricao: 'Cadastre um segundo aparelho para não ficar sem acesso se perder o primeiro.', href: ROTAS_CONFIG.outroAparelho, icone: 'seguranca' },
      { rotulo: 'Aparelhos do widget', descricao: 'Veja onde o widget do Levia está conectado e desconecte o que não usa mais.', href: ROTAS_CONFIG.aparelhosDoWidget, icone: 'seguranca' },
      { rotulo: 'Muse (agente da Meta)', descricao: 'Libere a leitura de contas, mês e agenda para o Muse com uma chave que você controla.', href: ROTAS_CONFIG.muse, icone: 'seguranca' },
      { rotulo: 'Aplicativos conectados', descricao: 'Veja o Claude e outros assistentes ligados ao Levia, o que cada um pode fazer, e desligue.', href: ROTAS_CONFIG.aplicativosConectados, icone: 'seguranca' },
    ],
  },
  {
    titulo: 'Contas e cartões',
    itens: [
      { rotulo: 'Cartão: fechamento e vencimento', descricao: 'Os dias da fatura de cada cartão.', href: ROTAS_CONFIG.cartao, icone: 'cartao' },
      { rotulo: 'Nomes dos bancos', descricao: 'Um nome curto para suas contas e cartões.', href: ROTAS_CONFIG.nomesDosBancos, icone: 'bancos' },
      { rotulo: 'Espaço de cada conta', descricao: 'Defina o que é seu (Meu) e o que é da Família.', href: ROTAS_CONFIG.espacoDasContas, icone: 'espacos' },
      { rotulo: 'Contas que aparecem', descricao: 'Escolha quais contas aparecem na lista do card Contas.', href: ROTAS_CONFIG.contasQueAparecem, icone: 'contas-visiveis' },
      ...(conexaoBancariaLigada() ? [{ rotulo: 'Adicionar outro banco', descricao: 'Conecte um banco ou corretora e leia os dados de novo.', href: ROTAS_CONFIG.adicionarBanco, icone: 'adicionar' as const }] : []),
    ],
  },
  {
    titulo: 'Categorias e tags',
    itens: [
      { rotulo: 'Categorias', descricao: 'Crie, renomeie ou apague as categorias dos gastos.', href: ROTAS_CONFIG.categorias, icone: 'categorias' },
      { rotulo: 'Tags', descricao: 'Junte as compras de uma viagem, festa ou fase e veja quanto somou.', href: ROTAS_CONFIG.tags, icone: 'tag' },
    ],
  },
  {
    titulo: 'Dados',
    itens: [
      { rotulo: 'Conferir fatura com o app', descricao: 'Compare a fatura do cartão com o total do app e acerte as compras.', href: ROTAS_CONFIG.conferirFatura, icone: 'conferir' },
      { rotulo: 'Importar extratos', descricao: 'Traga extratos e faturas em arquivo (Nubank e XP).', href: ROTAS_CONFIG.importar, icone: 'importar' },
    ],
  },
  {
    titulo: 'Privacidade',
    itens: [
      { rotulo: 'Política de Privacidade', descricao: 'Como o Levia trata os seus dados.', href: ROTAS_CONFIG.privacidade, icone: 'privacidade' },
      { rotulo: 'Termos de Uso', descricao: 'As regras de uso do Levia.', href: ROTAS_CONFIG.termos, icone: 'termos' },
      { rotulo: 'Meus dados', descricao: 'Veja o que o Levia guarda sobre você e baixe uma cópia.', href: ROTAS_CONFIG.meusDados, icone: 'dados' },
      { rotulo: 'Pedidos sobre meus dados', descricao: 'Peça correção, anonimização ou outras informações. Resposta em até 15 dias.', href: ROTAS_CONFIG.titular, icone: 'privacidade' },
      { rotulo: 'Excluir minha conta', descricao: 'Peça a exclusão da conta, com 30 dias para desistir.', href: ROTAS_CONFIG.excluirConta, icone: 'excluir' },
    ],
  },
]
