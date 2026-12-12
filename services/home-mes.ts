// Lê, para o widget, o caixa do mês atual (entrou, saiu da conta, fatura e o que sobrou): a mesma conta da aba Mês
// (components/ContasDoMes.tsx, que usa `resumoCaixa`). Recebe o cliente do banco já filtrado pelo espaço (Meu, Família ou Tudo);
// o banco (RLS) segue sendo quem barra de verdade. Quem chama protege contra falha (cada cartão do widget falha sozinho).

import type { SupabaseClient } from '@supabase/supabase-js'
import { resumoCaixa, type ResumoCaixa } from '@/lib/financas/caixa'
import { faturaEmAbertoDaCasa } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { listarCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'

// `mes` (AAAA-MM) e `hojeDia` (AAAA-MM-DD) vêm de quem chama, para a conta ser a mesma em todo o pedido do widget.
// `filtrar` (opcional) tira lançamentos ANTES de qualquer conta (fatura em aberto e caixa). O Muse usa para nunca somar presente oculto.
export async function lerCaixaDoMes(db: SupabaseClient, mes: string, hojeDia: string, filtrar: (t: TransacaoBruta[]) => TransacaoBruta[] = (t) => t): Promise<ResumoCaixa> {
  const [cartoes, configUsuario, faturasDigitadas, faturasPagas, categorias, todas] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarFaturasMes(db),
    listarFaturasPagas(db),
    carregarCategorias(db),
    // Como na aba Mês: os 3 meses antes do pedido (o pagamento da fatura pode ter sido feito até um mês antes).
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -3))),
  ])
  const transacoes = filtrar(todas)
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )
  const faturaAberta = faturaEmAbertoDaCasa({
    transacoes,
    cartoes: cartoes.flatMap((c) => (c.id ? [{ id: c.id, faturaAtual: c.faturaAtual }] : [])),
    mes: proximoVencimento(hojeDia, config).slice(0, 7),
    hoje: hojeDia,
    config,
    digitadas: faturasDigitadas,
    pagas: faturasPagas,
  })
  return resumoCaixa(transacoes, mes, hojeDia, config, faturaAberta, categorias.regras)
}
