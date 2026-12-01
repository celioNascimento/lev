import { redirect } from 'next/navigation'
import { PainelCategoria } from '@/components/PainelCategoria'
import { PainelCategoriaPrevista } from '@/components/PainelCategoriaPrevista'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { comFechamentos, configEfetiva } from '@/lib/financas/fatura'
import { gastosDaCategoria } from '@/lib/financas/gastos-categoria'
import { deslocarMes, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { limiteFuturo } from '@/lib/financas/previsao'
import { origemDaCategoria } from '@/lib/financas/previsao-categoria'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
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

  const db = await criarClienteDoEspaco()
  // Tudo sai numa só etapa (as consultas não dependem umas das outras). Mesmos dados e mesmo critério (data da compra) do card "Onde o dinheiro foi" da aba Mês, para a lista bater com o total do card.
  // Mês futuro lê a base da previsão (últimos meses fechados); os demais, os 3 meses antes do pedido.
  const futuro = mes > hoje
  const [cartoes, configUsuario, faturasDigitadas, categorias, transacoes] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarFaturasMes(db),
    carregarCategorias(db),
    listarTransacoes(db, inicioBusca(deslocarMes(futuro ? hoje : mes, -3))),
  ])
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )
  // Mês futuro: a base da previsão são os últimos meses fechados, como na tela do mês.
  if (futuro) {
    return <PainelCategoriaPrevista origem={origemDaCategoria(transacoes, mes, hoje, grupo, categorias.regras, config)} mesAtual={hoje} />
  }
  return <PainelCategoria dados={gastosDaCategoria(transacoes, mes, grupo, categorias.regras)} mesAtual={hoje} grupos={categorias.grupos} subsCriadas={categorias.regras.filter((r) => r.sub).map((r) => ({ grupo: r.grupo, sub: r.sub as string }))} />
}
