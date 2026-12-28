import type { SupabaseClient } from '@supabase/supabase-js'
import { limiteFuturo } from '@/lib/financas/previsao'
import { comprasParaOClaude, lembretesParaOClaude, tarefasParaOClaude } from '@/lib/mcp/quadro'
import { analiseParaOMuse } from '@/lib/muse/analise'
import { categoriaPedida, mesesPedidos, valorPedido } from '@/lib/muse/orcamento'
import { diasPedidos, mesPedidoValido } from '@/lib/muse/respostas'
import { somarDias } from '@/lib/quadro/agenda'
import { jaComprados } from '@/lib/quadro/compras'
import { DIAS_DE_FEITOS } from '@/lib/quadro/lembretes'
import { DIAS_DE_CONFERIDAS } from '@/lib/quadro/tarefas'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { lerAnaliseDaCasa } from './analises-leitor'
import { lerAgendaDoMuse, lerAtencaoDoMuse, lerContasDoMuse, lerDatasDoMuse, lerMesDoMuse } from './muse-leitores'
import { lerGastosPorCategoriaDoMuse, lerImpactoDoMuse, lerOrcamentosDoMuse, lerPrevisaoDoMuse } from './muse-orcamento-leitores'
import { lerSaudeDoMuse } from './muse-saude-leitor'
import { lerVeiculosDoMuse } from './muse-veiculos-leitor'
import { listarCompras, listarLembretes, listarTarefas } from './quadro-repo'

// Conector do Claude, PR 3: as ferramentas de leitura. Cada uma chama o MESMO leitor da rota do Muse (mesma lista branca e
// mesmas exclusões), com a casa e a pessoa da conexão, nunca do pedido. As do Quadro usam lib/mcp/quadro.ts.
// Leitura vai com a chave de serviço (o token OAuth não carrega o 2º fator que o RLS exige), presa à casa da conexão.

export type ContextoDeLeitura = { userId: string; casaId: string }
export type Entrada = Record<string, unknown>

// Erro de uso (mês inválido, categoria desconhecida): o texto vai para o Claude corrigir. Não leva dado de ninguém.
export class ErroDeUso extends Error {}

const textoOuNulo = (v: unknown): string | null => (v === undefined || v === null ? null : String(v))

function mesDaEntrada(e: Entrada, hoje: string): string {
  const m = e.mes
  if (m === undefined || m === null) return hoje.slice(0, 7)
  if (!mesPedidoValido(m)) throw new ErroDeUso('Informe o mês como AAAA-MM.')
  return m
}

async function adultosDaCasa(admin: SupabaseClient, casaId: string): Promise<Set<string>> {
  const { data, error } = await admin.from('casa_membros').select('user_id').eq('casa_id', casaId).eq('papel', 'adulto')
  if (error) throw new Error(`Falha ao ler os adultos da casa: ${error.message}`)
  return new Set((data ?? []).map((m) => m.user_id as string))
}

type Leitor = (admin: SupabaseClient, ctx: ContextoDeLeitura, e: Entrada, hoje: string) => Promise<unknown>

