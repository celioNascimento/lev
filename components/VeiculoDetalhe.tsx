import { notFound, redirect } from 'next/navigation'
import { PainelVeiculo } from '@/components/PainelVeiculo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { obterVeiculo } from '@/services/veiculos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM veículo. Id que não existe (ou que não é da casa, ou de quem não é adulto) vira 404.
export async function VeiculoDetalhe({ id }: { id: string }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const veiculo = await obterVeiculo(await criarClienteDoEspaco(), id)
  if (!veiculo) notFound()
  return <PainelVeiculo veiculo={veiculo} />
}
