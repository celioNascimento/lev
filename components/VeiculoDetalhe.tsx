import { notFound, redirect } from 'next/navigation'
import { PainelVeiculo, type Abrir } from '@/components/PainelVeiculo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarKmDoVeiculo } from '@/services/veiculo-km-repo'
import { obterVeiculo } from '@/services/veiculos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM veículo. Id que não existe (ou que não é da casa, ou de quem não é adulto) vira 404.
export async function VeiculoDetalhe({ id, abrir }: { id: string; abrir?: Abrir }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const db = await criarClienteDoEspaco()
  // O veículo e os registros de km saem juntos (uma viagem só ao banco). Veículo inexistente vira 404 e os registros vêm vazios.
  const [veiculo, km] = await Promise.all([obterVeiculo(db, id), listarKmDoVeiculo(db, id)])
  if (!veiculo) notFound()
  return <PainelVeiculo veiculo={veiculo} leituras={km.leituras} abastecimentos={km.abastecimentos} hoje={diaDeHoje()} abrir={abrir} />
}