export const LEITORES: Readonly<Record<string, Leitor>> = {
  ver_o_que_pede_atencao: async (admin, ctx, _e, hoje) => lerAtencaoDoMuse(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje }),
  ver_resumo_do_mes: async (admin, ctx, e, hoje) => lerMesDoMuse(admin, { casaId: ctx.casaId, mes: mesDaEntrada(e, hoje), hoje }),
  ver_contas_a_pagar: async (admin, ctx, e, hoje) => lerContasDoMuse(admin, { casaId: ctx.casaId, mes: mesDaEntrada(e, hoje), hoje }),
  ver_agenda: async (admin, ctx, e, hoje) => {
    const dias = diasPedidos(textoOuNulo(e.dias))
    if (dias === null) throw new ErroDeUso('Informe dias de 1 a 31.')
    return lerAgendaDoMuse(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje, dias, incluirParaOutros: true })
  },
  ver_orcamentos: async (admin, ctx, e, hoje) => lerOrcamentosDoMuse(admin, { casaId: ctx.casaId, mes: mesDaEntrada(e, hoje) }),
  ver_gastos_por_categoria: async (admin, ctx, e, hoje) => lerGastosPorCategoriaDoMuse(admin, { casaId: ctx.casaId, mes: mesDaEntrada(e, hoje) }),
  ver_previsao: async (admin, ctx, e, hoje) => {
    const meses = mesesPedidos(textoOuNulo(e.meses))
    if (meses === null) throw new ErroDeUso('Informe meses de 1 a 12.')
    return lerPrevisaoDoMuse(admin, { casaId: ctx.casaId, hoje, meses })
  },
  ver_se_cabe_no_orcamento: async (admin, ctx, e, hoje) => {
    const categoria = categoriaPedida(textoOuNulo(e.categoria))
    // Até 2 casas decimais de verdade: 42.999 é recusado, não arredondado.
    const centavos = typeof e.valor === 'number' ? e.valor * 100 : Number.NaN
    const valor = Number.isFinite(centavos) && Math.abs(centavos - Math.round(centavos)) < 1e-6 ? valorPedido((Math.round(centavos) / 100).toFixed(2)) : null
    if (categoria === null) throw new ErroDeUso('Informe a categoria.')
    if (valor === null) throw new ErroDeUso('Informe o valor em reais, maior que zero, com até 2 casas.')
    const mes = mesDaEntrada(e, hoje)
    if (mes > limiteFuturo(hoje.slice(0, 7))) throw new ErroDeUso('O mês pode ser no máximo 12 meses à frente.')
    const r = await lerImpactoDoMuse(admin, { casaId: ctx.casaId, hoje, categoria, valor, mes })
    if (r instanceof Response) throw new ErroDeUso('Categoria desconhecida. Use um nome que aparece em ver_orcamentos ou ver_gastos_por_categoria.')
    return r
  },
  ver_analise_do_mes: async (admin, ctx, _e, hoje) => analiseParaOMuse(await lerAnaliseDaCasa(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje })),
  ver_datas_da_familia: async (admin, ctx, _e, hoje) => lerDatasDoMuse(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje }),
  ver_saude_financeira: async (admin, ctx, _e, hoje) => lerSaudeDoMuse(admin, { casaId: ctx.casaId, hoje }),
  ver_veiculos: async (admin, ctx, _e, hoje) => lerVeiculosDoMuse(admin, { casaId: ctx.casaId, hoje }),
  ver_lista_de_compras: async (admin, ctx) => {
    const itens = await listarCompras(comFiltroDeEspaco(admin, [ctx.casaId]), ctx.casaId)
    // O que falta comprar, e só os 20 comprados mais recentes (a lista da casa pode ser longa).
    return comprasParaOClaude([...itens.filter((i) => !i.comprado), ...jaComprados(itens).slice(0, 20)])
  },
  ver_tarefas: async (admin, ctx, _e, hoje) => {
    const [tarefas, adultos] = await Promise.all([listarTarefas(comFiltroDeEspaco(admin, [ctx.casaId]), ctx.casaId, somarDias(hoje, -DIAS_DE_CONFERIDAS)), adultosDaCasa(admin, ctx.casaId)])
    return tarefasParaOClaude(tarefas, { eu: ctx.userId, adultos, hoje })
  },
  ver_lembretes: async (admin, ctx, _e, hoje) => {
    const [lembretes, adultos] = await Promise.all([listarLembretes(comFiltroDeEspaco(admin, [ctx.casaId]), ctx.casaId, somarDias(hoje, -DIAS_DE_FEITOS)), adultosDaCasa(admin, ctx.casaId)])
    return lembretesParaOClaude(lembretes, { eu: ctx.userId, adultos, hoje })
  },
}

// As leituras desta lista. `ver_pedido` e `ver_compromissos_criados_pelo_claude` ficam com os pedidos (mcp-pedidos.ts, PR 4).
export const LEITURAS_PRONTAS: ReadonlySet<string> = new Set(Object.keys(LEITORES))
