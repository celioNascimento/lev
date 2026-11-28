import { normalizarTexto } from './classificar'

// Dinheiro que não saiu da casa: Pix para alguém da casa e saque que vira "Dinheiro". Funções puras.
// O banco manda o nome da pessoa depois de "|" ("Transferência enviada pelo Pix|Giselle G").

export type Interna = 'marca' | 'pessoa'

// Nome como o banco escreveu, para mostrar na tela.
export function nomeDaPessoa(descricao: string): string | null {
  const i = descricao.lastIndexOf('|')
  if (i < 0) return null
  const nome = descricao.slice(i + 1).replace(/\s+/g, ' ').trim()
  return nome.length >= 4 && nome.length <= 40 ? nome : null
}

// Texto normalizado (sem acento, minúsculo) guardado para reconhecer a pessoa nas outras movimentações.
export function trechoDaPessoa(descricao: string): string | null {
  const nome = nomeDaPessoa(descricao)
  if (!nome) return null
  const t = normalizarTexto(nome).replace(/\s+/g, ' ')
  return t.length >= 4 ? t : null
}

type Alvo = { id: string; descricao: string; contaTipo: 'BANK' | 'CREDIT'; manual?: boolean }

// Se a movimentação foi marcada como "entre contas suas", e por quê. Movimentação lançada à mão e de cartão só entram por marca própria.
export function internaDe(t: Alvo, marcas: ReadonlySet<string>, trechos: readonly string[]): Interna | null {
  if (marcas.has(t.id)) return 'marca'
  if (t.manual || t.contaTipo !== 'BANK') return null
  const d = normalizarTexto(t.descricao)
  return trechos.some((x) => d.includes(x)) ? 'pessoa' : null
}
