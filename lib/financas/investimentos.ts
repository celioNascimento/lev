// Resumo dos investimentos. O Pluggy não preenche o lucro nesta leitura: calculamos
// saldo - valor aplicado, só nas aplicações que informam o valor aplicado.

export type Investimento = {
  id: string
  nome: string
  tipo: string
  subtipo: string | null
  saldo: number
  valorAplicado: number | null
}

export type ItemInvestimento = {
  id: string
  nome: string
  tipo: string
  saldo: number
  lucro: number | null
  lucroPct: number | null
}

export type FatiaTipo = { rotulo: string; total: number; quantidade: number; pct: number }

export type PainelInvestimentos = {
  total: number
  aplicado: number
  lucro: number
  lucroPct: number | null
  comValorAplicado: number
  quantidade: number
  fatias: FatiaTipo[]
  itens: ItemInvestimento[]
}

const centavos = (n: number) => Math.round(n * 100) / 100

export function rotuloTipo(i: Pick<Investimento, 'tipo' | 'subtipo'>): string {
  if (i.tipo === 'MUTUAL_FUND') return 'Fundos'
  if (i.tipo === 'EQUITY') return 'Ações e BDRs'
  if (i.subtipo === 'CDB') return 'CDB'
  if (i.subtipo === 'TREASURY') return 'Tesouro Direto'
  if (i.tipo === 'FIXED_INCOME') return 'Renda fixa'
  return 'Outros'
}

const MAIUSCULAS = new Set(['CDB', 'BDR', 'IPCA+', 'S.A.', 'SA'])

// "NU RESERVA IMEDIATA FUNDO DE INVESTIMENTO ..." -> "Nu Reserva Imediata"; "CDB - NU FINANCEIRA S.A. - ..." -> "CDB Nu Financeira".
export function nomeCurto(nome: string): string {
  const base = nome.split(/\s+-\s+/).slice(0, 2).join(' ').replace(/\s+S\.?A\.?.*$/i, '').replace(/\s+FUNDO\b.*$/i, '')
  return base
    .split(/\s+/)
    .map((p) => (MAIUSCULAS.has(p.toUpperCase()) || /\d/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()))
    .join(' ')
}

export function montarPainelInvestimentos(lista: Investimento[]): PainelInvestimentos {
  const ativos = lista.filter((i) => i.saldo > 0)
  const total = ativos.reduce((s, i) => s + i.saldo, 0)
  const comValor = ativos.filter((i) => i.valorAplicado !== null && i.valorAplicado > 0)
  const aplicado = comValor.reduce((s, i) => s + (i.valorAplicado ?? 0), 0)
  const saldoComValor = comValor.reduce((s, i) => s + i.saldo, 0)
  const lucro = saldoComValor - aplicado

  const porTipo = new Map<string, { total: number; quantidade: number }>()
  for (const i of ativos) {
    const r = rotuloTipo(i)
    const atual = porTipo.get(r) ?? { total: 0, quantidade: 0 }
    porTipo.set(r, { total: atual.total + i.saldo, quantidade: atual.quantidade + 1 })
  }

  return {
    total: centavos(total),
    aplicado: centavos(aplicado),
    lucro: centavos(lucro),
    lucroPct: aplicado > 0 ? Math.round((lucro / aplicado) * 10_000) / 100 : null,
    comValorAplicado: comValor.length,
    quantidade: ativos.length,
    fatias: [...porTipo]
      .map(([rotulo, v]) => ({ rotulo, total: centavos(v.total), quantidade: v.quantidade, pct: total > 0 ? Math.round((v.total / total) * 1000) / 10 : 0 }))
      .sort((a, b) => b.total - a.total),
    itens: [...ativos]
      .sort((a, b) => b.saldo - a.saldo)
      .map((i) => {
        const lucroItem = i.valorAplicado !== null && i.valorAplicado > 0 ? i.saldo - i.valorAplicado : null
        return {
          id: i.id,
          nome: nomeCurto(i.nome),
          tipo: rotuloTipo(i),
          saldo: centavos(i.saldo),
          lucro: lucroItem === null ? null : centavos(lucroItem),
          lucroPct: lucroItem === null ? null : Math.round((lucroItem / (i.valorAplicado as number)) * 10_000) / 100,
        }
      }),
  }
}

export type PontoEvolucao = { dia: string; saldo: number; lucro: number }

// Soma os retratos de cada dia. O lucro considera só quem informa o valor aplicado, como no painel,
// e por isso não é afetado por novos aportes (o saldo é).
export function evolucaoInvestimentos(retratos: { dia: string; saldo: number; valorAplicado: number | null }[]): PontoEvolucao[] {
  const porDia = new Map<string, PontoEvolucao>()
  for (const r of retratos) {
    const p = porDia.get(r.dia) ?? { dia: r.dia, saldo: 0, lucro: 0 }
    p.saldo += r.saldo
    if (r.valorAplicado !== null && r.valorAplicado > 0) p.lucro += r.saldo - r.valorAplicado
    porDia.set(r.dia, p)
  }
  return [...porDia.values()]
    .map((p) => ({ dia: p.dia, saldo: centavos(p.saldo), lucro: centavos(p.lucro) }))
    .sort((a, b) => (a.dia < b.dia ? -1 : 1))
}
