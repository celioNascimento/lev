// Os blocos da tela inicial: o catálogo (o que existe), a disposição de cada pessoa (o que está ligado e em que ordem)
// e como ela vira o desenho. Só regras puras, sem banco, sem rede, sem React.
// A disposição fica em `perfis_pessoa.preferencias.homeBlocos` (ver `services/home-disposicao.ts`).

import type { PapelQuadro } from '@/lib/quadro/compras'

export type BlocoId = 'como-esta-o-mes' | 'proximos-dias' | 'saldo' | 'fatura' | 'falta-pagar' | 'investimentos' | 'falta-projetos' | 'projetos-ativos' | 'lista-de-compras' | 'veiculos' | 'cofre' | 'proximo-compromisso' | 'atencao-do-mes'

// `ficha` = quadradinho do resumo (blocos vizinhos dividem a mesma grade de 2 colunas); `cartao` = bloco de largura inteira.
export type FormaDoBloco = 'ficha' | 'cartao'

export type BlocoDef = {
  id: BlocoId
  titulo: string
  // Uma frase: o que o bloco mostra.
  descricao: string
  // "Ver prévia": um exemplo curto de como o bloco aparece.
  exemplo: string
  forma: FormaDoBloco
  // Vem ligado para quem nunca personalizou? Os blocos de módulos (Veículos, Lista de compras...) vêm desligados: a pessoa liga o que quer ver.
  padraoLigado: boolean
  // Quem pode ter o bloco. O banco (RLS) continua sendo quem barra de verdade; aqui só se esconde o que a pessoa não leria.
  papeis: readonly PapelQuadro[]
  // Só a tela inicial desenha este bloco: o widget do Android não o oferece nem o aceita.
  soNaTela?: boolean
}

const TODOS: readonly PapelQuadro[] = ['adulto', 'filho', 'quadro']
const ADULTO: readonly PapelQuadro[] = ['adulto']

// A ordem aqui é a ordem PADRÃO (de quem nunca personalizou). A faixa de urgência do topo NÃO é um bloco: fica sempre lá e não se move (lib/home/atencao.ts).
export const CATALOGO: readonly BlocoDef[] = [
  { id: 'como-esta-o-mes', titulo: 'Como está o mês', descricao: 'Quanto sobrou no mês, o que entrou e o que saiu, as 3 maiores categorias e o que sobrou nos últimos 6 meses.', exemplo: 'Sobrou R$ 1.851,39 · Entrou R$ 4.500,00 · Gastou R$ 2.648,61', forma: 'cartao', padraoLigado: false, papeis: ADULTO },
  { id: 'proximos-dias', titulo: 'Próximos dias', descricao: 'Consultas, contas, tarefas e vencimentos dos próximos 7 dias que ainda não são urgentes.', exemplo: 'Amanhã: Dentista · 09:00', forma: 'cartao', padraoLigado: true, papeis: TODOS },
  { id: 'saldo', titulo: 'Saldo das contas', descricao: 'O total do que você tem nas contas.', exemplo: 'Contas · R$ 3.402,86', forma: 'ficha', padraoLigado: true, papeis: ADULTO },
  { id: 'fatura', titulo: 'Fatura em aberto', descricao: 'Quanto está na fatura do cartão que ainda não fechou.', exemplo: 'Fatura em aberto · R$ 1.250,00', forma: 'ficha', padraoLigado: true, papeis: ADULTO },
  { id: 'falta-pagar', titulo: 'Falta pagar', descricao: 'O que ainda falta pagar das contas cadastradas, com o aviso das atrasadas.', exemplo: 'Falta pagar · R$ 860,00', forma: 'ficha', padraoLigado: true, papeis: ADULTO },
  { id: 'investimentos', titulo: 'Investimentos', descricao: 'O total investido.', exemplo: 'Investimentos · R$ 15.000,00', forma: 'ficha', padraoLigado: true, papeis: ADULTO },
  { id: 'falta-projetos', titulo: 'Falta nos projetos', descricao: 'Quanto ainda deve sair dos projetos ativos neste mês.', exemplo: 'Falta nos projetos · R$ 2.300,00', forma: 'ficha', padraoLigado: true, papeis: ADULTO },
  { id: 'projetos-ativos', titulo: 'Projetos ativos', descricao: 'Cada projeto ativo, com o gasto e o que falta.', exemplo: 'Reforma da cozinha · Falta R$ 4.000,00', forma: 'cartao', padraoLigado: true, papeis: ADULTO },
  { id: 'lista-de-compras', titulo: 'Lista de compras', descricao: 'O que falta comprar na lista da família.', exemplo: 'Lista de compras · 3 itens: Leite, Arroz, Café', forma: 'cartao', padraoLigado: false, papeis: TODOS },
  { id: 'veiculos', titulo: 'Veículos', descricao: 'Seus veículos, com o aviso do que pede atenção (IPVA, seguro, revisão).', exemplo: 'Onix · 2 pedem atenção', forma: 'cartao', padraoLigado: false, papeis: ADULTO },
  { id: 'cofre', titulo: 'Cofre de senhas', descricao: 'Quantos itens estão guardados no cofre, com um atalho para abri-lo. Nunca mostra senha nem nome de site.', exemplo: 'Cofre de senhas · 12 itens guardados', forma: 'cartao', padraoLigado: false, papeis: ADULTO },
  { id: 'proximo-compromisso', titulo: 'Próximo compromisso', descricao: 'O próximo compromisso da agenda da família (dia, hora e local), com o aviso de quantos vêm depois.', exemplo: 'Dentista · Amanhã 09:00', forma: 'cartao', padraoLigado: false, papeis: TODOS },
  { id: 'atencao-do-mes', titulo: 'Atenção do mês', descricao: 'Quantos pontos do mês pedem atenção (o que o Levia calculou) e, embaixo, a leitura mais recente do Muse, com o selo "via Muse". Leva à tela Análises.', exemplo: '3 pontos pedem atenção · via Muse: Janeiro fecha negativo', forma: 'cartao', padraoLigado: false, papeis: ADULTO, soNaTela: true },
]

