import { redirect } from 'next/navigation'
import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { CONTAR_PADRAO, configEfetiva } from '@/lib/financas/fatura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarContas } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

export async function ContasConfiguracoes() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const [cartoes, contas, salva] = await Promise.all([listarCartoes(db), listarContas(db), listarConfigCartao(db)])
  const config = configEfetiva(salva, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })
  const bancos = [
    ...contas.filter((c) => !c.manual).map((c) => ({ original: c.nomeOriginal ?? c.nome, apelido: c.nomeOriginal && c.nome !== c.nomeOriginal ? c.nome : null, rotulo: `Conta${c.finalNumero ? ` final ${c.finalNumero}` : ''}` })),
    ...cartoes.map((c) => ({ original: c.nomeOriginal ?? c.nome, apelido: c.nomeOriginal && c.nome !== c.nomeOriginal ? c.nome : null, rotulo: 'Cartão de crédito' })),
  ]
  return <PainelConfiguracoes config={config} contar={salva?.contar ?? CONTAR_PADRAO} bancos={bancos} />
}
