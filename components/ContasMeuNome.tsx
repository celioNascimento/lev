import { redirect } from 'next/navigation'
import { PainelMeuNome } from '@/components/PainelMeuNome'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { criarPerfilRepo } from '@/services/perfil-repo'

export async function ContasMeuNome() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const nome = await criarPerfilRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id).nome()
  return <PainelMeuNome nome={nome ?? null} />
}
