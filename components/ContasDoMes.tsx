import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarPainel } from '@/lib/financas/painel'
import { deslocarMes, inicioBusca, mesDeHoje, mesValido } from '@/lib/financas/periodo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarTransacoes } from '@/services/financas-repo'

type Props = { searchParams: Promise<{ mes?: string | string[] }> }

// Lê a sessão e os dados no servidor, a cada visita, e entrega tudo pronto para a tela.
export async function ContasDoMes({ searchParams }: Props) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = (await searchParams).mes
  const mes = mesValido(pedido) && pedido <= hoje ? pedido : hoje

  const db = await criarClienteServidor()
  const [transacoes, cartoes] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -1))),
    listarCartoes(db),
  ])
  return <PainelMes painel={montarPainel(transacoes, mes)} cartoes={cartoes} mes={mes} mesAtual={hoje} />
}
