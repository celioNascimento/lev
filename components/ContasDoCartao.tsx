import { notFound, redirect } from 'next/navigation'
import { PainelCartao } from '@/components/PainelCartao'
import { PainelCartaoPrevisto } from '@/components/PainelCartaoPrevisto'
import type { PedidoContas } from '@/components/ContasDoMes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { pagamentosDeFatura } from '@/lib/financas/caixa'
import { montarPainelCartao } from '@/lib/financas/cartao'
import { itensDaConfirmacao } from '@/lib/financas/confirmar-fatura'
import { faturaDoCartao, transacoesDoCartao, valorDaFatura } from '@/lib/financas/cartao-fatura'
import { contextoDoCartao } from '@/lib/financas/cartao-contexto'
import { dadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { montarPrevisao } from '@/lib/financas/previsao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'
import { listarOpcoesProjeto } from '@/services/projetos-repo'
import { listarOpcoesVeiculo } from '@/services/veiculo-gastos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM cartão: fatura do mês (mês do vencimento), faixa de faturas, conferência e resumo dos gastos. Com `tela="compras"`, a tela própria das compras da fatura.
export async function ContasDoCartao({ id, searchParams, tela = 'resumo' }: { id: string; searchParams: PedidoContas; tela?: 'resumo' | 'compras' }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const hoje = mesDeHoje()
  const hojeDia = diaDeHoje()
  const pedido = await searchParams
  const grupoPedido = typeof pedido.grupo === 'string' ? pedido.grupo : null
  const rota = `/contas/cartao/${id}`

  const db = await criarClienteDoEspaco()
  const [cartoes, casa, porCartao, faturas, pagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db), listarFaturasMes(db), listarFaturasPagas(db)])
  const cartao = cartoes.find((c) => c.id === id)
  if (!cartao) notFound()
  const { config, aberta, mes } = contextoDoCartao({ cartao, casa, porCartao: porCartao[id], faturas: faturas.filter((f) => f.contaId === id), hojeDia, mesPedido: pedido.mes })

  if (mes > aberta) {
    const [todas, { regras }] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3)), undefined), carregarCategorias(db)])
    return <PainelCartaoPrevisto previsao={montarPrevisao(transacoesDoCartao(todas, id), mes, hoje, regras, null, config)} mes={mes} mesAtual={aberta} rota={rota} />
  }

  const [todas, categorias, projetos, veiculos, contasAPagar, pagamentosConta] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes < deslocarMes(aberta, -3) ? mes : deslocarMes(aberta, -3), -3))),
    carregarCategorias(db),
    listarOpcoesProjeto(db),
    listarOpcoesVeiculo(db),
    listarContasAPagar(db),
    listarPagamentosConta(db),
  ])
  const { regras } = categorias
  const transacoes = transacoesDoCartao(todas, id)

  let painel = montarPainelCartao(transacoes, mes, grupoPedido, regras, config)
  // Categoria que não existe neste mês (link antigo, por exemplo): volta para "Tudo".
  const grupo = grupoPedido && painel.grupos.some((g) => g.grupo === grupoPedido) ? grupoPedido : null
  if (grupo !== grupoPedido) painel = montarPainelCartao(transacoes, mes, null, regras, config)

  const daFatura = (m: string) => faturas.find((f) => f.contaId === id && f.mes === m) ?? null
  const pagaDe = (m: string) => pagas.find((p) => p.contaId === id && p.mes === m) ?? null
  const conferir = (m: string) => faturaDoCartao({ transacoes: todas, cartaoId: id, totalCartoes: cartoes.length, mes: m, hoje: hojeDia, config, digitada: daFatura(m), pagaManual: pagaDe(m) !== null })
  const digitada = daFatura(mes)
  const conferencia = conferir(mes)
  // A fatura aberta que já fechou, sem o total do app: pede a confirmação (compras para ticar + total).
  const confirmacao = mes === aberta && conferencia.status === 'fechada' && !digitada ? { ...itensDaConfirmacao(transacoes, mes, config), somaFatura: conferencia.soma } : null
  const fatura = {
    conferencia,
    confirmacao,
    contaId: id,
    digitada: digitada ? { total: digitada.total, fechamento: digitada.fechamento, vencimento: digitada.vencimento } : null,
    sugestaoPluggy: mes === aberta ? cartao.faturaAtual : null,
    hoje: hojeDia,
    pagaEm: pagaDe(mes)?.pagoEm ?? null,
  }

  // As faturas dos últimos seis meses até a aberta, para a lista "Faturas" (escolher uma leva à conferência). Mês sem nada (antes dos dados) fica de fora,
  // salvo a aberta e o mês que a pessoa está vendo.
  const mesesDaLista = [...new Set([-5, -4, -3, -2, -1, 0].map((d) => deslocarMes(aberta, d)).concat(mes))].sort()
  const faixa = mesesDaLista
    .map((m) => {
      const c = conferir(m)
      return { mes: m, valor: valorDaFatura(c, m === aberta ? cartao.faturaAtual : null).valor, status: c.status }
    })
    .filter((f) => f.valor > 0 || f.mes === aberta || f.mes === mes)

  // Pagamentos feitos na conta que contam neste mês e são deste cartão (ou ainda sem cartão escolhido).
  const pagamentos = pagamentosDeFatura(todas, config).filter((p) => (p.mesFatura === mes || p.mesPago === mes) && (p.cartaoId === id || p.cartaoId === null))

  return (
    <PainelCartao
      tela={tela}
      pagamentos={pagamentos}
      projetos={projetos}
      veiculos={veiculos}
      contaDaSaida={dadosDaSaida(contasAPagar, pagamentosConta, hoje, hojeDia)}
      opcoesCartao={cartoes.flatMap((c) => (c.id ? [{ id: c.id, nome: c.nome }] : []))}
      painel={painel}
      cartoes={[cartao]}
      mes={mes}
      mesAtual={aberta}
      grupo={grupo}
      grupos={categorias.grupos}
      fatura={fatura}
      faturas={faixa}
      rota={rota}
    />
  )
}
