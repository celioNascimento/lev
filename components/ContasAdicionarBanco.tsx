import { redirect } from 'next/navigation'
import { PainelAdicionarBanco } from '@/components/PainelAdicionarBanco'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarConexoes } from '@/lib/financas/conexoes'
import { diaDeHoje } from '@/lib/financas/periodo'
import { itemIdsDaVercel, lerEnderecoDashboard } from '@/lib/pluggy-config'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { conexoesComConsentimento } from '@/services/consentimento-bancario-repo'
import { listarConexoes } from '@/services/financas-repo'

export async function ContasAdicionarBanco() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const brutas = await listarConexoes(db)
  // Quem tem consentimento vigente: lido no servidor (a tabela não tem política para o navegador); os ids vêm da leitura da própria pessoa (RLS).
  const consentidas = await conexoesComConsentimento(criarClienteAdmin(), brutas.map((c) => c.id))
  return <PainelAdicionarBanco conexoes={montarConexoes(brutas, diaDeHoje(), itemIdsDaVercel(), consentidas)} enderecoDashboard={lerEnderecoDashboard()} />
}
