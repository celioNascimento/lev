import { redirect } from 'next/navigation'
import { PainelCofre } from '@/components/PainelCofre'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { criarCofreRepo } from '@/services/cofre-repo'

// O loader do cofre (servidor): confere o login e entrega ao navegador SÓ texto cifrado (o perfil com as chaves envelopadas e os blocos
// dos itens). Quem decifra é o aparelho, com a senha-mestra. Leitura pelo cliente do usuário (RLS: só o dele, com 2º fator).
export async function CofreDaPessoa() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const repo = criarCofreRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id)
  const [casaId, perfil] = await Promise.all([repo.casaPessoalId(), repo.lerPerfil()])
  if (perfil === undefined) return <PainelCofre situacao="sem_tabela" casaId={null} perfil={null} linhas={[]} />
  if (!casaId) return <PainelCofre situacao="sem_casa" casaId={null} perfil={perfil} linhas={[]} />
  const linhas = perfil ? await repo.listarItens(casaId) : []
  return <PainelCofre situacao="ok" casaId={casaId} perfil={perfil} linhas={linhas} />
}
