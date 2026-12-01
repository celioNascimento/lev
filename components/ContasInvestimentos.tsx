import { redirect } from 'next/navigation'
import { PainelInvestimentos } from '@/components/PainelInvestimentos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { evolucaoInvestimentos, montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarHistoricoInvestimentos, listarInvestimentos } from '@/services/financas-repo'

export async function ContasInvestimentos() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const db = await criarClienteDoEspaco()
  const [lista, historico] = await Promise.all([listarInvestimentos(db), listarHistoricoInvestimentos(db)])
  return <PainelInvestimentos painel={montarPainelInvestimentos(lista)} evolucao={evolucaoInvestimentos(historico)} />
}
