import { ehEmProcessamento } from './categorias'
import { classificar, diaLocal, horaDoLancamento } from './classificar'
import { rotuloOriginal } from './moeda'
import { mesDoCaixa, type ConfigFatura } from './fatura'
import type { MarcaProjeto } from '@/lib/projetos/gastos'
import type { MarcaVeiculo } from '@/lib/veiculos/gastos'
import type { RegraUsuario, TransacaoBruta } from './tipos'

export type CompraCartao = {
  id: string
  descricao: string
  nota?: string | null
  grupo: string
  sub?: string | null
  valor: number // positivo = compra, negativo = estorno
  dia: string // AAAA-MM-DD
  hora?: string | null // HH:MM; vazio em lançamento manual
  estimada?: string // compra em moeda estrangeira com valor em reais estimado: o valor original (ex.: 'US$ 20,00')
  parcela: { atual: number; total: number } | null
  // Projeto a que a compra foi ligada (e o item), se a pessoa marcou.
  projeto?: MarcaProjeto | null
  veiculo?: MarcaVeiculo | null
  // Escondida de quem lê por outra pessoa da casa: só valor, hora e texto neutro, sem categoria e sem clique.
  reservada?: boolean
  // Dia em que reaparece, se foi a própria pessoa que escondeu.
  ocultaAte?: string | null
}

export type DiaCompras = { dia: string; subtotal: number; compras: CompraCartao[] }
export type GrupoCartao = { grupo: string; total: number }

export type PainelCartao = {
  total: number
  quantidade: number
  grupos: GrupoCartao[]
  maiores: CompraCartao[]
  porDia: DiaCompras[]
  parcelasFuturas: number // soma das parcelas que ainda vão chegar, lidas da descrição ("2/5")
}

const centavos = (n: number) => Math.round(n * 100) / 100

// O Pluggy não manda um campo de parcelas nesta leitura; a maioria dos cartões escreve "3/5" na descrição.
export function detectarParcela(descricao: string): { atual: number; total: number } | null {
  const m = descricao.match(/(?:^|[\s*-])(\d{1,2})\/(\d{1,2})\s*$/)
  if (!m) return null
  const atual = Number(m[1])
  const total = Number(m[2])
  return total >= 2 && total <= 48 && atual >= 1 && atual <= total ? { atual, total } : null
}

export function montarPainelCartao(
  transacoes: TransacaoBruta[],
  mes: string,
  grupo: string | null,
  regras: RegraUsuario[] = [],
  // Com a configuração, `mes` é o da FATURA (mês do vencimento): a compra entra na fatura em que o cartão a cobra.
  fatura?: ConfigFatura,
): PainelCartao {
  const todas: CompraCartao[] = []
  let parcelasFuturas = 0

  for (const t of transacoes) {
    if (t.contaTipo !== 'CREDIT') continue
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    const parcela = t.parcela ?? detectarParcela(t.descricao)
    if ((fatura ? mesDoCaixa(t.data, fatura, t.faturaMes) : c.mes) === mes) {
      todas.push({ id: t.id, descricao: t.descricao, nota: t.nota ?? null, grupo: c.grupo, sub: c.sub ?? null, valor: -c.fluxo, dia: diaLocal(t.data), hora: horaDoLancamento(t), estimada: t.estimativa ? rotuloOriginal(t.estimativa) : undefined, parcela, projeto: t.projeto ?? null, veiculo: t.veiculo ?? null, reservada: Boolean(t.reservada), ocultaAte: t.ocultaAte ?? null })
      if (parcela && c.natureza === 'gasto') parcelasFuturas += (parcela.total - parcela.atual) * -c.fluxo
    }
  }

  const porGrupo = new Map<string, number>()
  for (const c of todas) porGrupo.set(c.grupo, (porGrupo.get(c.grupo) ?? 0) + c.valor)
  const grupos = [...porGrupo].map(([g, total]) => ({ grupo: g, total: centavos(total) })).sort((a, b) => Number(ehEmProcessamento(a.grupo)) - Number(ehEmProcessamento(b.grupo)) || b.total - a.total)

  const visiveis = grupo ? todas.filter((c) => c.grupo === grupo) : todas
  const dias = new Map<string, CompraCartao[]>()
  for (const c of visiveis) dias.set(c.dia, [...(dias.get(c.dia) ?? []), c])
  const porDia = [...dias]
    .map(([dia, compras]) => ({
      dia,
      compras: compras.sort((a, b) => b.valor - a.valor),
      subtotal: centavos(compras.reduce((s, c) => s + c.valor, 0)),
    }))
    .sort((a, b) => (a.dia < b.dia ? 1 : -1))

  return {
    total: centavos(visiveis.reduce((s, c) => s + c.valor, 0)),
    quantidade: visiveis.length,
    grupos,
    maiores: [...visiveis].filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor).slice(0, 5),
    porDia,
    parcelasFuturas: centavos(parcelasFuturas),
  }
}
