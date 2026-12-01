import { redirect } from 'next/navigation'
import { PainelContasQueAparecem } from '@/components/PainelContasQueAparecem'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarContas } from '@/services/financas-repo'

export async function ContasQueAparecem() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const contas = await listarContas(db)
  return <PainelContasQueAparecem contas={contas.map((c) => ({ id: c.id, nome: c.nome, rotulo: c.manual ? 'Conta lançada à mão' : `Conta${c.finalNumero ? ` final ${c.finalNumero}` : ''}` }))} />
}
