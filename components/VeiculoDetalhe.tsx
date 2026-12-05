import { notFound, redirect } from 'next/navigation'
import { PainelVeiculo, type Abrir } from '@/components/PainelVeiculo'
import { VeiculosSoAdultos } from '@/components/VeiculosSoAdultos'
import { papelDaPessoa } from '@/services/papel-repo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { gastosDoVeiculo } from '@/lib/veiculos/custo'
import { montarDinheiroDoVeiculo } from '@/lib/veiculos/dinheiro'
import { kmAtual, registrosDeKm } from '@/lib/veiculos/km'
import { montarManutencao } from '@/lib/veiculos/manutencao-tela'
import { comPagamentosDeVencimento, ligacoesDePagamento, montarVencimentos } from '@/lib/veiculos/vencimentos-tela'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'
import { listarOpcoesVeiculo } from '@/services/veiculo-gastos-repo'
import { listarKmDoVeiculo } from '@/services/veiculo-km-repo'
import { listarManutencaoDoVeiculo } from '@/services/veiculo-manutencao-repo'
import { listarVencimentosDoVeiculo } from '@/services/veiculo-vencimentos-repo'
import { obterVeiculo } from '@/services/veiculos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM veículo. Id que não existe (ou que não é da casa, ou de quem não é adulto) vira 404.
export async function VeiculoDetalhe({ id, abrir, aba }: { id: string; abrir?: Abrir; aba?: string }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const db = await criarClienteDoEspaco()
  const papel = await papelDaPessoa(db, usuario.id)
  if (papel === 'filho' || papel === 'quadro') return <VeiculosSoAdultos />
  // O veículo, o km e o dinheiro (compras das Contas) saem juntos. Veículo inexistente vira 404. As compras marcadas podem ser de
  // anos atrás ("Desde a compra"): lê cinco anos.
  const hoje = diaDeHoje()
  const [veiculo, km, lidas, categorias, caixa, opcoes, manut, venc] = await Promise.all([
    obterVeiculo(db, id),
    listarKmDoVeiculo(db, id),
    listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -60)), undefined, { inteiras: true }),
    carregarCategorias(db),
    listarConfigCartao(db),
    listarOpcoesVeiculo(db),
    listarManutencaoDoVeiculo(db, id),
    listarVencimentosDoVeiculo(db, id),
  ])
  if (!veiculo) notFound()
  // Compra que pagou um vencimento (conta a pagar ligada) entra nos Custos sem contar duas vezes: a marca vale só nesta tela.
  const transacoes = comPagamentosDeVencimento(lidas, id, ligacoesDePagamento(venc))
  // O km de cada serviço (um por serviço) entra no km atual e no custo por km.
  const servicosKm = [...new Map(manut.itens.map((i) => [i.servicoId, { servicoId: i.servicoId, data: i.data, km: i.km }])).values()]
  const dinheiro = { ...montarDinheiroDoVeiculo({ veiculo, transacoes, leituras: km.leituras, abastecimentos: km.abastecimentos, servicosKm, regras: categorias.regras, caixa: caixa ?? undefined, hoje }), opcoes }
  const valorPorGasto = new Map(gastosDoVeiculo(transacoes, id, categorias.regras, caixa ?? undefined).compras.map((c) => [c.gastoId, c.valor]))
  const atual = kmAtual(registrosDeKm(km.leituras, km.abastecimentos, servicosKm))
  const manutencao = montarManutencao({ planos: manut.planos, itens: manut.itens, tipo: veiculo.tipo, kmAtual: atual?.km ?? null, hoje, valorPorGasto })
  return <PainelVeiculo veiculo={veiculo} leituras={km.leituras} abastecimentos={km.abastecimentos} hoje={hoje} abrir={abrir} aba={aba} dinheiro={dinheiro} manutencao={manutencao} vencimentos={montarVencimentos({ ...venc, hoje })} servicosKm={servicosKm} />
}
