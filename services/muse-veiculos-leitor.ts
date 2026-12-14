import type { SupabaseClient } from '@supabase/supabase-js'
import { semPresenteOculto } from '@/lib/muse/exclusoes'
import { veiculosParaOMuse, type VeiculoParaOMuse } from '@/lib/muse/veiculos'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { calcularConsumo } from '@/lib/veiculos/consumo'
import { gastosDoVeiculo } from '@/lib/veiculos/custo'
import { montarDinheiroDoVeiculo } from '@/lib/veiculos/dinheiro'
import { kmAtual, registrosDeKm } from '@/lib/veiculos/km'
import { montarManutencao } from '@/lib/veiculos/manutencao-tela'
import { comPagamentosDeVencimento, ligacoesDePagamento, montarVencimentos } from '@/lib/veiculos/vencimentos-tela'
import { listarTransacoes } from './financas-repo'
import { carregarCategorias, listarConfigCartao } from './personalizacao-repo'
import { listarKmDoVeiculo } from './veiculo-km-repo'
import { listarManutencaoDoVeiculo } from './veiculo-manutencao-repo'
import { listarVencimentosDoVeiculo } from './veiculo-vencimentos-repo'
import { listarVeiculos } from './veiculos-repo'

// Veículos para o Muse (docs/passagem-muse-saude-veiculos.md). Mesma montagem da tela do veículo (components/VeiculoDetalhe.tsx), mas lida com a chave
// de SERVIÇO presa à casa da chave (casa_id nunca vem do pedido): só a casa Família, e só os veículos ativos. As compras saem sem presente oculto antes
// de qualquer soma. A CNH mora na casa pessoal e por isso nunca aparece aqui.
export async function lerVeiculosDoMuse(admin: SupabaseClient, e: { casaId: string; hoje: string }): Promise<Record<string, unknown>[]> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const veiculos = (await listarVeiculos(db)).filter((v) => !v.arquivado)
  if (veiculos.length === 0) return []
  // As compras marcadas podem ser de anos atrás: lê cinco anos, como a tela. Lê UMA vez para todos os veículos.
  const [lidas, categorias, caixa] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(e.hoje.slice(0, 7), -60)), undefined, { inteiras: true }), carregarCategorias(db), listarConfigCartao(db)])
  const compras = semPresenteOculto(lidas)

  const itens: VeiculoParaOMuse[] = await Promise.all(
    veiculos.map(async (veiculo) => {
      const [km, manut, venc] = await Promise.all([listarKmDoVeiculo(db, veiculo.id), listarManutencaoDoVeiculo(db, veiculo.id), listarVencimentosDoVeiculo(db, veiculo.id)])
      const transacoes = comPagamentosDeVencimento(compras, veiculo.id, ligacoesDePagamento(venc))
      const servicosKm = [...new Map(manut.itens.map((i) => [i.servicoId, { servicoId: i.servicoId, data: i.data, km: i.km }])).values()]
      const atual = kmAtual(registrosDeKm(km.leituras, km.abastecimentos, servicosKm))
      const dinheiro = montarDinheiroDoVeiculo({ veiculo, transacoes, leituras: km.leituras, abastecimentos: km.abastecimentos, servicosKm, regras: categorias.regras, caixa: caixa ?? undefined, hoje: e.hoje }).resumo
      const valorPorGasto = new Map(gastosDoVeiculo(transacoes, veiculo.id, categorias.regras, caixa ?? undefined).compras.map((c) => [c.gastoId, c.valor]))
      return {
        veiculo,
        km: atual,
        consumo: calcularConsumo(km.abastecimentos),
        dinheiro,
        manutencao: montarManutencao({ planos: manut.planos, itens: manut.itens, tipo: veiculo.tipo, kmAtual: atual?.km ?? null, hoje: e.hoje, valorPorGasto }),
        vencimentos: montarVencimentos({ ...venc, hoje: e.hoje }),
      }
    }),
  )
  return veiculosParaOMuse(itens)
}
