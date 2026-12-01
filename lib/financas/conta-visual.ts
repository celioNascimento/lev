// A letra e a cor do círculo de cada conta (não há logos de banco). Regra pura: a mesma conta tem sempre a mesma cor.

const CORES = ['bg-violet-100 text-violet-800', 'bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-900', 'bg-rose-100 text-rose-800']
const GENERICAS = new Set(['conta', 'cartao', 'cartão', 'banco', 'minha', 'meu'])

// A letra do banco no círculo: a primeira letra da primeira palavra que não seja genérica ("Conta Nubank" → N).
export function inicialDaConta(nome: string): string {
  const palavra = nome.split(/\s+/).find((p) => p && !GENERICAS.has(p.toLowerCase())) ?? nome
  return (palavra[0] ?? '?').toUpperCase()
}

export const corDaConta = (nome: string) => CORES[[...nome].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length]
