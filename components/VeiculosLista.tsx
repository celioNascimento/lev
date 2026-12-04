import { redirect } from 'next/navigation'
import { PainelVeiculos } from '@/components/PainelVeiculos'
import { VeiculosSoAdultos } from '@/components/VeiculosSoAdultos'
import { papelDaPessoa } from '@/services/papel-repo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { diaDeHoje } from '@/lib/financas/periodo'
import { montarVencimentos } from '@/lib/veiculos/vencimentos-tela'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCnh } from '@/services/veiculo-vencimentos-repo'
import { atencaoPorVeiculo } from '@/services/veiculos-atencao'
import { listarVeiculos } from '@/services/veiculos-repo'

// Lê a sessão e os dados no servidor e entrega a lista de veículos pronta.
export async function VeiculosLista({ abrirNovo = false }: { abrirNovo?: boolean }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const papel = await papelDaPessoa(db, usuario.id)
  if (papel === 'filho' || papel === 'quadro') return <VeiculosSoAdultos />
  // A CNH é da pessoa e fica no espaço Meu: aparece em Meu e em Tudo, nunca na Família.
  const espaco = await lerEspacoDoPedido()
  const [veiculos, cnh] = await Promise.all([listarVeiculos(db), espaco === 'familia' ? null : listarCnh(db)])
  const cnhVista = cnh ? (montarVencimentos({ ...cnh, hoje: diaDeHoje() }).itens[0] ?? null) : null
  // Quantas coisas pedem atenção em cada veículo ativo (vencimentos e manutenção). Se a leitura de um falhar, ele só fica sem o selo.
  const atencoes = await atencaoPorVeiculo(db, veiculos, diaDeHoje())
  return <PainelVeiculos abrirNovo={abrirNovo} veiculos={veiculos.map((veiculo) => ({ veiculo, atencao: atencoes.get(veiculo.id) ?? 0 }))} cnh={cnhVista} mostrarCnh={espaco !== 'familia'} />
}
