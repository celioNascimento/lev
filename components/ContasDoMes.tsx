import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { PainelPrevisao } from '@/components/PainelPrevisao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { mesDaFaturaAberta, resumoCaixa } from '@/lib/financas/caixa'
import { faturaEmAbertoDaCasa } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { montarPainel } from '@/lib/financas/painel'
import { saldosDoMes } from '@/lib/financas/saldos'
import { comInvestimentos, historicoDesde } from '@/lib/financas/saldo-com-investimentos'
import { serieDoMes, serieFutura } from '@/lib/financas/serie-saldo'
import { saldoBaseDaPrevisao, saldosFuturos } from '@/lib/financas/saldos-futuros'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarContas, listarFaturasMes, listarFaturasPagas, listarHistoricoInvestimentos, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao, listarRenda } from '@/services/personalizacao-repo'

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

  // Tudo o que a tela precisa sai de uma vez só: as consultas não dependem umas das outras, e cada ida ao banco custa tempo.
  // Mês futuro lê a base da previsão (últimos meses fechados); os demais, os 3 meses antes do pedido.
  const futuro = mes > hoje
  const [cartoes, configUsuario, faturasDigitadas, faturasPagas, contas, categorias, transacoes, rendas, retratos] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarFaturasMes(db),
    listarFaturasPagas(db),
    listarContas(db),
    carregarCategorias(db),
    listarTransacoes(db, inicioBusca(deslocarMes(futuro ? hoje : mes, -3))),
    futuro ? listarRenda(db) : Promise.resolve([]),
    // A foto diária dos investimentos só entra no gráfico dos meses que já começaram.
    futuro ? Promise.resolve([]) : listarHistoricoInvestimentos(db),
  ])
  // O cartão conta sempre no mês em que a fatura vence, e o pagamento pode ter sido feito até um mês antes.
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )

  const hojeDia = diaDeHoje()
  // Fatura em aberto: o total digitado, senão o saldo do banco (só antes do fechamento), senão a soma do Lev.
  const faturaAbertaDe = (transacoes: Awaited<ReturnType<typeof listarTransacoes>>) =>
    faturaEmAbertoDaCasa({
      transacoes,
      cartoes: cartoes.flatMap((c) => (c.id ? [{ id: c.id, faturaAtual: c.faturaAtual }] : [])),
      mes: proximoVencimento(hojeDia, config).slice(0, 7),
      hoje: hojeDia,
      config,
      digitadas: faturasDigitadas,
      pagas: faturasPagas,
    })

  if (futuro) {
    const { regras } = categorias
    // Uma previsão por mês, do seguinte ao atual até o pedido: o saldo de cada mês parte do previsto do anterior.
    const previsoes = []
    for (let m = deslocarMes(hoje, 1); m <= mes; m = deslocarMes(m, 1)) previsoes.push(montarPrevisao(transacoes, m, hoje, regras, rendaDoMes(rendas, m), config))
    const saldoAtual = contas.reduce((s, c) => s + c.saldo, 0)
    const saldos = contas.length > 0 ? saldosFuturos(saldoBaseDaPrevisao(saldoAtual, faturaAbertaDe(transacoes) ?? 0, mesDaFaturaAberta(hojeDia, config), hoje), previsoes) : null
    return <PainelPrevisao previsao={previsoes[previsoes.length - 1]} mes={mes} mesAtual={hoje} saldos={saldos} serie={saldos ? serieFutura(mes, saldos) : null} />
  }

  const { regras } = categorias
  const faturaAberta = faturaAbertaDe(transacoes)
  const saldoAtual = contas.reduce((s, c) => s + c.saldo, 0)
  const saldos = contas.length > 0 ? saldosDoMes({ transacoes, saldoAtual, mes, mesAtual: hoje, faturaAPagar: faturaAberta ?? 0 }) : null
  const serie = saldos ? serieDoMes({ transacoes, saldoAtual, mes, mesAtual: hoje, hoje: hojeDia, previsto: saldos.previsto }) : null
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
      saldos={saldos}
      serie={serie}
      comInvestimentos={saldos && serie ? comInvestimentos({ serie, saldos, mes, retratos }) : null}
      historicoInvestimentosDesde={historicoDesde(retratos)}
    />
  )
}
