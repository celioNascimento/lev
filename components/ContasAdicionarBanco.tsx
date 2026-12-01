import { redirect } from 'next/navigation'
import { PainelAdicionarBanco } from '@/components/PainelAdicionarBanco'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarConexoes } from '@/lib/financas/conexoes'
import { diaDeHoje } from '@/lib/financas/periodo'
import { itemIdsDaVercel, lerEnderecoDashboard } from '@/lib/pluggy-config'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarConexoes } from '@/services/financas-repo'

export async function ContasAdicionarBanco() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const brutas = await listarConexoes(db)
  return <PainelAdicionarBanco conexoes={montarConexoes(brutas, diaDeHoje(), itemIdsDaVercel())} enderecoDashboard={lerEnderecoDashboard()} />
}
