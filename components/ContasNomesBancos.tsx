import { redirect } from 'next/navigation'
import { PainelNomesBancos } from '@/components/PainelNomesBancos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarContas } from '@/services/financas-repo'

export async function ContasNomesBancos() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [cartoes, contas] = await Promise.all([listarCartoes(db), listarContas(db)])
  const bancos = [
    ...contas.filter((c) => !c.manual).map((c) => ({ original: c.nomeOriginal ?? c.nome, apelido: c.nomeOriginal && c.nome !== c.nomeOriginal ? c.nome : null, rotulo: `Conta${c.finalNumero ? ` final ${c.finalNumero}` : ''}` })),
    ...cartoes.map((c) => ({ original: c.nomeOriginal ?? c.nome, apelido: c.nomeOriginal && c.nome !== c.nomeOriginal ? c.nome : null, rotulo: 'Cartão de crédito' })),
  ]
  return <PainelNomesBancos bancos={bancos} />
}
