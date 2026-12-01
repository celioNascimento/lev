import { redirect } from 'next/navigation'
import { PainelImportar } from '@/components/PainelImportar'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarContas } from '@/services/financas-repo'
import { listarLotes } from '@/services/importacao-repo'

// Lê a sessão e os dados no servidor e entrega tudo pronto para a tela de importar extratos.
export async function ContasImportar() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [contas, cartoes, lotes] = await Promise.all([listarContas(db), listarCartoes(db), listarLotes(db)])
  // Só contas que vieram do banco: a importação não mexe nas contas manuais (Dinheiro, Carteira).
  const destinos = [
    ...contas.filter((c) => !c.manual).map((c) => ({ id: c.id, nome: c.nome, tipo: 'BANK' as const })),
    ...cartoes.flatMap((c) => (c.id ? [{ id: c.id, nome: `${c.nome} (cartão)`, tipo: 'CREDIT' as const }] : [])),
  ]
  return <PainelImportar destinos={destinos} lotes={lotes} />
}
