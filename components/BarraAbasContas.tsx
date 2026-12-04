import { unstable_rethrow } from 'next/navigation'
import { BarraAbas } from '@/components/BarraAbas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { faturasParaConfirmar } from '@/lib/financas/confirmar-fatura'
import { avisosDeContas } from '@/lib/financas/contas-a-pagar'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { alertasDeConferencia } from '@/services/conferencia'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

// Abas que ganham o ponto: o Cartão, quando uma fatura fechou e o total do app ainda não foi confirmado; o Pagar, quando há conta atrasada ou vencendo; e a Saúde, quando a Conferência acha lançamentos para olhar.
// Cartão e Pagar são baratos (cartões, datas e totais digitados; nenhuma compra é lida); a Saúde lê os lançamentos dos últimos meses. Se algo falhar, a barra aparece sem ponto.
async function marcaDoCartao(db: Awaited<ReturnType<typeof criarClienteDoEspaco>>): Promise<string[]> {
  try {
    const [cartoes, casa, porCartao, faturas, pagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db), listarFaturasMes(db), listarFaturasPagas(db)])
    return faturasParaConfirmar({ cartoes, casa, porCartao, faturas, pagas, hoje: diaDeHoje() }).length > 0 ? ['/contas/cartao'] : []
  } catch (e) {
    unstable_rethrow(e) // erros internos do Next (redirect, notFound, sinais de API dinâmica) não podem ser engolidos
    console.error('falha ao conferir faturas para confirmar:', e instanceof Error ? e.message : 'erro desconhecido')
    return []
  }
}

// Cada marca tem a própria proteção: se uma consulta falhar, a outra aba ainda recebe o ponto.
async function marcaDoPagar(db: Awaited<ReturnType<typeof criarClienteDoEspaco>>): Promise<string[]> {
  try {
    const [contas, pagamentos] = await Promise.all([listarContasAPagar(db), listarPagamentosConta(db)])
    return avisosDeContas(contas, pagamentos, diaDeHoje()).pendentes > 0 ? ['/contas/pagar'] : []
  } catch (e) {
    unstable_rethrow(e)
    console.error('falha ao conferir contas a pagar:', e instanceof Error ? e.message : 'erro desconhecido')
    return []
  }
}

// A Saúde ganha o ponto quando a Conferência acha algo (a lista fica em /contas/conferencia). Lê os lançamentos dos últimos meses, como a própria Conferência.
async function marcaDaSaude(db: Awaited<ReturnType<typeof criarClienteDoEspaco>>): Promise<string[]> {
  try {
    return (await alertasDeConferencia(db)).length > 0 ? ['/contas/saude'] : []
  } catch (e) {
    unstable_rethrow(e)
    console.error('falha ao conferir lançamentos:', e instanceof Error ? e.message : 'erro desconhecido')
    return []
  }
}

async function abasComMarca(): Promise<string[]> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return []
  const db = await criarClienteDoEspaco()
  const [cartao, pagar, saude] = await Promise.all([marcaDoCartao(db), marcaDoPagar(db), marcaDaSaude(db)])
  return [...pagar, ...cartao, ...saude]
}

export async function BarraAbasContas() {
  return <BarraAbas marcas={await abasComMarca()} />
}
