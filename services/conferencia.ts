import type { SupabaseClient } from '@supabase/supabase-js'
import { conferirLancamentos, type Alerta } from '@/lib/financas/conferencia'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { listarTransacoes } from '@/services/financas-repo'

// Quantos meses para trás a Conferência olha (mesmo alcance que a Saúde já usava).
const MESES_DA_CONFERENCIA = 3

// Lê os lançamentos dos últimos meses e devolve o que merece uma olhada. Quem usa: a tela de Conferência, a Saúde (contador no ⋮) e a barra de abas (ponto).
export async function alertasDeConferencia(db: SupabaseClient): Promise<Alerta[]> {
  const transacoes = await listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -MESES_DA_CONFERENCIA)))
  return conferirLancamentos(transacoes, diaDeHoje())
}
