import { notFound, redirect } from 'next/navigation'
import { PainelInstituicao } from '@/components/PainelInstituicao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { dadosDaInstituicao } from '@/lib/financas/investimentos-telas'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarInvestimentos } from '@/services/financas-repo'

// Tela de uma instituição (`/contas/investimentos/[instituicao]`). Endereço sem instituição correspondente = 404.
export async function ContasInstituicaoInvestimentos({ slug }: { slug: string }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const db = await criarClienteDoEspaco()
  const dados = dadosDaInstituicao(await listarInvestimentos(db), slug)
  if (!dados) notFound()
  return <PainelInstituicao {...dados} />
}
