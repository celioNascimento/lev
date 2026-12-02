import { redirect } from 'next/navigation'
import { PainelRenda } from '@/components/PainelRenda'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { deslocarMes, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { entradasDaCategoria } from '@/lib/financas/renda'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias } from '@/services/personalizacao-repo'

export type PedidoRenda = Promise<{ mes?: string | string[]; categoria?: string | string[] }>

// As entradas de uma categoria de renda num mês. Lê a sessão e os dados no servidor e entrega tudo pronto para a tela.
export async function ContasRenda({ searchParams }: { searchParams: PedidoRenda }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  // Entrada é o que já aconteceu: não há mês futuro aqui (resolverMes volta para o mês atual).
  const mes = resolverMes(pedido.mes, hoje)
  const categoria = typeof pedido.categoria === 'string' ? pedido.categoria.trim() : ''
  // Sem categoria no endereço: volta para o mês.
  if (categoria === '' || categoria.length > 80) redirect(`/contas?mes=${mes}`)

  const db = await criarClienteDoEspaco()
  // Mesmos dados e mesmo critério do card "De onde veio o dinheiro" da aba Mês, para a lista bater com o total do card.
  const [categorias, transacoes] = await Promise.all([carregarCategorias(db), listarTransacoes(db, inicioBusca(deslocarMes(mes, -3)))])
  return <PainelRenda dados={entradasDaCategoria(transacoes, mes, categoria, categorias.regras)} mesAtual={hoje} gruposRenda={categorias.gruposRenda} />
}
