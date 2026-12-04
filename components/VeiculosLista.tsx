import { redirect } from 'next/navigation'
import { PainelVeiculos } from '@/components/PainelVeiculos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarVeiculos } from '@/services/veiculos-repo'

// Lê a sessão e os dados no servidor e entrega a lista de veículos pronta.
export async function VeiculosLista({ abrirNovo = false }: { abrirNovo?: boolean }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const veiculos = await listarVeiculos(db)
  return <PainelVeiculos abrirNovo={abrirNovo} veiculos={veiculos.map((veiculo) => ({ veiculo }))} />
}
