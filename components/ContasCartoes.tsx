import { redirect } from 'next/navigation'
import type { PedidoContas } from '@/components/ContasDoMes'
import { PainelCartoes, type CartaoNaLista, type ModoLista } from '@/components/PainelCartoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { faturaDoCartao, limiteDoCartao, transacoesDoCartao } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, mesValido } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'

// A aba Cartão: cada cartão com a fatura do mês escolhido (o do VENCIMENTO), pelas datas dele.
// Sem mês na URL, abre a fatura que está aberta hoje. Mês futuro mostra só o já comprometido.
export async function ContasCartoes({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const hojeDia = diaDeHoje()
  const pedido = await searchParams
  const db = await criarClienteDoEspaco()
  const [cartoes, casa, porCartao, faturas, pagas, categorias] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarConfigCartoes(db),
    listarFaturasMes(db),
    listarFaturasPagas(db),
    carregarCategorias(db),
  ])

  // As datas de cada cartão e a fatura que está aberta hoje para ele.
  const doCartao = cartoes.flatMap((c) => {
    if (!c.id) return []
    const config = comFechamentos(
      configEfetiva(porCartao[c.id] ?? casa, { fechamentoISO: c.fechamento, vencimentoISO: c.vencimento }),
      faturas.filter((f) => f.contaId === c.id),
    )
    return [{ cartao: c, id: c.id, config, aberta: proximoVencimento(hojeDia, config).slice(0, 7) }]
  })

  // Um mês só para a lista toda: o pedido, se valer; senão a fatura aberta do primeiro cartão.
  const padrao = doCartao[0]?.aberta ?? hoje
  const mes = mesValido(pedido.mes) && pedido.mes <= limiteFuturo(hoje) ? pedido.mes : padrao
  const modo: ModoLista = mes > padrao ? 'futura' : mes < padrao ? 'passada' : 'aberta'

  // Janela de dados: três meses antes do mês pedido (ou de hoje, o que vier primeiro), como na tela do cartão.
  const transacoes = doCartao.length > 0 ? await listarTransacoes(db, inicioBusca(deslocarMes(mes < hoje ? mes : hoje, -3))) : []

  const lista: CartaoNaLista[] = doCartao.map(({ cartao: c, id, config, aberta }) => {
    // Leva o mês escolhido para a tela do cartão; na fatura aberta dele, o toque abre como sempre.
    const href = mes === aberta ? `/contas/cartao/${id}` : `/contas/cartao/${id}?mes=${mes}`
    if (mes > aberta) {
      const p = montarPrevisao(transacoesDoCartao(transacoes, id), mes, hoje, categorias.regras, null, config)
      return { id, nome: c.nome, conferencia: null, limite: null, previsto: { reais: p.totalReais, parcelas: p.totalParcelas }, href }
    }
    const digitada = faturas.find((f) => f.contaId === id && f.mes === mes) ?? null
    const conferencia = faturaDoCartao({ transacoes, cartaoId: id, totalCartoes: cartoes.length, mes, hoje: hojeDia, config, digitada, pagaManual: pagas.some((p) => p.contaId === id && p.mes === mes) })
    // Limite e saldo do banco são de agora: só fazem sentido na fatura aberta.
    const naAberta = mes === aberta
    // Fechou e o total do app ainda não foi informado: a lista avisa para abrir e confirmar.
    const confirmar = naAberta && conferencia.status === 'fechada' && !digitada
    return { id, nome: c.nome, limite: naAberta ? limiteDoCartao(c) : null, banco: naAberta ? c.faturaAtual : null, conferencia, href, confirmar }
  })

  return <PainelCartoes cartoes={lista} modo={modo} mes={{ atual: mes, hoje: padrao, limite: limiteFuturo(hoje) }} />
}
