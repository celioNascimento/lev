import { redirect } from 'next/navigation'
import { PainelInvestimentos } from '@/components/PainelInvestimentos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarInvestimentos } from '@/services/financas-repo'

export async function ContasInvestimentos() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const db = await criarClienteDoEspaco()
  const lista = await listarInvestimentos(db)
  return <PainelInvestimentos painel={montarPainelInvestimentos(lista)} />
}
