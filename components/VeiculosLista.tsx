import { redirect } from 'next/navigation'
import { PainelVeiculos } from '@/components/PainelVeiculos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { diaDeHoje } from '@/lib/financas/periodo'
import { montarVencimentos } from '@/lib/veiculos/vencimentos-tela'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCnh } from '@/services/veiculo-vencimentos-repo'
import { listarVeiculos } from '@/services/veiculos-repo'

// Lê a sessão e os dados no servidor e entrega a lista de veículos pronta.
export async function VeiculosLista({ abrirNovo = false }: { abrirNovo?: boolean }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  // A CNH é da pessoa e fica no espaço Meu: aparece em Meu e em Tudo, nunca na Família.
  const espaco = await lerEspacoDoPedido()
  const [veiculos, cnh] = await Promise.all([listarVeiculos(db), espaco === 'familia' ? null : listarCnh(db)])
  const cnhVista = cnh ? (montarVencimentos({ ...cnh, hoje: diaDeHoje() }).itens[0] ?? null) : null
  return <PainelVeiculos abrirNovo={abrirNovo} veiculos={veiculos.map((veiculo) => ({ veiculo }))} cnh={cnhVista} mostrarCnh={espaco !== 'familia'} />
}
