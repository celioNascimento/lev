import { notFound, redirect } from 'next/navigation'
import { PainelVeiculo, type Abrir } from '@/components/PainelVeiculo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { montarDinheiroDoVeiculo } from '@/lib/veiculos/dinheiro'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'
import { listarOpcoesVeiculo } from '@/services/veiculo-gastos-repo'
import { listarKmDoVeiculo } from '@/services/veiculo-km-repo'
import { obterVeiculo } from '@/services/veiculos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM veículo. Id que não existe (ou que não é da casa, ou de quem não é adulto) vira 404.
export async function VeiculoDetalhe({ id, abrir }: { id: string; abrir?: Abrir }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const db = await criarClienteDoEspaco()
  // O veículo, o km e o dinheiro (compras das Contas) saem juntos. Veículo inexistente vira 404. As compras marcadas podem ser de
  // anos atrás ("Desde a compra"): lê cinco anos.
  const hoje = diaDeHoje()
  const [veiculo, km, transacoes, categorias, caixa, opcoes] = await Promise.all([
    obterVeiculo(db, id),
    listarKmDoVeiculo(db, id),
    listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -60)), undefined, { inteiras: true }),
    carregarCategorias(db),
    listarConfigCartao(db),
    listarOpcoesVeiculo(db),
  ])
  if (!veiculo) notFound()
  const dinheiro = { ...montarDinheiroDoVeiculo({ veiculo, transacoes, leituras: km.leituras, abastecimentos: km.abastecimentos, regras: categorias.regras, caixa: caixa ?? undefined, hoje }), opcoes }
  return <PainelVeiculo veiculo={veiculo} leituras={km.leituras} abastecimentos={km.abastecimentos} hoje={hoje} abrir={abrir} dinheiro={dinheiro} />
}
