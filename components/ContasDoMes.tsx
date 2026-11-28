import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { PainelPrevisao } from '@/components/PainelPrevisao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { gruposDisponiveis } from '@/lib/financas/categorias'
import { montarPainel } from '@/lib/financas/painel'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarContas, listarTransacoes } from '@/services/financas-repo'
import { listarRegras, listarRenda } from '@/services/personalizacao-repo'

export type PedidoContas = Promise<{ mes?: string | string[]; grupo?: string | string[] }>

// Lê a sessão e os dados no servidor, a cada visita, e entrega tudo pronto para a tela.
// Mês futuro vira previsão (parcelas lançadas + média); os demais são o extrato do mês.
export async function ContasDoMes({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const mes = resolverMes((await searchParams).mes, hoje, limiteFuturo(hoje))

  const db = await criarClienteServidor()

  if (mes > hoje) {
    const [transacoes, regras, rendas] = await Promise.all([
      listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3))),
      listarRegras(db),
      listarRenda(db),
    ])
    return <PainelPrevisao previsao={montarPrevisao(transacoes, mes, hoje, regras, rendaDoMes(rendas, mes))} mes={mes} mesAtual={hoje} />
  }

  const [transacoes, cartoes, contas, regras] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -1))),
    listarCartoes(db),
    listarContas(db),
    listarRegras(db),
  ])
  return (
    <PainelMes
      painel={montarPainel(transacoes, mes, regras)}
      cartoes={cartoes}
      contas={contas}
      mes={mes}
      mesAtual={hoje}
      hoje={diaDeHoje()}
      grupos={gruposDisponiveis(regras)}
    />
  )
}
