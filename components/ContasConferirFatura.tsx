import { notFound, redirect } from 'next/navigation'
import { PainelConferirFatura } from '@/components/PainelConferirFatura'
import { PainelEscolherCartao } from '@/components/PainelEscolherCartao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { contextoDoCartao } from '@/lib/financas/cartao-contexto'
import { faturaDoCartao, valorDaFatura } from '@/lib/financas/cartao-fatura'
import { deslocarMes, diaDeHoje, inicioBusca } from '@/lib/financas/periodo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PedidoConferir = Promise<{ cartao?: string | string[]; mes?: string | string[] }>

// Conferência de UMA fatura de UM cartão. Um cartão só: abre direto; vários: pergunta qual (?cartao=).
export async function ContasConferirFatura({ searchParams }: { searchParams: PedidoConferir }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const pedido = await searchParams
  const db = await criarClienteServidor()
  const [cartoes, casa, porCartao, faturas, pagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db), listarFaturasMes(db), listarFaturasPagas(db)])
  const comId = cartoes.flatMap((c) => (c.id ? [{ ...c, id: c.id }] : []))

  const pedidoId = typeof pedido.cartao === 'string' ? pedido.cartao : null
  if (pedidoId !== null && !ID.test(pedidoId)) notFound()
  const cartao = pedidoId ? comId.find((c) => c.id === pedidoId) : comId.length === 1 ? comId[0] : undefined
  if (pedidoId && !cartao) notFound()
  if (!cartao) return <PainelEscolherCartao cartoes={comId.map((c) => ({ id: c.id, nome: c.nome }))} />

  const id = cartao.id
  const hojeDia = diaDeHoje()
  const { config, aberta, mes } = contextoDoCartao({ cartao, casa, porCartao: porCartao[id], faturas: faturas.filter((f) => f.contaId === id), hojeDia, mesPedido: pedido.mes, ateAberta: true })

  const todas = await listarTransacoes(db, inicioBusca(deslocarMes(mes < deslocarMes(aberta, -3) ? mes : deslocarMes(aberta, -3), -3)))
  const daFatura = (m: string) => faturas.find((f) => f.contaId === id && f.mes === m) ?? null
  const pagaDe = (m: string) => pagas.some((p) => p.contaId === id && p.mes === m)
  const conferir = (m: string) => faturaDoCartao({ transacoes: todas, cartaoId: id, totalCartoes: cartoes.length, mes: m, hoje: hojeDia, config, digitada: daFatura(m), pagaManual: pagaDe(m) })
  const digitada = daFatura(mes)
  const conferencia = conferir(mes)

  // As últimas quatro faturas até a aberta; o mês aberto pela pessoa entra se for mais antigo.
  const mesesDaFaixa = [...new Set([-3, -2, -1, 0].map((d) => deslocarMes(aberta, d)).concat(mes))].sort()
  const faixa = mesesDaFaixa.map((m) => {
    const c = conferir(m)
    return { mes: m, valor: valorDaFatura(c, m === aberta ? cartao.faturaAtual : null).valor, status: c.status }
  })

  return (
    <PainelConferirFatura
      cartaoId={id}
      nome={cartao.nome}
      conferencia={conferencia}
      digitada={digitada ? { total: digitada.total, fechamento: digitada.fechamento, vencimento: digitada.vencimento } : null}
      sugestaoPluggy={mes === aberta ? cartao.faturaAtual : null}
      faturas={faixa}
    />
  )
}
