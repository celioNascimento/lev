import { unstable_rethrow } from 'next/navigation'
import { BarraAbas } from '@/components/BarraAbas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { faturasParaConfirmar } from '@/lib/financas/confirmar-fatura'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'

// Abas que ganham o ponto: hoje só o Cartão, quando uma fatura fechou e o total do app ainda não foi confirmado.
// Cálculo barato (cartões, datas e totais digitados; nenhuma compra é lida). Se algo falhar, a barra aparece sem ponto.
async function abasComMarca(): Promise<string[]> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return []
  const db = await criarClienteDoEspaco()
  try {
    const [cartoes, casa, porCartao, faturas, pagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db), listarFaturasMes(db), listarFaturasPagas(db)])
    return faturasParaConfirmar({ cartoes, casa, porCartao, faturas, pagas, hoje: diaDeHoje() }).length > 0 ? ['/contas/cartao'] : []
  } catch (e) {
    unstable_rethrow(e) // erros internos do Next (redirect, notFound, sinais de API dinâmica) não podem ser engolidos
    console.error('falha ao conferir faturas para confirmar:', e instanceof Error ? e.message : 'erro desconhecido')
    return []
  }
}

export async function BarraAbasContas() {
  return <BarraAbas marcas={await abasComMarca()} />
}
