import { redirect } from 'next/navigation'
import { PainelLancamento } from '@/components/PainelLancamento'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { dadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarContas, listarLancamentosManuais } from '@/services/financas-repo'
import { carregarCategorias } from '@/services/personalizacao-repo'

// Lê a sessão e os dados no servidor e entrega tudo pronto para a tela de lançamentos manuais.
export async function ContasLancamento() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [contas, cartoes, lancamentos, categorias, contasAPagar, pagamentos] = await Promise.all([listarContas(db), listarCartoes(db), listarLancamentosManuais(db), carregarCategorias(db), listarContasAPagar(db), listarPagamentosConta(db)])
  // Conta manual primeiro: é a que se usa para dinheiro.
  const ordenadas = [...contas.filter((c) => c.manual), ...contas.filter((c) => !c.manual)]
  const contasParaLancar = [
    ...ordenadas.map((c) => ({ id: c.id, nome: c.nome })),
    ...cartoes.flatMap((c) => (c.id ? [{ id: c.id, nome: `${c.nome} (cartão)` }] : [])),
  ]
  const contasManuais = contas.filter((c) => c.manual).map((c) => ({ id: c.id, nome: c.nome, saldo: c.saldo }))
  return <PainelLancamento contasParaLancar={contasParaLancar} contasManuais={contasManuais} lancamentos={lancamentos} grupos={categorias.grupos} hoje={diaDeHoje()} contaDaSaida={dadosDaSaida(contasAPagar, pagamentos, diaDeHoje().slice(0, 7), diaDeHoje())} />
}
