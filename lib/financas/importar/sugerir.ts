import { CATEGORIA_PAGAMENTO_FATURA, CATEGORIA_TRANSFERENCIA_PROPRIA } from '../categorias'
import { normalizarTexto } from '../classificar'
import type { LinhaImportada } from './tipos'

// Sugere, pelas palavras da descrição, a categoria do Pluggy (em inglês, a mesma que o Levia já entende).
// Sem palavra conhecida, devolve null e a movimentação cai em "Para revisar". As regras da própria pessoa
// (regras_categoria) continuam valendo por cima, porque a classificação normal roda depois.

export type Sugestao = { categoria: string | null; renda: boolean }

const PALAVRAS: [RegExp, string][] = [
  [/copel|celesc|enel|sanepar|comgas|energia eletrica/, 'Electricity'],
  [/\bcond(ominio)?\b|cond resid|residencial vista/, 'Housing'],
  [/\btim s a\b|\bvivo\b|\bclaro\b|\boi\b móvel|telefonica/, 'Mobile'],
  [/supermercado|mercado|assai|atacad|hortifruti|sacolao|acougue|\bsuper\b|carrefour|big bompreco/, 'Groceries'],
  [/farmacia|drogaria|\braia|drogasil|pague menos|medicament|clamed/, 'Pharmacy'],
  [/posto|combustivel|shell|ipiranga|\bbr mania\b/, 'Gas stations'],
  [/uber|\b99\b|cabify/, 'Taxi and ride-hailing'],
  [/pizzaria|restaurante|lanchonete|padaria|panif|burguer|burger|petiscaria|cafe|sorvet|ifood|\bifd\b|bar e|churrasc/, 'Eating out'],
  [/netflix|spotify|youtube|disney|prime video|apple\.com|google \*|wellhub|gympass|vindi|hbo/, 'Digital services'],
  [/prefeitura|receita federal|detran|ipva|inpi|propriedade industrial|\bdas\b|imposto/, 'Tax on financial operations'],
  [/shopee|amazon|mercado ?livre|magalu|magazine|americanas|shein|aliexpress|bazar/, 'Shopping'],
]

const OWN_PIX = /transferencia (enviada|recebida)( pelo pix)?\s*-/

export function sugerirCategoria(l: LinhaImportada, tipo: 'BANK' | 'CREDIT', titular: string | null): Sugestao {
  const d = normalizarTexto(l.descricao)
  if (tipo === 'BANK') {
    if (/pagamento de fatura/.test(d)) return { categoria: CATEGORIA_PAGAMENTO_FATURA, renda: false }
    if (/aplicacao rdb|resgate rdb|resgate fundo|reserva imediata/.test(d)) return { categoria: 'Investments', renda: false }
    if (/valor adicionado na conta por cartao/.test(d)) return { categoria: CATEGORIA_TRANSFERENCIA_PROPRIA, renda: false }
    if (titular && OWN_PIX.test(d) && d.includes(titular)) {
      // Entrada grande de você mesmo (ex.: salário que chega de outro banco) conta como renda do mês.
      if (l.valor >= 1000) return { categoria: null, renda: true }
      return { categoria: CATEGORIA_TRANSFERENCIA_PROPRIA, renda: false }
    }
  }
  for (const [rx, categoria] of PALAVRAS) if (rx.test(d)) return { categoria, renda: false }
  return { categoria: null, renda: false }
}

// Descobre o seu nome no extrato: o CPF mascarado que aparece em mais Pix recebidos é o seu.
// Devolve as duas primeiras palavras do nome, já sem acento (ex.: "celio roberto"), ou null.
export function inferirTitular(linhas: LinhaImportada[]): string | null {
  const contagem = new Map<string, { n: number; nome: string }>()
  for (const l of linhas) {
    const m = /transferencia recebida pelo pix\s*-\s*(.+?)\s*-\s*[•*.\d-]+/.exec(normalizarTexto(l.descricao))
    const mascara = /[•*]{3}\.\d{3}\.\d{3}-[•*]{2}/.exec(l.descricao)?.[0]
    if (!m || !mascara) continue
    const atual = contagem.get(mascara) ?? { n: 0, nome: m[1] }
    contagem.set(mascara, { n: atual.n + 1, nome: atual.nome })
  }
  const melhor = [...contagem.values()].sort((a, b) => b.n - a.n)[0]
  if (!melhor || melhor.n < 2) return null
  return melhor.nome.split(/\s+/).slice(0, 2).join(' ')
}
