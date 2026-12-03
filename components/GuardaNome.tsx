import { PedirNome } from '@/components/PedirNome'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { precisaDoNome } from '@/services/perfil'
import { criarPerfilRepo } from '@/services/perfil-repo'

// No módulo de Contas, quem ainda não disse o nome vê o pedido (sem como pular). Quem já disse, ou se o recurso ainda não está no
// banco, não vê nada. Usa o cliente comum: a tabela do perfil não tem casa_id (não passa pelo filtro de espaço).
export async function GuardaNome() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const repo = criarPerfilRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id)
  return (await precisaDoNome(repo)) ? <PedirNome /> : null
}
