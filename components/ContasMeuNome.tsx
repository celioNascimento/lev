import { redirect } from 'next/navigation'
import { PainelMeuNome } from '@/components/PainelMeuNome'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { criarMinhaDataRepo } from '@/services/datas-familia-repo'
import { criarPerfilRepo } from '@/services/perfil-repo'

export async function ContasMeuNome() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const db = await criarClienteServidor()
  const admin = criarClienteAdmin()
  const datas = criarMinhaDataRepo(db, admin, usuario.id)
  // O aniversário nunca derruba a tela do nome: sem o recurso no banco ou com erro, a seção some.
  const [nome, papel, data] = await Promise.all([
    criarPerfilRepo(db, admin, usuario.id).nome(),
    datas.papel().catch(() => null),
    datas.ler().catch(() => undefined),
  ])
  // Filho e tablet não cadastram a própria data (um adulto informa a do filho).
  const podeData = data !== undefined && papel !== 'filho' && papel !== 'quadro'
  return <PainelMeuNome nome={nome ?? null} data={data ?? null} podeData={podeData} />
}
