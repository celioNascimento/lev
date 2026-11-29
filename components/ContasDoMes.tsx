import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { PainelPrevisao } from '@/components/PainelPrevisao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { resumoCaixa } from '@/lib/financas/caixa'
import { faturaEmAbertoDaCasa } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { montarPainel } from '@/lib/financas/painel'
import { saldosDoMes } from '@/lib/financas/saldos'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarContas, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao, listarRegras, listarRenda } from '@/services/personalizacao-repo'

export type PedidoContas = Promise<{ mes?: string | string[]; grupo?: string | string[] }>

// Lê a sessão e os dados no servidor, a cada visita, e entrega tudo pronto para a tela.
// Mês futuro vira previsão (compras do cartão já feitas + parcelas + média do que falta); os demais são o extrato do mês.
export async function ContasDoMes({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  const mes = resolverMes(pedido.mes, hoje, limiteFuturo(hoje))

  const db = await criarClienteServidor()

  // O cartão conta sempre no mês em que a fatura vence, e o pagamento pode ter sido feito até um mês antes.
  const [cartoes, configUsuario, faturasDigitadas, faturasPagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarFaturasMes(db), listarFaturasPagas(db)])
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )

  if (mes > hoje) {
    const [transacoes, regras, rendas] = await Promise.all([
      listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3))),
      listarRegras(db),
      listarRenda(db),
    ])
    return <PainelPrevisao previsao={montarPrevisao(transacoes, mes, hoje, regras, rendaDoMes(rendas, mes), config)} mes={mes} mesAtual={hoje} />
  }

  const [contas, categorias] = await Promise.all([listarContas(db), carregarCategorias(db)])
  const transacoes = await listarTransacoes(db, inicioBusca(deslocarMes(mes, -3)))
  const { regras } = categorias
  const hojeDia = diaDeHoje()
  // Fatura em aberto: o total digitado, senão o saldo do banco (só antes do fechamento), senão a soma do Lev.
  const faturaAberta = faturaEmAbertoDaCasa({
    transacoes,
    cartoes: cartoes.flatMap((c) => (c.id ? [{ id: c.id, faturaAtual: c.faturaAtual }] : [])),
    mes: proximoVencimento(hojeDia, config).slice(0, 7),
    hoje: hojeDia,
    config,
    digitadas: faturasDigitadas,
    pagas: faturasPagas,
  })
  const saldoAtual = contas.reduce((s, c) => s + c.saldo, 0)
  return (
    <PainelMes
      painel={montarPainel(transacoes, mes, regras, config)}
      caixa={resumoCaixa(transacoes, mes, hojeDia, config, faturaAberta, regras)}
      cartoes={cartoes}
      contas={contas}
      mes={mes}
      mesAtual={hoje}
      hoje={hojeDia}
      proximoVencimento={proximoVencimento(hojeDia, config)}
      grupos={categorias.grupos}
      saldos={contas.length > 0 ? saldosDoMes({ transacoes, saldoAtual, mes, mesAtual: hoje, faturaAPagar: faturaAberta ?? 0 }) : null}
    />
  )
}
