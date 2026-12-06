import { redirect } from 'next/navigation'
import { PainelExtrato } from '@/components/PainelExtrato'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { dadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import { montarExtrato } from '@/lib/financas/extrato'
import { diaDeHoje, inicioBusca, mesDeHoje, resolverMes } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarContas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias } from '@/services/personalizacao-repo'
import { listarOpcoesProjeto } from '@/services/projetos-repo'
import { listarOpcoesVeiculo } from '@/services/veiculo-gastos-repo'

export type PedidoExtrato = Promise<{ mes?: string | string[]; conta?: string | string[] }>

export async function ContasExtrato({ searchParams }: { searchParams: PedidoExtrato }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const pedido = await searchParams
  const mes = resolverMes(pedido.mes, hoje)

  const db = await criarClienteDoEspaco()
  const contas = await listarContas(db)
  // Conta que não existe (link antigo ou inventado): volta para o mês.
  const conta = contas.find((c) => c.id === pedido.conta)
  if (!conta) redirect(`/contas?mes=${mes}`)

  const [transacoes, categorias, projetos, veiculos, contasAPagar, pagamentos] = await Promise.all([listarTransacoes(db, inicioBusca(mes), conta.id, { inteiras: true }), carregarCategorias(db), listarOpcoesProjeto(db), listarOpcoesVeiculo(db), listarContasAPagar(db), listarPagamentosConta(db)])
  const extrato = montarExtrato(transacoes, mes, conta.saldo, categorias.regras)
  return <PainelExtrato conta={conta} extrato={extrato} mes={mes} mesAtual={hoje} grupos={categorias.grupos} gruposRenda={categorias.gruposRenda} destinos={contas.filter((c) => c.manual).map((c) => ({ id: c.id, nome: c.nome }))} projetos={projetos} veiculos={veiculos} contaDaSaida={dadosDaSaida(contasAPagar, pagamentos, mes, diaDeHoje())} />
}
