import { redirect } from 'next/navigation'
import { PainelConfigCartao } from '@/components/PainelConfigCartao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { CONTAR_PADRAO, configEfetiva } from '@/lib/financas/fatura'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarConfigCartoes } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

export async function ContasConfigCartao() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [cartoes, salva, porCartao] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db)])
  const config = configEfetiva(salva, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })
  // Cada cartão: as datas dele, senão as da casa, e o que o Pluggy informar vale mais que os dois.
  const doCartao = cartoes.flatMap((c) => (c.id ? [{ id: c.id, nome: c.nome, config: configEfetiva(porCartao[c.id] ?? salva, { fechamentoISO: c.fechamento, vencimentoISO: c.vencimento }) }] : []))
  return <PainelConfigCartao config={config} contar={salva?.contar ?? CONTAR_PADRAO} cartoes={doCartao} />
}
