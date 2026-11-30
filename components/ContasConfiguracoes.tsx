import { redirect } from 'next/navigation'
import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarConexoes } from '@/lib/financas/conexoes'
import { CONTAR_PADRAO, configEfetiva } from '@/lib/financas/fatura'
import { diaDeHoje } from '@/lib/financas/periodo'
import { itemIdsDaVercel, lerEnderecoDashboard } from '@/lib/pluggy-config'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarConexoes, listarConfigCartoes, listarContas } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

export async function ContasConfiguracoes() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const [cartoes, contas, salva, porCartao, brutas] = await Promise.all([listarCartoes(db), listarContas(db), listarConfigCartao(db), listarConfigCartoes(db), listarConexoes(db)])
  const config = configEfetiva(salva, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })
  const bancos = [
    ...contas.filter((c) => !c.manual).map((c) => ({ original: c.nomeOriginal ?? c.nome, apelido: c.nomeOriginal && c.nome !== c.nomeOriginal ? c.nome : null, rotulo: `Conta${c.finalNumero ? ` final ${c.finalNumero}` : ''}` })),
    ...cartoes.map((c) => ({ original: c.nomeOriginal ?? c.nome, apelido: c.nomeOriginal && c.nome !== c.nomeOriginal ? c.nome : null, rotulo: 'Cartão de crédito' })),
  ]
  // Cada cartão: as datas dele, senão as da casa, e o que o Pluggy informar vale mais que os dois.
  const doCartao = cartoes.flatMap((c) => (c.id ? [{ id: c.id, nome: c.nome, config: configEfetiva(porCartao[c.id] ?? salva, { fechamentoISO: c.fechamento, vencimentoISO: c.vencimento }) }] : []))
  return <PainelConfiguracoes config={config} contar={salva?.contar ?? CONTAR_PADRAO} bancos={bancos} cartoes={doCartao} conexoes={montarConexoes(brutas, diaDeHoje(), itemIdsDaVercel())} enderecoDashboard={lerEnderecoDashboard()} />
}
