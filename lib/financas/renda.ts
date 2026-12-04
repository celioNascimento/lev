import { SEM_CATEGORIA_RENDA, ehEmProcessamento } from './categorias'
import { classificar, diaLocal } from './classificar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// De onde veio o dinheiro: as entradas de um mês por categoria de renda. Funções puras.
// Usa exatamente o mesmo critério de `resumoDoMes` para "Entrou" (mesma natureza, mesmo mês, mesmas regras),
// então a soma das categorias (inclusive "Sem categoria") sempre bate com o "Entrou" da aba Mês.

const centavos = (n: number) => Math.round(n * 100) / 100
const peso = (categoria: string) => (ehEmProcessamento(categoria) ? 2 : categoria === SEM_CATEGORIA_RENDA ? 1 : 0)

export type LinhaRenda = { categoria: string; total: number; quantidade: number }

export type ResumoRenda = {
  mes: string
  total: number // igual ao "Entrou" do mês
  // Maior primeiro; "Sem categoria" depois das demais e "Em processamento" (entrada que a pessoa não pode ver) por último.
  porCategoria: LinhaRenda[]
  // Entradas que ainda não têm categoria (para o aviso do card).
  semCategoria: { quantidade: number; total: number }
}

export function resumoDeRenda(transacoes: TransacaoBruta[], mes: string, regras: RegraUsuario[] = []): ResumoRenda {
  const categorias = new Map<string, LinhaRenda>()
  let total = 0

  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.mes !== mes || c.natureza !== 'entrada' || c.categoriaRenda === null) continue
    const linha = categorias.get(c.categoriaRenda) ?? { categoria: c.categoriaRenda, total: 0, quantidade: 0 }
    linha.total += c.fluxo
    linha.quantidade += 1
    categorias.set(c.categoriaRenda, linha)
    total += c.fluxo
  }

  const porCategoria = [...categorias.values()]
    .map((l) => ({ ...l, total: centavos(l.total) }))
    // "Sem categoria" vem depois das demais e "Em processamento" fecha a lista.
    .sort((a, b) => peso(a.categoria) - peso(b.categoria) || b.total - a.total)
  const sem = categorias.get(SEM_CATEGORIA_RENDA)
  return {
    mes,
    total: centavos(total),
    porCategoria,
    semCategoria: { quantidade: sem?.quantidade ?? 0, total: centavos(sem?.total ?? 0) },
  }
}

export type EntradaDaCategoria = {
  id: string
  descricao: string
  nota: string | null
  valor: number
  dia: string // AAAA-MM-DD
  reservada?: boolean
  ocultaAte?: string | null
}

export type EntradasDaCategoria = {
  mes: string
  categoria: string
  total: number
  quantidade: number
  // Quanto essa categoria pesa no que entrou no mês (0 a 100). Zero se não entrou nada.
  participacao: number
  // Do maior para o menor valor.
  entradas: EntradaDaCategoria[]
}

// As entradas de UMA categoria de renda num mês (o que abre ao tocar numa categoria do card).
export function entradasDaCategoria(transacoes: TransacaoBruta[], mes: string, categoria: string, regras: RegraUsuario[] = []): EntradasDaCategoria {
  const entradas: EntradaDaCategoria[] = []
  let total = 0
  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.mes !== mes || c.natureza !== 'entrada' || c.categoriaRenda !== categoria) continue
    total += c.fluxo
    entradas.push({ id: t.id, descricao: t.descricao, nota: t.nota ?? null, valor: centavos(c.fluxo), dia: diaLocal(t.data), reservada: Boolean(t.reservada), ocultaAte: t.ocultaAte ?? null })
  }
  entradas.sort((a, b) => b.valor - a.valor || b.dia.localeCompare(a.dia) || a.descricao.localeCompare(b.descricao))
  const { total: entrou } = resumoDeRenda(transacoes, mes, regras)
  return {
    mes,
    categoria,
    total: centavos(total),
    quantidade: entradas.length,
    participacao: entrou > 0 ? (centavos(total) / entrou) * 100 : 0,
    entradas,
  }
}
