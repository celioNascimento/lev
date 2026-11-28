import { redirect } from 'next/navigation'
import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { CONTAR_PADRAO, configEfetiva } from '@/lib/financas/fatura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

export async function ContasConfiguracoes() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const [cartoes, salva] = await Promise.all([listarCartoes(db), listarConfigCartao(db)])
  const config = configEfetiva(salva, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })
  return <PainelConfiguracoes config={config} contar={salva?.contar ?? CONTAR_PADRAO} />
}
