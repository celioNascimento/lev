// Resumo dos investimentos. O Pluggy não preenche o lucro nesta leitura: calculamos
// saldo - valor aplicado, só nas aplicações que informam o valor aplicado.

export type Investimento = {
  id: string
  nome: string
  tipo: string
  subtipo: string | null
  saldo: number
  valorAplicado: number | null
  emissor?: string | null
  // Categoria que a pessoa deu a esta aplicação (ex.: "Reserva"). Vazia = sem categoria.
  categoria?: string | null
}

export type ItemInvestimento = {
  id: string
  nome: string
  tipo: string
  saldo: number
  lucro: number | null
  lucroPct: number | null
  categoria: string | null
  // As outras aplicações do mesmo tipo que ainda não têm categoria: dá para dar a mesma a todas de uma vez.
  semCategoriaDoMesmoTipo: string[]
}

export type ModoAgrupar = 'tipo' | 'instituicao' | 'minhas' | 'valor'

// Um grupo de aplicações somadas. Aplicado e lucro contam só quem informa o valor aplicado; `semValor` diz quantas ficaram de fora.
export type Grupo = {
  chave: string
  rotulo: string
  total: number
  pct: number
  quantidade: number
  aplicado: number
  lucro: number | null
  lucroPct: number | null
  semValor: number
}

export type FatiaTipo = { rotulo: string; total: number; quantidade: number; pct: number }

