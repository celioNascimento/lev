import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { PainelPrevisao } from '@/components/PainelPrevisao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { mesDaFaturaAberta, resumoCaixa } from '@/lib/financas/caixa'
import { cartaoEmAndamento } from '@/lib/financas/cartao-andamento'
import { faturaEmAbertoDaCasa } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { montarPainel } from '@/lib/financas/painel'
import { resumoDeRenda } from '@/lib/financas/renda'
import { saldosDoMes } from '@/lib/financas/saldos'
import { serieDoMes, serieFutura, serieSemana } from '@/lib/financas/serie-saldo'
import { saldoBaseDaPrevisao, saldosFuturos } from '@/lib/financas/saldos-futuros'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { projetosParaPrevisao } from '@/lib/projetos/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarContas, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { listarItensProjeto, listarPrevistos, listarProjetos } from '@/services/projetos-repo'
import { carregarCategorias, listarConfigCartao, listarRenda } from '@/services/personalizacao-repo'

// Projetos em planejamento ou andamento, com o previsto de cada item, para a linha "Projetos" da previsão.
// Se a leitura falhar (ex.: tabela ainda não existe neste ambiente), a previsão segue sem projetos em vez de quebrar a tela.
async function lerProjetosPlanejados(db: Awaited<ReturnType<typeof criarClienteDoEspaco>>) {
  try {
    const [projetos, itens, previstos] = await Promise.all([listarProjetos(db), listarItensProjeto(db), listarPrevistos(db)])
    return projetosParaPrevisao(projetos, itens, previstos)
  } catch {
    return []
  }
}

export type PedidoContas = Promise<{ mes?: string | string[]; grupo?: string | string[] }>

// Lê a sessão e os dados no servidor, a cada visita, e entrega tudo pronto para a tela.
// Mês futuro vira previsão (compras do cartão já feitas + parcelas + média do que falta); os demais são o extrato do mês.
export async function ContasDoMes({ searchParams, tela = 'resumo' }: { searchParams: PedidoContas; tela?: 'resumo' | 'categorias' }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  const mes = resolverMes(pedido.mes, hoje, limiteFuturo(hoje))

  const db = await criarClienteDoEspaco()

  // Tudo o que a tela precisa sai de uma vez só: as consultas não dependem umas das outras, e cada ida ao banco custa tempo.
  // Mês futuro lê a base da previsão (últimos meses fechados); os demais, os 3 meses antes do pedido.
  const futuro = mes > hoje
  const [cartoes, configUsuario, faturasDigitadas, faturasPagas, contas, categorias, transacoes, rendas, planejados] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarFaturasMes(db),
    listarFaturasPagas(db),
    listarContas(db),
    carregarCategorias(db),
    listarTransacoes(db, inicioBusca(deslocarMes(futuro ? hoje : mes, -3))),
    futuro ? listarRenda(db) : Promise.resolve([]),
    futuro ? lerProjetosPlanejados(db) : Promise.resolve([]),
  ])
  // O cartão conta sempre no mês em que a fatura vence, e o pagamento pode ter sido feito até um mês antes.
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )

  const hojeDia = diaDeHoje()
  // Fatura em aberto: o total digitado, senão o saldo do banco (só antes do fechamento), senão a soma do Levia.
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
    for (let m = deslocarMes(hoje, 1); m <= mes; m = deslocarMes(m, 1)) previsoes.push(montarPrevisao(transacoes, m, hoje, regras, rendaDoMes(rendas, m), config, planejados))
    const saldoAtual = contas.reduce((s, c) => s + c.saldo, 0)
    const saldos = contas.length > 0 ? saldosFuturos(saldoBaseDaPrevisao(saldoAtual, faturaAbertaDe(transacoes) ?? 0, mesDaFaturaAberta(hojeDia, config), hoje), previsoes) : null
    return <PainelPrevisao previsao={previsoes[previsoes.length - 1]} mes={mes} mesAtual={hoje} saldos={saldos} serie={saldos ? serieFutura(mes, saldos) : null} />
  }

  const { regras } = categorias
  const faturaAberta = faturaAbertaDe(transacoes)
  const saldoAtual = contas.reduce((s, c) => s + c.saldo, 0)
  const saldos = contas.length > 0 ? saldosDoMes({ transacoes, saldoAtual, mes, mesAtual: hoje, faturaAPagar: faturaAberta ?? 0 }) : null
  // Mês em andamento: os últimos 7 dias. Mês fechado: o mês todo, do saldo inicial ao final.
  const serie = saldos ? (mes === hoje ? serieSemana({ transacoes, saldoAtual, hoje: hojeDia, agora: new Date().toISOString() }) : serieDoMes({ transacoes, saldoAtual, mes })) : null
  return (
    <PainelMes
      tela={tela}
      // "Onde o dinheiro foi": só o que foi gasto no mês, pela data da compra (o cartão entra no mês da compra, não no da fatura).
      painel={montarPainel(transacoes, mes, regras)}
      caixa={resumoCaixa(transacoes, mes, hojeDia, config, faturaAberta, regras)}
      cartoes={cartoes}
      contas={contas}
      mes={mes}
      mesAtual={hoje}
      hoje={hojeDia}
      proximoVencimento={proximoVencimento(hojeDia, config)}
      grupos={categorias.grupos}
      renda={resumoDeRenda(transacoes, mes, regras)}
      rendaAnterior={Object.fromEntries(resumoDeRenda(transacoes, deslocarMes(mes, -1), regras).porCategoria.map((c) => [c.categoria, c.total]))}
      saldos={saldos}
      serie={serie}
      andamento={mes === hoje && cartoes.length > 0 ? cartaoEmAndamento(transacoes, hojeDia, config, regras) : null}
    />
  )
}
