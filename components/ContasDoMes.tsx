import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { gruposDisponiveis } from '@/lib/financas/categorias'
import { montarPainel } from '@/lib/financas/painel'
import { deslocarMes, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarTransacoes } from '@/services/financas-repo'
import { listarRegras } from '@/services/personalizacao-repo'

export type PedidoContas = Promise<{ mes?: string | string[]; grupo?: string | string[] }>

// Lê a sessão e os dados no servidor, a cada visita, e entrega tudo pronto para a tela.
export async function ContasDoMes({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const mes = resolverMes((await searchParams).mes, hoje)

  const db = await criarClienteServidor()
  const [transacoes, cartoes, regras] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -1))),
    listarCartoes(db),
    listarRegras(db),
  ])
  return <PainelMes painel={montarPainel(transacoes, mes, regras)} cartoes={cartoes} mes={mes} mesAtual={hoje} grupos={gruposDisponiveis(regras)} />
}