export type PainelInvestimentos = {
  total: number
  aplicado: number
  lucro: number
  lucroPct: number | null
  comValorAplicado: number
  quantidade: number
  // O total consolidado: o que tem valor aplicado informado pelo banco e o que não tem (lucro não dá para calcular).
  comValor: { quantidade: number; saldo: number; aplicado: number; lucro: number; lucroPct: number | null }
  semValor: { quantidade: number; saldo: number }
  fatias: FatiaTipo[]
  grupos: Record<ModoAgrupar, Grupo[]>
  categorias: string[] // as categorias que a pessoa já criou, para sugerir ao dar uma a outra aplicação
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

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// "Reserva", "reserva " e "RESERVÁ" são a mesma categoria.
export const chaveCategoria = (t: string) => semAcento(t).trim().replace(/\s+/g, ' ').toLowerCase()

const temValor = (i: Investimento) => i.valorAplicado !== null && i.valorAplicado > 0

// Quem guarda o dinheiro. O banco quase nunca informa o emissor, então, quando falta, deduz pelo tipo ou pelo nome.
export function instituicaoDe(i: Pick<Investimento, 'nome' | 'tipo' | 'subtipo' | 'emissor'>): string {
  const emissor = (i.emissor ?? '').trim()
  if (/^nu\b/i.test(emissor) || (!emissor && /^nu\b/i.test(i.nome.trim()))) return 'Nubank'
  if (emissor) return nomeCurto(emissor)
  if (i.subtipo === 'TREASURY') return 'Tesouro Nacional'
  if (i.tipo === 'EQUITY') return 'Bolsa (B3)'
  return 'Não informada'
}

export function faixaDeValor(saldo: number): string {
  if (saldo >= 1000) return 'Acima de R$ 1.000'
  if (saldo >= 100) return 'De R$ 100 a R$ 1.000'
  return 'Abaixo de R$ 100'
}
const ORDEM_FAIXAS = ['Acima de R$ 1.000', 'De R$ 100 a R$ 1.000', 'Abaixo de R$ 100']
const SEM_CATEGORIA = 'Sem categoria'

// Soma as aplicações por tipo, instituição, categoria da pessoa ou faixa de valor.
export function agruparInvestimentos(lista: Investimento[], modo: ModoAgrupar): Grupo[] {
  const ativos = lista.filter((i) => i.saldo > 0)
  const total = ativos.reduce((s, i) => s + i.saldo, 0)
  const mapa = new Map<string, { rotulo: string; itens: Investimento[] }>()
  for (const i of ativos) {
    const rotulo = modo === 'tipo' ? rotuloTipo(i) : modo === 'instituicao' ? instituicaoDe(i) : modo === 'valor' ? faixaDeValor(i.saldo) : i.categoria && chaveCategoria(i.categoria) ? i.categoria.trim().replace(/\s+/g, ' ') : SEM_CATEGORIA
    const chave = modo === 'minhas' && rotulo !== SEM_CATEGORIA ? chaveCategoria(rotulo) : rotulo
    const g = mapa.get(chave) ?? { rotulo, itens: [] }
    g.itens.push(i)
    mapa.set(chave, g)
  }
  const grupos = [...mapa].map(([chave, g]): Grupo => {
    const saldo = g.itens.reduce((s, i) => s + i.saldo, 0)
    const comValor = g.itens.filter(temValor)
    const aplicado = comValor.reduce((s, i) => s + (i.valorAplicado ?? 0), 0)
    const lucro = comValor.reduce((s, i) => s + i.saldo, 0) - aplicado
    return {
      chave,
      rotulo: g.rotulo,
      total: centavos(saldo),
      pct: total > 0 ? Math.round((saldo / total) * 1000) / 10 : 0,
      quantidade: g.itens.length,
      aplicado: centavos(aplicado),
      lucro: comValor.length === 0 ? null : centavos(lucro),
      lucroPct: comValor.length === 0 || aplicado <= 0 ? null : Math.round((lucro / aplicado) * 10_000) / 100,
      semValor: g.itens.length - comValor.length,
    }
  })
  const fim = (g: Grupo) => (g.rotulo === SEM_CATEGORIA || g.rotulo === 'Não informada' ? 1 : 0)
  if (modo === 'valor') return grupos.sort((a, b) => ORDEM_FAIXAS.indexOf(a.rotulo) - ORDEM_FAIXAS.indexOf(b.rotulo))
  return grupos.sort((a, b) => fim(a) - fim(b) || b.total - a.total)
}

export function montarPainelInvestimentos(lista: Investimento[]): PainelInvestimentos {
  const ativos = lista.filter((i) => i.saldo > 0)
  const total = ativos.reduce((s, i) => s + i.saldo, 0)
  const comValor = ativos.filter((i) => i.valorAplicado !== null && i.valorAplicado > 0)
  const aplicado = comValor.reduce((s, i) => s + (i.valorAplicado ?? 0), 0)
  const saldoComValor = comValor.reduce((s, i) => s + i.saldo, 0)
  const lucro = saldoComValor - aplicado
  const semValor = ativos.filter((i) => !temValor(i))
  const categorias = new Map<string, string>()
  for (const i of ativos) if (i.categoria && chaveCategoria(i.categoria) && !categorias.has(chaveCategoria(i.categoria))) categorias.set(chaveCategoria(i.categoria), i.categoria.trim().replace(/\s+/g, ' '))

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
    comValor: { quantidade: comValor.length, saldo: centavos(saldoComValor), aplicado: centavos(aplicado), lucro: centavos(lucro), lucroPct: aplicado > 0 ? Math.round((lucro / aplicado) * 10_000) / 100 : null },
    semValor: { quantidade: semValor.length, saldo: centavos(semValor.reduce((s, i) => s + i.saldo, 0)) },
    grupos: { tipo: agruparInvestimentos(lista, 'tipo'), instituicao: agruparInvestimentos(lista, 'instituicao'), minhas: agruparInvestimentos(lista, 'minhas'), valor: agruparInvestimentos(lista, 'valor') },
    categorias: [...categorias.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')),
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
          categoria: i.categoria && chaveCategoria(i.categoria) ? i.categoria.trim().replace(/\s+/g, ' ') : null,
          semCategoriaDoMesmoTipo: ativos.filter((o) => o.id !== i.id && rotuloTipo(o) === rotuloTipo(i) && !(o.categoria && chaveCategoria(o.categoria))).map((o) => o.id),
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