export const defDoBloco = (id: string): BlocoDef | undefined => CATALOGO.find((b) => b.id === id)

export type EscolhaBloco = { id: BlocoId; ligado: boolean }

const veTudo = (b: BlocoDef, papel: PapelQuadro) => b.papeis.includes(papel)

// O que a pessoa vê quando nunca mexeu: os blocos do papel dela na ordem do catálogo (os de módulos vêm desligados).
export function disposicaoPadrao(papel: PapelQuadro): EscolhaBloco[] {
  return CATALOGO.filter((b) => veTudo(b, papel)).map((b) => ({ id: b.id, ligado: b.padraoLigado }))
}

// Lê o que veio do banco (que pode estar vazio, velho ou estragado) e devolve uma disposição sempre válida:
// ignora o que não existe mais ou o papel não vê, tira repetidos e põe no fim os blocos que a pessoa ainda não conhece (ligados ou não, como no padrão).
export function resolverDisposicao(salvo: unknown, papel: PapelQuadro): EscolhaBloco[] {
  const visiveis = new Set(disposicaoPadrao(papel).map((e) => e.id))
  const saida: EscolhaBloco[] = []
  const vistos = new Set<string>()
  if (Array.isArray(salvo)) {
    for (const item of salvo) {
      if (typeof item !== 'object' || item === null) continue
      const { id, ligado } = item as { id?: unknown; ligado?: unknown }
      if (typeof id !== 'string' || !visiveis.has(id as BlocoId) || vistos.has(id)) continue
      vistos.add(id)
      saida.push({ id: id as BlocoId, ligado: ligado !== false })
    }
  }
  for (const padrao of disposicaoPadrao(papel)) if (!vistos.has(padrao.id)) saida.push(padrao)
  return saida
}

type Resultado = { ok: true; escolhas: EscolhaBloco[] } | { ok: false; erro: string }

// Confere o que chegou do navegador antes de gravar: lista de { id, ligado } com blocos que existem, sem repetir e sem bloco de outro papel.
export function validarDisposicao(entrada: unknown, papel: PapelQuadro): Resultado {
  if (!Array.isArray(entrada) || entrada.length === 0 || entrada.length > CATALOGO.length) return { ok: false, erro: 'Não entendi a organização da tela. Tente de novo.' }
  const permitidos = new Set(disposicaoPadrao(papel).map((e) => e.id))
  const vistos = new Set<string>()
  for (const item of entrada) {
    if (typeof item !== 'object' || item === null) return { ok: false, erro: 'Não entendi a organização da tela. Tente de novo.' }
    const { id, ligado } = item as { id?: unknown; ligado?: unknown }
    if (typeof id !== 'string' || typeof ligado !== 'boolean' || !permitidos.has(id as BlocoId) || vistos.has(id)) return { ok: false, erro: 'Não entendi a organização da tela. Tente de novo.' }
    vistos.add(id)
  }
  return { ok: true, escolhas: resolverDisposicao(entrada, papel) }
}

export function alternarBloco(escolhas: readonly EscolhaBloco[], id: BlocoId): EscolhaBloco[] {
  return escolhas.map((e) => (e.id === id ? { ...e, ligado: !e.ligado } : e))
}

// Sobe (delta -1) ou desce (+1) um bloco. No começo ou no fim da lista, não muda nada.
export function moverBloco(escolhas: readonly EscolhaBloco[], id: BlocoId, delta: -1 | 1): EscolhaBloco[] {
  const de = escolhas.findIndex((e) => e.id === id)
  const para = de + delta
  if (de < 0 || para < 0 || para >= escolhas.length) return [...escolhas]
  const copia = [...escolhas]
  ;[copia[de], copia[para]] = [copia[para], copia[de]]
  return copia
}

// Como a tela inicial é desenhada: só os blocos ligados, na ordem; fichas vizinhas dividem a mesma grade.
export type PecaDaHome = { tipo: 'cartao'; id: BlocoId } | { tipo: 'fichas'; ids: BlocoId[] }

export function pecasDaHome(escolhas: readonly EscolhaBloco[]): PecaDaHome[] {
  const pecas: PecaDaHome[] = []
  for (const e of escolhas) {
    if (!e.ligado) continue
    const def = defDoBloco(e.id)
    if (!def) continue
    const ultima = pecas[pecas.length - 1]
    if (def.forma === 'ficha' && ultima?.tipo === 'fichas') ultima.ids.push(e.id)
    else pecas.push(def.forma === 'ficha' ? { tipo: 'fichas', ids: [e.id] } : { tipo: 'cartao', id: e.id })
  }
  return pecas
}
