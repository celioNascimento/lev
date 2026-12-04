// Prepara os vencimentos para a tela: tudo já calculado e serializável (nada de função, para cruzar para componentes cliente).
import type { MarcaVeiculo } from './gastos'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { nomeDoVencimento, statusDoVencimento, textoDoVencimento, tipoDoGasto, TIPOS_FIXOS, type EstadoVencimento, type PagamentoDeConta, type TipoVencimento, type Vencimento, type VencimentoAntigo } from './vencimentos'

export type VencimentoVisto = {
  id: string
  tipo: TipoVencimento
  nome: string
  venceEm: string
  estado: EstadoVencimento
  texto: string
  contaId: string | null
  // Valor e dia do pagamento da conta ligada (se já foi paga).
  valorPago: number | null
  pagoEm: string | null
  // Datas de vencimentos anteriores (renovações), da mais nova para a mais antiga.
  anteriores: string[]
}

export type VencimentosDaTela = {
  itens: VencimentoVisto[]
  // IPVA, licenciamento e seguro que ainda não foram cadastrados.
  faltam: TipoVencimento[]
  // Quantos estão vencidos ou perto (e não pagos): o número do aviso.
  atencao: number
}

const ORDEM: Record<EstadoVencimento, number> = { vencido: 0, perto: 1, em_dia: 2, pago: 3 }

const pagamentoDe = (contaId: string | null, pagamentos: readonly PagamentoDeConta[]) => (contaId ? (pagamentos.find((p) => p.contaId === contaId) ?? null) : null)

export function montarVencimentos(e: { vencimentos: readonly Vencimento[]; historico: readonly VencimentoAntigo[]; pagamentos: readonly PagamentoDeConta[]; hoje: string }): VencimentosDaTela {
  const itens: VencimentoVisto[] = e.vencimentos.map((v) => {
    const pg = pagamentoDe(v.contaId, e.pagamentos)
    const { estado, dias } = statusDoVencimento(v.venceEm, e.hoje, pg !== null)
    return {
      id: v.id,
      tipo: v.tipo,
      nome: nomeDoVencimento(v),
      venceEm: v.venceEm,
      estado,
      texto: textoDoVencimento(dias),
      contaId: v.contaId,
      valorPago: pg?.valorReal ?? null,
      pagoEm: pg?.pagoEm ?? null,
      anteriores: e.historico.filter((h) => h.vencimentoId === v.id).map((h) => h.venceuEm).sort().reverse(),
    }
  })
  itens.sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado] || a.venceEm.localeCompare(b.venceEm))
  const tem = new Set(e.vencimentos.map((v) => v.tipo))
  return { itens, faltam: TIPOS_FIXOS.filter((t) => !tem.has(t)), atencao: itens.filter((i) => i.estado === 'vencido' || i.estado === 'perto').length }
}

// Os pagamentos (compras das Contas) das contas ligadas aos vencimentos do veículo, com o tipo de gasto de cada um. Inclui as renovações antigas.
export function ligacoesDePagamento(e: { vencimentos: readonly Vencimento[]; historico: readonly VencimentoAntigo[]; pagamentos: readonly PagamentoDeConta[] }): { transacaoId: string; tipo: ReturnType<typeof tipoDoGasto> }[] {
  const tipoPorConta = new Map<string, TipoVencimento>()
  for (const v of e.vencimentos) if (v.contaId) tipoPorConta.set(v.contaId, v.tipo)
  const tipoPorVenc = new Map(e.vencimentos.map((v) => [v.id, v.tipo]))
  for (const h of e.historico) if (h.contaId) tipoPorConta.set(h.contaId, tipoPorVenc.get(h.vencimentoId) ?? 'outro')
  const vistos = new Set<string>()
  const saida: { transacaoId: string; tipo: ReturnType<typeof tipoDoGasto> }[] = []
  for (const p of e.pagamentos) {
    const tipo = tipoPorConta.get(p.contaId)
    if (!tipo || !p.transacaoId || vistos.has(p.transacaoId)) continue
    vistos.add(p.transacaoId)
    saida.push({ transacaoId: p.transacaoId, tipo: tipoDoGasto(tipo) })
  }
  return saida
}

// Põe a marca "deste veículo" nas compras que pagaram um vencimento e ainda não estão marcadas, para entrarem nos Custos sem contar duas vezes
// (compra já marcada pela pessoa, com tipo e "fora da média" dela, fica como está). A marca vale só nesta tela: nada é gravado.
export function comPagamentosDeVencimento(transacoes: readonly TransacaoBruta[], veiculoId: string, ligacoes: readonly { transacaoId: string; tipo: MarcaVeiculo['tipo'] }[]): TransacaoBruta[] {
  if (ligacoes.length === 0) return [...transacoes]
  const porId = new Map(ligacoes.map((l) => [l.transacaoId, l.tipo]))
  return transacoes.map((t) => {
    const tipo = porId.get(t.id)
    if (!tipo || t.veiculo) return t
    return { ...t, veiculo: { veiculoId, tipo, foraDaMedia: false, gastoId: `venc-${t.id}` } }
  })
}
