import { redirect } from 'next/navigation'
import { PainelCartao } from '@/components/PainelCartao'
import type { PedidoContas } from '@/components/ContasDoMes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { gruposDisponiveis } from '@/lib/financas/categorias'
import { montarPainelCartao } from '@/lib/financas/cartao'
import { inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarTransacoes } from '@/services/financas-repo'
import { listarRegras } from '@/services/personalizacao-repo'

export async function ContasDoCartao({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  const mes = resolverMes(pedido.mes, hoje)
  const grupoPedido = typeof pedido.grupo === 'string' ? pedido.grupo : null

  const db = await criarClienteServidor()
  const [transacoes, cartoes, regras] = await Promise.all([listarTransacoes(db, inicioBusca(mes)), listarCartoes(db), listarRegras(db)])

  let painel = montarPainelCartao(transacoes, mes, grupoPedido, regras)
  // Categoria que não existe neste mês (link antigo, por exemplo): volta para "Tudo".
  const grupo = grupoPedido && painel.grupos.some((g) => g.grupo === grupoPedido) ? grupoPedido : null
  if (grupo !== grupoPedido) painel = montarPainelCartao(transacoes, mes, null, regras)

  return <PainelCartao painel={painel} cartoes={cartoes} mes={mes} mesAtual={hoje} grupo={grupo} grupos={gruposDisponiveis(regras)} />
}
