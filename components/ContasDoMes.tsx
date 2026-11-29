import { redirect } from 'next/navigation'
import { PainelMes } from '@/components/PainelMes'
import { PainelPrevisao } from '@/components/PainelPrevisao'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { resumoCaixa } from '@/lib/financas/caixa'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { montarPainel } from '@/lib/financas/painel'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarContas, listarFaturasMes, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao, listarRegras, listarRenda } from '@/services/personalizacao-repo'

export type PedidoContas = Promise<{ mes?: string | string[]; grupo?: string | string[] }>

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

  // O cartão conta sempre no mês em que a fatura vence, e o pagamento pode ter sido feito até um mês antes.
  const [cartoes, contas, categorias, configUsuario, faturasDigitadas] = await Promise.all([listarCartoes(db), listarContas(db), carregarCategorias(db), listarConfigCartao(db), listarFaturasMes(db)])
  const transacoes = await listarTransacoes(db, inicioBusca(deslocarMes(mes, -3)))
  const { regras } = categorias
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )
  const hojeDia = diaDeHoje()
  const faturaAberta = cartoes.length > 0 ? cartoes.reduce((soma, c) => soma + c.faturaAtual, 0) : null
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
    />
  )
}
