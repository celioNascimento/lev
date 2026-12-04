// Regras puras da lista de compras do Quadro da Família: validar o que a pessoa digita e organizar a lista.

export type PapelQuadro = 'adulto' | 'filho' | 'quadro'

export type ItemCompra = {
  id: string
  nome: string
  loja: string | null
  quantidade: string | null
  comprado: boolean
  compradoPor: string | null
  criadaEm: string
}

export type NovoItemCompra = { nome: string; loja: string | null; quantidade: string | null }

export const MAX_NOME = 80
export const MAX_LOJA = 40
export const MAX_QUANTIDADE = 30
// Mais que isso a lista deixa de ser uma lista de compras.
export const MAX_ITENS_ABERTOS = 300

type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string }

const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

// A pessoa pode deixar loja e quantidade em branco.
export function validarNovoItem(e: { nome: unknown; loja?: unknown; quantidade?: unknown }): Validacao<NovoItemCompra> {
  const nome = limpar(e.nome)
  if (!nome) return { ok: false, erro: 'Escreva o que falta comprar.' }
  if (nome.length > MAX_NOME) return { ok: false, erro: `O nome pode ter até ${MAX_NOME} letras.` }
  const loja = limpar(e.loja)
  if (loja.length > MAX_LOJA) return { ok: false, erro: `O nome da loja pode ter até ${MAX_LOJA} letras.` }
  const quantidade = limpar(e.quantidade)
  if (quantidade.length > MAX_QUANTIDADE) return { ok: false, erro: `A quantidade pode ter até ${MAX_QUANTIDADE} letras.` }
  return { ok: true, valor: { nome, loja: loja || null, quantidade: quantidade || null } }
}

// O tablet da parede só olha: não marca, não escreve, não apaga.
export const podeMexerNaLista = (papel: PapelQuadro) => papel !== 'quadro'

export type GrupoCompras = { loja: string | null; itens: ItemCompra[] }

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// O que falta comprar, agrupado por loja (as lojas em ordem alfabética, "Sem loja" por último). Dentro de cada grupo, o mais antigo primeiro.
export function agruparPorLoja(itens: ItemCompra[]): GrupoCompras[] {
  const abertos = itens.filter((i) => !i.comprado)
  const mapa = new Map<string, GrupoCompras>()
  for (const i of abertos) {
    const chave = i.loja ? semAcento(i.loja) : ''
    const g = mapa.get(chave) ?? { loja: i.loja, itens: [] }
    g.itens.push(i)
    mapa.set(chave, g)
  }
  const grupos = [...mapa.values()]
  for (const g of grupos) g.itens.sort((a, b) => a.criadaEm.localeCompare(b.criadaEm))
  return grupos.sort((a, b) => {
    if (a.loja === null) return 1
    if (b.loja === null) return -1
    return semAcento(a.loja).localeCompare(semAcento(b.loja))
  })
}

// O que já foi comprado, o mais recente primeiro (para desfazer um toque sem querer).
export const jaComprados = (itens: ItemCompra[]): ItemCompra[] => itens.filter((i) => i.comprado).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))

// Lojas já usadas, para sugerir ao digitar.
export function lojasUsadas(itens: ItemCompra[]): string[] {
  const vistas = new Map<string, string>()
  for (const i of itens) if (i.loja && !vistas.has(semAcento(i.loja))) vistas.set(semAcento(i.loja), i.loja)
  return [...vistas.values()].sort((a, b) => semAcento(a).localeCompare(semAcento(b)))
}
