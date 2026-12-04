import type { SupabaseClient } from '@supabase/supabase-js'
import { atencaoDoVeiculo } from '@/lib/veiculos/atencao'
import type { Veiculo } from '@/lib/veiculos/tipos'
import { listarKmDoVeiculo } from './veiculo-km-repo'
import { listarManutencaoDoVeiculo } from './veiculo-manutencao-repo'
import { listarVencimentosDoVeiculo } from './veiculo-vencimentos-repo'

// Quantas coisas pedem atenção em cada veículo ativo (vencimentos e manutenção). Serve à lista de Veículos e ao bloco da tela inicial.
// Se a leitura de um veículo falhar, ele só fica sem o selo (0): não derruba a tela nem os outros.
export async function atencaoPorVeiculo(db: SupabaseClient, veiculos: readonly Veiculo[], hoje: string): Promise<Map<string, number>> {
  return new Map<string, number>(
    await Promise.all(
      veiculos
        .filter((v) => !v.arquivado)
        .map(async (v): Promise<[string, number]> => {
          try {
            const [km, manut, venc] = await Promise.all([listarKmDoVeiculo(db, v.id), listarManutencaoDoVeiculo(db, v.id), listarVencimentosDoVeiculo(db, v.id)])
            return [v.id, atencaoDoVeiculo({ tipo: v.tipo, leituras: km.leituras, abastecimentos: km.abastecimentos, planos: manut.planos, itens: manut.itens, ...venc, hoje })]
          } catch {
            return [v.id, 0]
          }
        }),
    ),
  )
}
