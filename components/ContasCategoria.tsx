import { redirect } from 'next/navigation'
import { PainelCategoria } from '@/components/PainelCategoria'
import { PainelCategoriaPrevista } from '@/components/PainelCategoriaPrevista'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { comFechamentos, configEfetiva } from '@/lib/financas/fatura'
import { gastosDaCategoria } from '@/lib/financas/gastos-categoria'
import { deslocarMes, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo } from '@/lib/financas/previsao'
import { origemDaCategoria } from '@/lib/financas/previsao-categoria'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarFaturasMes, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'

export type PedidoCategoria = Promise<{ mes?: string | string[]; grupo?: string | string[] }>

// Os gastos de uma categoria num mês (ou, num mês futuro, de onde vem o valor previsto). Lê a sessão e os dados no servidor e entrega tudo pronto para a tela.
export async function ContasCategoria({ searchParams }: { searchParams: PedidoCategoria }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  const mes = resolverMes(pedido.mes, hoje, limiteFuturo(hoje))
  const grupo = typeof pedido.grupo === 'string' ? pedido.grupo.trim() : ''
  // Sem categoria no endereço: volta para o mês.
  if (grupo === '' || grupo.length > 80) redirect(`/contas?mes=${mes}`)

  const db = await criarClienteServidor()
  // Mesmos dados e mesma configuração do cartão da aba Mês, para a lista bater com o total do card.
  const [cartoes, configUsuario, faturasDigitadas, categorias] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarFaturasMes(db), carregarCategorias(db)])
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )
  // Mês futuro: a base da previsão são os últimos meses fechados, como na tela do mês.
  if (mes > hoje) {
    const transacoes = await listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3)))
    return <PainelCategoriaPrevista origem={origemDaCategoria(transacoes, mes, hoje, grupo, categorias.regras, config)} mesAtual={hoje} />
  }
  const transacoes = await listarTransacoes(db, inicioBusca(deslocarMes(mes, -3)))
  return <PainelCategoria dados={gastosDaCategoria(transacoes, mes, grupo, categorias.regras, config)} mesAtual={hoje} grupos={categorias.grupos} />
}
