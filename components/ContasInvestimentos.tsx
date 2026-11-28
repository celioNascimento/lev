import { redirect } from 'next/navigation'
import { PainelInvestimentos } from '@/components/PainelInvestimentos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarInvestimentos } from '@/services/financas-repo'

export async function ContasInvestimentos() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const db = await criarClienteServidor()
  return <PainelInvestimentos painel={montarPainelInvestimentos(await listarInvestimentos(db))} />
}
