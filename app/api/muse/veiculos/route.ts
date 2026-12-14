import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerVeiculosDoMuse } from '@/services/muse-veiculos-leitor'
import { responderMuse } from '@/services/muse-rotas'

// Veículos da casa Família: vencimentos, manutenção, km, consumo e custos agregados. Só leitura, sem parâmetros.
// Sem placa, marca, modelo, valor de compra nem compra individual. A CNH e os veículos do espaço Meu ficam de fora.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx) => lerVeiculosDoMuse(admin, { casaId: ctx.casaId, hoje: diaDeHoje() }))
}
