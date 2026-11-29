import { redirect } from 'next/navigation'
import { PainelCartoes } from '@/components/PainelCartoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { faturaDoCartao, limiteDoCartao } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarTransacoes } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

// A aba Cartão: cada cartão com a fatura que está aberta hoje, pelas datas dele.
export async function ContasCartoes() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hojeDia = diaDeHoje()
  const db = await criarClienteServidor()
  const [cartoes, casa, porCartao, faturas, transacoes] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarConfigCartoes(db),
    listarFaturasMes(db),
    listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -4))),
  ])

  const lista = cartoes.flatMap((c) => {
    if (!c.id) return []
    const config = comFechamentos(
      configEfetiva(porCartao[c.id] ?? casa, { fechamentoISO: c.fechamento, vencimentoISO: c.vencimento }),
      faturas.filter((f) => f.contaId === c.id),
    )
    const mes = proximoVencimento(hojeDia, config).slice(0, 7)
    const digitada = faturas.find((f) => f.contaId === c.id && f.mes === mes) ?? null
    return [{ id: c.id, nome: c.nome, limite: limiteDoCartao(c), banco: c.faturaAtual, conferencia: faturaDoCartao({ transacoes, cartaoId: c.id, totalCartoes: cartoes.length, mes, hoje: hojeDia, config, digitada }) }]
  })

  return <PainelCartoes cartoes={lista} />
}
