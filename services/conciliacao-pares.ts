import type { SupabaseClient } from '@supabase/supabase-js'
import { validarDataLancamento, validarTipoLancamento } from '@/lib/financas/manual'
import { candidatosParaNovo, parearManualBanco, type CandidatoBanco, type ParSuspeito } from '@/lib/financas/pares-manual-banco'
import { validarValor } from '@/lib/financas/validar'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { lerLigacoes, type ConciliacaoRepo } from '@/services/conciliacao'
import { listarTransacoes } from '@/services/financas-repo'

// Mesmo alcance da Conferência.
const MESES_DA_BUSCA = 3

// Pares "à mão × banco" que parecem o mesmo gasto, nos últimos meses. Só leitura: nada se junta sozinho.
// Sem as ligações (falha ao ler) a lista sai mesmo assim; o banco recusa o que já estiver ligado na hora de juntar.
export async function paresSuspeitosDaConferencia(db: SupabaseClient, repo: ConciliacaoRepo): Promise<ParSuspeito[]> {
  const [transacoes, ligacoes] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -MESES_DA_BUSCA))), lerLigacoes(repo)])
  return parearManualBanco(transacoes, {
    recusados: ligacoes.recusados,
    bancoLigados: new Set(ligacoes.bancoLigados),
    manuaisLigados: new Set(ligacoes.manuaisLigados),
  })
}

// Antes de lançar à mão: o banco já trouxe algo parecido (mesmo valor, até 5 dias, mesmo sentido)? Só leitura.
// Entrada inválida ou falha na leitura devolvem lista vazia: o aviso nunca impede de lançar (a validação de verdade é a de criar).
export async function parecidosParaNovoLancamento(db: SupabaseClient, repo: ConciliacaoRepo, e: { tipo: unknown; valor: unknown; data: unknown; contaId?: unknown }): Promise<CandidatoBanco[]> {
  try {
    const tipo = validarTipoLancamento(e.tipo)
    const valor = validarValor(e.valor)
    const data = validarDataLancamento(e.data, diaDeHoje())
    if (!tipo.ok || !valor.ok || !data.ok) return []
    const [transacoes, ligacoes] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(data.valor.slice(0, 7), -1))), lerLigacoes(repo)])
    return candidatosParaNovo({ tipo: tipo.valor, valor: valor.valor, dia: data.valor, contaId: typeof e.contaId === 'string' ? e.contaId : null }, transacoes, { recusados: ligacoes.recusados, bancoLigados: new Set(ligacoes.bancoLigados), manuaisLigados: new Set(ligacoes.manuaisLigados) })
  } catch (erro) {
    console.error('falha ao buscar lançamentos parecidos:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return []
  }
}
