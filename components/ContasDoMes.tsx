import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { PainelPrevisao } from '@/components/PainelPrevisao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { montarPainel } from '@/lib/financas/painel'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarContas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao, listarRegras, listarRenda } from '@/services/personalizacao-repo'

export type PedidoContas = Promise<{ mes?: string | string[]; grupo?: string | string[]; visao?: string | string[] }>

// Lê a sessão e os dados no servidor, a cada visita, e entrega tudo pronto para a tela.
// Mês futuro vira previsão (parcelas lançadas + média); os demais são o extrato do mês.
export async function ContasDoMes({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  const mes = resolverMes(pedido.mes, hoje, limiteFuturo(hoje))

  const db = await criarClienteServidor()

  if (mes > hoje) {
    const [transacoes, regras, rendas] = await Promise.all([
      listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3))),
      listarRegras(db),
      listarRenda(db),
    ])
    return <PainelPrevisao previsao={montarPrevisao(transacoes, mes, hoje, regras, rendaDoMes(rendas, mes))} mes={mes} mesAtual={hoje} />
  }

  // Pelo caixa, a compra de um mês pode cair até dois meses depois; busca mais para trás.
  const [cartoes, contas, categorias, configUsuario] = await Promise.all([listarCartoes(db), listarContas(db), carregarCategorias(db), listarConfigCartao(db)])
  // Sem escolha na tela, vale o padrão das configurações (mês da compra ou do vencimento).
  const caixa = pedido.visao === 'caixa' || (pedido.visao !== 'compra' && configUsuario?.contar === 'vencimento')
  const transacoes = await listarTransacoes(db, inicioBusca(deslocarMes(mes, caixa ? -3 : -1)))
  const { regras } = categorias
  const config = configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })
  const hojeDia = diaDeHoje()
  return (
    <PainelMes
      painel={montarPainel(transacoes, mes, regras, caixa ? config : undefined)}
      cartoes={cartoes}
      contas={contas}
      mes={mes}
      mesAtual={hoje}
      hoje={hojeDia}
      visao={caixa ? 'caixa' : 'compra'}
      configFatura={config}
      proximoVencimento={proximoVencimento(hojeDia, config)}
      grupos={categorias.grupos}
    />
  )
}
